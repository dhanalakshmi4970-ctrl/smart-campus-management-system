
from flask import Blueprint, request, jsonify, current_app
from datetime import date, datetime, time, timedelta
from io import BytesIO
import qrcode
import base64
import math

from flask_jwt_extended import get_jwt
from itsdangerous import URLSafeSerializer, BadSignature

from database import db
from models.gate_pass import GatePass
from models.notification import Notification
from routes.common import roles_required, current_user_id


bp = Blueprint(
    "gate_passes",
    __name__,
    url_prefix="/api/gate-passes"
)


# --------------------------------------------------
# HELPER: Calculate GPS distance
# --------------------------------------------------

def calculate_distance_meters(lat1, lon1, lat2, lon2):

    earth_radius = 6371000

    lat1 = math.radians(lat1)
    lon1 = math.radians(lon1)
    lat2 = math.radians(lat2)
    lon2 = math.radians(lon2)

    difference_lat = lat2 - lat1
    difference_lon = lon2 - lon1

    a = (
        math.sin(difference_lat / 2) ** 2
        + math.cos(lat1)
        * math.cos(lat2)
        * math.sin(difference_lon / 2) ** 2
    )

    c = 2 * math.atan2(
        math.sqrt(a),
        math.sqrt(1 - a)
    )

    return round(earth_radius * c, 2)


# --------------------------------------------------
# HELPER: Validate GPS coordinates
# --------------------------------------------------

def validate_coordinates(latitude, longitude):

    if latitude is None or longitude is None:
        return False

    if (
        isinstance(latitude, bool)
        or isinstance(longitude, bool)
        or not isinstance(latitude, (int, float))
        or not isinstance(longitude, (int, float))
    ):
        return False

    if not math.isfinite(latitude) or not math.isfinite(longitude):
        return False

    if not -90 <= latitude <= 90:
        return False

    if not -180 <= longitude <= 180:
        return False

    return True


# --------------------------------------------------
# HELPER: Check campus boundary
# --------------------------------------------------

def get_campus_distance(latitude, longitude):

    campus_latitude = current_app.config["CAMPUS_LATITUDE"]
    campus_longitude = current_app.config["CAMPUS_LONGITUDE"]

    return calculate_distance_meters(
        latitude,
        longitude,
        campus_latitude,
        campus_longitude
    )


# --------------------------------------------------
# GET: View gate pass requests
# --------------------------------------------------

@bp.get("")
@roles_required("student", "admin", "hod", "staff", "security")
def list_passes():

    role = get_jwt().get("role")

    query = GatePass.query.order_by(
        GatePass.created_at.desc()
    )

    if role == "student":
        query = query.filter_by(
            student_id=current_user_id()
        )

    return jsonify([
        row.to_dict() for row in query.all()
    ]), 200


# --------------------------------------------------
# POST: Apply for a gate pass
# --------------------------------------------------

