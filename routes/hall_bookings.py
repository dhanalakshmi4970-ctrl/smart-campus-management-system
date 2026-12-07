
from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt
from datetime import date, datetime

from database import db
from models.hall_booking import HallBooking
from models.notification import Notification
from routes.common import roles_required, current_user_id


bp = Blueprint(
    "hall_bookings",
    __name__,
    url_prefix="/api/hall-bookings"
)


# --------------------------------------------------
# NOTIFICATION HELPER
# --------------------------------------------------

def create_booking_notification(
    user_id,
    title,
    message,
    booking_id
):
    notification = Notification(
        user_id=user_id,
        title=title,
        message=message,
        category="hall_booking",
        related_module="hall_booking",
        related_id=booking_id
    )

    db.session.add(notification)


# --------------------------------------------------
# VALIDATE DATE AND TIME
# --------------------------------------------------

def validate_booking_details(data):

    required = [
        "hall_name",
        "event_title",
        "booking_date",
        "start_time",
        "end_time",
        "expected_people"
    ]

    if any(data.get(k) in (None, "") for k in required):
        return None, "Missing required booking fields"

    try:
        booking_date = date.fromisoformat(data["booking_date"])

        start = datetime.strptime(
            data["start_time"], "%H:%M"
        ).time()

        end = datetime.strptime(
            data["end_time"], "%H:%M"
        ).time()

        people = int(data["expected_people"])

        if booking_date < date.today():
            return None, "Booking date cannot be in the past"

        if people < 1:
            return None, "Expected people must be at least 1"

        if start >= end:
            return None, "End time must be later than start time"

    except (ValueError, TypeError):
        return None, "Invalid date, time or expected people"

    return {
        "booking_date": booking_date,
        "start_time": start.strftime("%H:%M"),
        "end_time": end.strftime("%H:%M"),
        "expected_people": people
    }, None


# --------------------------------------------------
# CHECK CONFLICTING BOOKINGS
# --------------------------------------------------

def find_conflict(
    hall_name,
    booking_date,
    start_time,
    end_time,
    exclude_booking_id=None
):

    query = HallBooking.query.filter_by(
        hall_name=hall_name,
        booking_date=booking_date
    ).filter(
        HallBooking.status.in_(["pending", "approved"]),
        HallBooking.start_time < end_time,
        HallBooking.end_time > start_time
    )

    if exclude_booking_id is not None:
        query = query.filter(
            HallBooking.id != exclude_booking_id
        )

    return query.first()


# --------------------------------------------------
# 1. VIEW BOOKINGS
# --------------------------------------------------

@bp.get("")
@jwt_required()
def list_bookings():

    role = get_jwt().get("role")

    query = HallBooking.query.order_by(
        HallBooking.booking_date,
        HallBooking.start_time
    )

    # Students see only their own bookings.
    if role not in ("admin", "hod", "staff"):
        query = query.filter_by(
            requested_by=current_user_id()
        )

    return jsonify([
        booking.to_dict()
        for booking in query.all()
    ]), 200


# --------------------------------------------------
# 2. CHECK HALL AVAILABILITY
# --------------------------------------------------

@bp.get("/availability")
@jwt_required()
def check_availability():

    hall_name = request.args.get("hall_name")
    booking_date = request.args.get("booking_date")
    start_time = request.args.get("start_time")
    end_time = request.args.get("end_time")

    data = {
        "hall_name": hall_name,
        "event_title": "Availability Check",
        "booking_date": booking_date,
        "start_time": start_time,
        "end_time": end_time,
        "expected_people": 1
    }

    validated, error = validate_booking_details(data)

    if error:
        return jsonify({
            "error": error
        }), 400

    conflict = find_conflict(
        hall_name,
        validated["booking_date"],
        validated["start_time"],
        validated["end_time"]
    )

    return jsonify({
        "hall_name": hall_name,
        "booking_date": booking_date,
        "start_time": start_time,
        "end_time": end_time,
        "available": conflict is None,
        "message": (
            "Hall is available"
            if conflict is None
            else "Hall is already booked or has a pending request"
        )
    }), 200


# --------------------------------------------------
# 3. CREATE BOOKING
# --------------------------------------------------

