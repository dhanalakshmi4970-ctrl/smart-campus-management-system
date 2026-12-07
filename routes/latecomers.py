
from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt
from datetime import date

from database import db
from models.latecomer import Latecomer
from models.user import User
from models.notification import Notification

from routes.common import roles_required, current_user_id


bp = Blueprint(
    "latecomers",
    __name__,
    url_prefix="/api/latecomers"
)


# --------------------------------------------------
# SETTINGS
# --------------------------------------------------

LATECOMER_WARNING_THRESHOLD = 3

MANAGER_ROLES = (
    "super_admin",
    "campus_admin",
    "hod",
    "staff"
)

DELETE_ROLES = (
    "super_admin",
    "campus_admin",
    "hod"
)

VIEW_ROLES = (
    "super_admin",
    "campus_admin",
    "hod",
    "staff"
)


# --------------------------------------------------
# NOTIFICATION HELPER
# --------------------------------------------------

def create_latecomer_notification(
    user_id,
    title,
    message,
    record_id
):

    notification = Notification(
        user_id=user_id,
        title=title,
        message=message,
        category="latecomer",
        related_module="latecomer",
        related_id=record_id
    )

    db.session.add(notification)


# --------------------------------------------------
# 1. VIEW LATECOMER RECORDS
# --------------------------------------------------

@bp.get("")
@jwt_required()
def list_records():

    role = get_jwt().get("role")
    user_id = current_user_id()

    query = Latecomer.query

    # Students can see only their own records.
    if role == "student":

        query = query.filter_by(
            student_id=user_id
        )

    # Authorized management roles can view records.
    elif role in VIEW_ROLES:
        pass

    else:
        return jsonify({
            "error": "You do not have permission to view latecomer records."
        }), 403

    rows = query.order_by(
        Latecomer.date.desc()
    ).all()

    return jsonify([
        row.to_dict() for row in rows
    ]), 200


# --------------------------------------------------
# 2. CREATE LATECOMER RECORD
# --------------------------------------------------

@bp.post("")
@roles_required(*MANAGER_ROLES)
def create_record():

    data = request.get_json(silent=True) or {}

    # Validate student.
    student_id = data.get("student_id")

    try:
        student_id = int(student_id)

    except (ValueError, TypeError):
        return jsonify({
            "error": "Valid student_id is required."
        }), 400

    student = db.session.get(
        User,
        student_id
    )

    if not student or student.role != "student":
        return jsonify({
            "error": "Valid student_id is required."
        }), 400

    # Validate date and minutes late.
    try:
        day = date.fromisoformat(
            data.get("date", date.today().isoformat())
        )

        if day > date.today():
            return jsonify({
                "error": "Latecomer date cannot be in the future."
            }), 400

        minutes = int(
            data.get("minutes_late", 0)
        )

        if minutes < 0:
            raise ValueError()

    except (ValueError, TypeError):
        return jsonify({
            "error": "Invalid date or minutes_late."
        }), 400

    # Validate arrival time.
    arrival_time = data.get("arrival_time")

    if (
        not isinstance(arrival_time, str)
        or not arrival_time.strip()
    ):
        return jsonify({
            "error": "arrival_time is required."
        }), 400

    arrival_time = arrival_time.strip()

    # Create latecomer record.
    row = Latecomer(
        student_id=student.id,
        date=day,
        arrival_time=arrival_time,
        reason=data.get("reason"),
        minutes_late=minutes,
        recorded_by=current_user_id()
    )

    db.session.add(row)
    db.session.flush()

    # Notify student.
    create_latecomer_notification(
        user_id=student.id,
        title="Late Arrival Recorded",
        message=(
            f"A late arrival has been recorded for you on "
            f"{day.isoformat()}. "
            f"Minutes late: {minutes}."
        ),
        record_id=row.id
    )

    # Count monthly late arrivals.
    monthly_count = Latecomer.query.filter(
        Latecomer.student_id == student.id,
        db.extract("year", Latecomer.date) == day.year,
        db.extract("month", Latecomer.date) == day.month
    ).count()

    # Send warning at the threshold.
    if monthly_count == LATECOMER_WARNING_THRESHOLD:

        create_latecomer_notification(
            user_id=student.id,
            title="Repeated Late Arrival Warning",
            message=(
                f"You have reached {monthly_count} late arrivals "
                f"during {day.strftime('%B %Y')}. "
                "Please improve your punctuality."
            ),
            record_id=row.id
        )

    db.session.commit()

    return jsonify({
        "message": "Latecomer record created successfully",
        "latecomer": row.to_dict(),
        "monthly_latecomer_count": monthly_count,
        "warning_threshold": LATECOMER_WARNING_THRESHOLD
    }), 201


# --------------------------------------------------
# 3. DELETE LATECOMER RECORD
# --------------------------------------------------

@bp.delete("/<int:record_id>")
@roles_required(*DELETE_ROLES)
def delete_record(record_id):

    row = db.session.get(
        Latecomer,
        record_id
    )

    if not row:
        return jsonify({
            "error": "Record not found."
        }), 404

    db.session.delete(row)
    db.session.commit()

    return jsonify({
        "message": "Latecomer record deleted successfully"
    }), 200