@bp.post("")
@roles_required("student")
def apply_pass():

    data = request.get_json(silent=True) or {}

    reason = data.get("reason")
    departure_date = data.get("departure_date")
    departure_time = data.get("departure_time")
    expected_return_time = data.get("expected_return_time")

    if not reason or not isinstance(reason, str) or not reason.strip():
        return jsonify({
            "error": "Reason is required"
        }), 400

    if not departure_date or not departure_time:
        return jsonify({
            "error": "Departure date and departure time are required"
        }), 400

    # Validate departure date
    try:
        day = date.fromisoformat(departure_date)

        if day < date.today():
            return jsonify({
                "error": "Departure date cannot be in the past"
            }), 400

    except (ValueError, TypeError):
        return jsonify({
            "error": "Departure date must be YYYY-MM-DD"
        }), 400

    # Validate departure time
    try:
        parsed_departure = datetime.strptime(
            departure_time, "%H:%M"
        )

        if parsed_departure.strftime("%H:%M") != departure_time:
            raise ValueError()

    except (ValueError, TypeError):
        return jsonify({
            "error": "Departure time must be in HH:MM format"
        }), 400

    # Validate optional return time
    if expected_return_time is not None:
        try:
            parsed_return = datetime.strptime(
                expected_return_time, "%H:%M"
            )

            if parsed_return.strftime("%H:%M") != expected_return_time:
                raise ValueError()

        except (ValueError, TypeError):
            return jsonify({
                "error": "Expected return time must be in HH:MM format"
            }), 400

    row = GatePass(
        student_id=current_user_id(),
        reason=reason.strip(),
        departure_date=day,
        departure_time=departure_time,
        expected_return_time=expected_return_time
    )

    db.session.add(row)
    db.session.flush()

    # Create notification for the student
    notification = Notification(
        user_id=current_user_id(),
        title="Gate Pass Submitted",
        message=(
            "Your gate pass request has been submitted successfully "
            "and is waiting for approval."
        ),
        category="gate_pass",
        related_module="gate_pass",
        related_id=row.id
    )

    db.session.add(notification)
    db.session.commit()

    return jsonify({
        "message": "Gate pass request submitted successfully",
        "gate_pass": row.to_dict()
    }), 201


# --------------------------------------------------
# PATCH: Approve or reject a gate pass
# --------------------------------------------------

@bp.patch("/<int:pass_id>/decision")
@roles_required("admin", "hod", "staff")
def decide_pass(pass_id):

    row = db.session.get(GatePass, pass_id)

    if not row:
        return jsonify({
            "error": "Gate pass not found"
        }), 404

    if row.status != "pending":
        return jsonify({
            "error": "Only pending gate passes can be reviewed"
        }), 400

    data = request.get_json(silent=True) or {}
    status = data.get("status")

    if status not in ("approved", "rejected"):
        return jsonify({
            "error": "Status must be approved or rejected"
        }), 400

    row.status = status
    row.reviewed_by = current_user_id()
    row.review_note = data.get("review_note")

    # Create notification for the student
    notification = Notification(
        user_id=row.student_id,
        title=f"Gate Pass {status.capitalize()}",
        message=(
            f"Your gate pass request has been {status}. "
            f"Review note: {row.review_note or 'No additional note'}"
        ),
        category="gate_pass",
        related_module="gate_pass",
        related_id=row.id
    )

    db.session.add(notification)
    db.session.commit()

    return jsonify({
        "message": f"Gate pass {status} successfully",
        "gate_pass": row.to_dict()
    }), 200


# --------------------------------------------------
# GET: Generate QR code
# --------------------------------------------------

@bp.get("/<int:pass_id>/qr")
@roles_required("student", "admin", "hod", "staff", "security")
def generate_gate_pass_qr(pass_id):

    row = db.session.get(GatePass, pass_id)

    if not row:
        return jsonify({
            "error": "Gate pass not found"
        }), 404

    role = get_jwt().get("role")

    if role == "student" and row.student_id != current_user_id():
        return jsonify({
            "error": "You can access only your own gate passes"
        }), 403

    if row.status != "approved":
        return jsonify({
            "error": "QR code can be generated only for approved gate passes"
        }), 400

    secret_key = (
        current_app.config.get("SECRET_KEY")
        or current_app.config.get("JWT_SECRET_KEY")
    )

    if not secret_key:
        return jsonify({
            "error": "Application secret key is not configured"
        }), 500

    serializer = URLSafeSerializer(
        secret_key,
        salt="gate-pass-qr"
    )

    token = serializer.dumps({
        "pass_id": row.id,
        "student_id": row.student_id
    })

    qr = qrcode.QRCode(
        version=1,
        box_size=10,
        border=4
    )

    qr.add_data(token)
    qr.make(fit=True)

    image = qr.make_image(
        fill_color="black",
        back_color="white"
    )

    buffer = BytesIO()
    image.save(buffer, format="PNG")

    qr_base64 = base64.b64encode(
        buffer.getvalue()
    ).decode("utf-8")

    return jsonify({
        "message": "Gate pass QR code generated successfully",
        "gate_pass_id": row.id,
        "qr_token": token,
        "qr_code": f"data:image/png;base64,{qr_base64}"
    }), 200