@bp.post("")
@jwt_required()
def create_booking():

    data = request.get_json(silent=True) or {}

    validated, error = validate_booking_details(data)

    if error:
        return jsonify({
            "error": error
        }), 400

    conflict = find_conflict(
        data["hall_name"],
        validated["booking_date"],
        validated["start_time"],
        validated["end_time"]
    )

    if conflict:
        return jsonify({
            "error": "This hall has a conflicting booking"
        }), 409

    booking = HallBooking(
        hall_name=data["hall_name"],
        event_title=data["event_title"],
        booking_date=validated["booking_date"],
        start_time=validated["start_time"],
        end_time=validated["end_time"],
        expected_people=validated["expected_people"],
        purpose=data.get("purpose"),
        requested_by=current_user_id()
    )

    db.session.add(booking)
    db.session.flush()

    # Notify the user that the booking request was submitted.
    create_booking_notification(
        user_id=booking.requested_by,
        title="Hall Booking Submitted",
        message=(
            f"Your booking request for '{booking.event_title}' "
            f"in {booking.hall_name} has been submitted "
            "and is awaiting approval."
        ),
        booking_id=booking.id
    )

    db.session.commit()

    return jsonify({
        "message": "Hall booking submitted successfully",
        "booking": booking.to_dict()
    }), 201


# --------------------------------------------------
# 4. APPROVE OR REJECT BOOKING
# --------------------------------------------------

@bp.patch("/<int:booking_id>/decision")
@roles_required("admin", "hod", "staff")
def decide_booking(booking_id):

    booking = db.session.get(
        HallBooking,
        booking_id
    )

    if not booking:
        return jsonify({
            "error": "Booking not found"
        }), 404

    if booking.status != "pending":
        return jsonify({
            "error": "Only pending bookings can be approved or rejected"
        }), 400

    status = (
        request.get_json(silent=True) or {}
    ).get("status")

    if status not in ("approved", "rejected"):
        return jsonify({
            "error": "Status must be approved or rejected"
        }), 400

    if status == "approved":

        conflict = find_conflict(
            booking.hall_name,
            booking.booking_date,
            booking.start_time,
            booking.end_time,
            exclude_booking_id=booking.id
        )

        if conflict and conflict.status == "approved":
            return jsonify({
                "error": "Another approved booking conflicts with this time"
            }), 409

    booking.status = status
    booking.reviewed_by = current_user_id()

    # Notify the student about the decision.
    if status == "approved":

        create_booking_notification(
            user_id=booking.requested_by,
            title="Hall Booking Approved",
            message=(
                f"Your hall booking for '{booking.event_title}' "
                f"in {booking.hall_name} has been approved."
            ),
            booking_id=booking.id
        )

    elif status == "rejected":

        create_booking_notification(
            user_id=booking.requested_by,
            title="Hall Booking Rejected",
            message=(
                f"Your hall booking request for "
                f"'{booking.event_title}' in {booking.hall_name} "
                "has been rejected."
            ),
            booking_id=booking.id
        )

    db.session.commit()

    return jsonify({
        "message": f"Booking {status} successfully",
        "booking": booking.to_dict()
    }), 200


# --------------------------------------------------
# 5. CANCEL BOOKING
# --------------------------------------------------

@bp.patch("/<int:booking_id>/cancel")
@jwt_required()
def cancel_booking(booking_id):

    booking = db.session.get(
        HallBooking,
        booking_id
    )

    if not booking:
        return jsonify({
            "error": "Booking not found"
        }), 404

    role = get_jwt().get("role")
    user_id = current_user_id()

    is_admin = role in ("admin", "hod", "staff")
    is_owner = booking.requested_by == user_id

    if not is_owner and not is_admin:
        return jsonify({
            "error": "You cannot cancel another user's booking"
        }), 403

    if booking.status not in ("pending", "approved"):
        return jsonify({
            "error": "This booking cannot be cancelled"
        }), 400

    booking.status = "cancelled"

    # Notify the booking owner about the cancellation.
    create_booking_notification(
        user_id=booking.requested_by,
        title="Hall Booking Cancelled",
        message=(
            f"Your hall booking for '{booking.event_title}' "
            f"in {booking.hall_name} has been cancelled."
        ),
        booking_id=booking.id
    )

    db.session.commit()

    return jsonify({
        "message": "Booking cancelled successfully",
        "booking": booking.to_dict()
    }), 200