# --------------------------------------------------
# POST: Verify QR code
# --------------------------------------------------

@bp.post("/verify-qr")
@roles_required("security")
def verify_gate_pass_qr():

    data = request.get_json(silent=True) or {}
    token = data.get("qr_token")

    if not token or not isinstance(token, str):
        return jsonify({
            "valid": False,
            "error": "QR token is required"
        }), 400

    secret_key = (
        current_app.config.get("SECRET_KEY")
        or current_app.config.get("JWT_SECRET_KEY")
    )

    if not secret_key:
        return jsonify({
            "valid": False,
            "error": "Application secret key is not configured"
        }), 500

    serializer = URLSafeSerializer(
        secret_key,
        salt="gate-pass-qr"
    )

    try:
        payload = serializer.loads(token)

    except BadSignature:
        return jsonify({
            "valid": False,
            "error": "Invalid QR code"
        }), 400

    if not isinstance(payload, dict):
        return jsonify({
            "valid": False,
            "error": "Invalid QR token data"
        }), 400

    pass_id = payload.get("pass_id")
    student_id = payload.get("student_id")

    if (
        not isinstance(pass_id, int)
        or isinstance(pass_id, bool)
        or not isinstance(student_id, int)
        or isinstance(student_id, bool)
    ):
        return jsonify({
            "valid": False,
            "error": "Invalid QR token data"
        }), 400

    row = db.session.get(GatePass, pass_id)

    if not row:
        return jsonify({
            "valid": False,
            "error": "Gate pass not found"
        }), 404

    if row.student_id != student_id:
        return jsonify({
            "valid": False,
            "error": "QR code does not match the gate pass"
        }), 400

    if row.status != "approved":
        return jsonify({
            "valid": False,
            "error": "Gate pass is not approved"
        }), 400

    return jsonify({
        "valid": True,
        "message": "Gate pass verified successfully",
        "gate_pass": {
            "id": row.id,
            "student_id": row.student_id,
            "student_name": row.student.name if row.student else None,
            "reason": row.reason,
            "departure_date": row.departure_date.isoformat(),
            "departure_time": row.departure_time,
            "expected_return_time": row.expected_return_time,
            "status": row.status
        }
    }), 200


# --------------------------------------------------
# POST: Student GPS location check
# --------------------------------------------------

@bp.post("/location-check")
@roles_required("student")
def check_student_location():

    data = request.get_json(silent=True) or {}

    latitude = data.get("latitude")
    longitude = data.get("longitude")

    if not validate_coordinates(latitude, longitude):
        return jsonify({
            "success": False,
            "error": "Valid latitude and longitude are required"
        }), 400

    distance = get_campus_distance(latitude, longitude)

    radius = current_app.config["CAMPUS_GEOFENCE_RADIUS"]

    inside_campus = distance <= radius

    return jsonify({
        "success": True,
        "inside_campus": inside_campus,
        "distance_meters": distance,
        "geofence_radius_meters": radius,
        "message": (
            "Student is inside the campus boundary"
            if inside_campus
            else "Student is outside the campus boundary"
        )
    }), 200


# --------------------------------------------------
# POST: Record student exit
# --------------------------------------------------

@bp.post("/<int:pass_id>/exit")
@roles_required("security")
def record_gate_pass_exit(pass_id):

    data = request.get_json(silent=True) or {}

    latitude = data.get("latitude")
    longitude = data.get("longitude")

    if not validate_coordinates(latitude, longitude):
        return jsonify({
            "success": False,
            "error": "Valid latitude and longitude are required"
        }), 400

    gate_pass = db.session.get(GatePass, pass_id)

    if not gate_pass:
        return jsonify({
            "success": False,
            "error": "Gate Pass not found"
        }), 404

    if gate_pass.status != "approved":
        return jsonify({
            "success": False,
            "error": "Gate Pass is not approved"
        }), 400

    if gate_pass.exit_time is not None:
        return jsonify({
            "success": False,
            "error": "Student exit has already been recorded"
        }), 400

    distance = get_campus_distance(latitude, longitude)

    radius = current_app.config["CAMPUS_GEOFENCE_RADIUS"]

    if distance > radius:
        return jsonify({
            "success": False,
            "error": "Exit verification must be performed within the campus boundary",
            "distance_meters": distance
        }), 400

    gate_pass.exit_time = datetime.utcnow()
    gate_pass.exit_latitude = latitude
    gate_pass.exit_longitude = longitude

    db.session.commit()

    return jsonify({
        "success": True,
        "message": "Student exit recorded successfully",
        "gate_pass": gate_pass.to_dict()
    }), 200


# --------------------------------------------------
# POST: Record student return
# --------------------------------------------------

@bp.post("/<int:pass_id>/return")
@roles_required("security")
def record_gate_pass_return(pass_id):

    data = request.get_json(silent=True) or {}

    latitude = data.get("latitude")
    longitude = data.get("longitude")

    # Validate GPS coordinates
    if not validate_coordinates(latitude, longitude):
        return jsonify({
            "success": False,
            "error": "Valid latitude and longitude are required"
        }), 400

    # Find Gate Pass
    gate_pass = db.session.get(GatePass, pass_id)

    if not gate_pass:
        return jsonify({
            "success": False,
            "error": "Gate Pass not found"
        }), 404

    # Check approval
    if gate_pass.status != "approved":
        return jsonify({
            "success": False,
            "error": "Gate Pass is not approved"
        }), 400

    # Check whether exit was recorded
    if gate_pass.exit_time is None:
        return jsonify({
            "success": False,
            "error": "Student exit has not been recorded"
        }), 400

    # Prevent duplicate return
    if gate_pass.return_time is not None:
        return jsonify({
            "success": False,
            "error": "Student return has already been recorded"
        }), 400

    # Check campus boundary
    distance = get_campus_distance(latitude, longitude)

    radius = current_app.config["CAMPUS_GEOFENCE_RADIUS"]

    if distance > radius:
        return jsonify({
            "success": False,
            "error": "Return verification must be performed within the campus boundary",
            "distance_meters": distance
        }), 400

    # Record return information
    gate_pass.return_time = datetime.utcnow()
    gate_pass.return_latitude = latitude
    gate_pass.return_longitude = longitude

    db.session.commit()

    return jsonify({
        "success": True,
        "message": "Student return recorded successfully",
        "gate_pass": gate_pass.to_dict()
    }), 200


# --------------------------------------------------
# GET: Complete Gate Pass Journey Report
# --------------------------------------------------

@bp.get("/<int:pass_id>/journey")
@roles_required("student", "admin", "hod", "staff", "security")
def gate_pass_journey_report(pass_id):

    gate_pass = db.session.get(GatePass, pass_id)

    if not gate_pass:
        return jsonify({
            "success": False,
            "error": "Gate Pass not found"
        }), 404

    role = get_jwt().get("role")

    # Students can view only their own journey
    if (
        role == "student"
        and gate_pass.student_id != current_user_id()
    ):
        return jsonify({
            "success": False,
            "error": "You can view only your own gate pass journey"
        }), 403

    # Determine journey status
    if gate_pass.status != "approved":
        journey_status = "not_approved"

    elif gate_pass.exit_time is None:
        journey_status = "not_exited"

    elif gate_pass.return_time is None:
        journey_status = "outside_campus"

    else:
        journey_status = "returned"

    # Calculate time spent outside campus
    total_minutes = None

    if gate_pass.exit_time:

        end_time = gate_pass.return_time or datetime.utcnow()

        duration = end_time - gate_pass.exit_time

        total_minutes = max(
            0,
            int(duration.total_seconds() // 60)
        )

    return jsonify({
        "success": True,
        "message": "Gate Pass journey report retrieved successfully",

        "journey": {
            "gate_pass_id": gate_pass.id,

            "student": {
                "student_id": gate_pass.student_id,
                "student_name": (
                    gate_pass.student.name
                    if gate_pass.student else None
                )
            },

            "gate_pass_details": {
                "reason": gate_pass.reason,
                "departure_date": (
                    gate_pass.departure_date.isoformat()
                    if gate_pass.departure_date else None
                ),
                "departure_time": gate_pass.departure_time,
                "expected_return_time": gate_pass.expected_return_time,
                "approval_status": gate_pass.status,
                "review_note": gate_pass.review_note
            },

            "exit_details": {
                "exit_recorded": gate_pass.exit_time is not None,
                "exit_time": (
                    gate_pass.exit_time.isoformat()
                    if gate_pass.exit_time else None
                ),
                "latitude": gate_pass.exit_latitude,
                "longitude": gate_pass.exit_longitude
            },

            "return_details": {
                "return_recorded": gate_pass.return_time is not None,
                "return_time": (
                    gate_pass.return_time.isoformat()
                    if gate_pass.return_time else None
                ),
                "latitude": gate_pass.return_latitude,
                "longitude": gate_pass.return_longitude
            },

            "journey_status": journey_status,

            "total_time_outside_minutes": total_minutes
        }
    }), 200


# --------------------------------------------------
# GET: Late Return Alerts
# --------------------------------------------------

@bp.get("/late-returns")
@roles_required("student", "admin", "hod", "staff", "security")
def late_return_alerts():

    role = get_jwt().get("role")
    current_time = datetime.utcnow()

    # Get approved gate passes where exit is recorded
    # but return has not yet been recorded.
    query = GatePass.query.filter(
        GatePass.status == "approved",
        GatePass.exit_time.isnot(None),
        GatePass.return_time.is_(None)
    )

    # Students can view only their own late-return alerts.
    if role == "student":
        query = query.filter(
            GatePass.student_id == current_user_id()
        )

    active_passes = query.all()

    late_returns = []

    for gate_pass in active_passes:

        if not gate_pass.expected_return_time:
            continue

        try:
            expected_time = time.fromisoformat(
                gate_pass.expected_return_time
            )

            expected_datetime = datetime.combine(
                gate_pass.departure_date,
                expected_time
            )

            # If expected return time is earlier than
            # departure time, assume the return is next day.
            departure_time = time.fromisoformat(
                gate_pass.departure_time
            )

            if expected_time < departure_time:
                expected_datetime += timedelta(days=1)

            # Include only students who are actually late.
            if current_time > expected_datetime:

                late_minutes = int(
                    (current_time - expected_datetime).total_seconds() // 60
                )

                late_returns.append({
                    "gate_pass_id": gate_pass.id,
                    "student_id": gate_pass.student_id,
                    "student_name": (
                        gate_pass.student.name
                        if gate_pass.student else None
                    ),
                    "reason": gate_pass.reason,
                    "departure_date": (
                        gate_pass.departure_date.isoformat()
                        if gate_pass.departure_date else None
                    ),
                    "expected_return_time": (
                        gate_pass.expected_return_time
                    ),
                    "exit_time": (
                        gate_pass.exit_time.isoformat()
                        if gate_pass.exit_time else None
                    ),
                    "late_by_minutes": late_minutes,
                    "alert": "Student has not returned on time"
                })

        except (ValueError, TypeError):
            continue

    return jsonify({
        "success": True,
        "message": "Late return alerts retrieved successfully",
        "total_late_returns": len(late_returns),
        "late_returns": late_returns
    }), 200
