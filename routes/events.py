
from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt
from datetime import date

from database import db
from models.event import CampusEvent, EventRegistration
from models.notification import Notification
from models.user import User
from routes.common import roles_required, current_user_id


bp = Blueprint("events", __name__, url_prefix="/api/events")


# ==========================================
# EVENT MANAGEMENT ROLES
# ==========================================

EVENT_MANAGEMENT_ROLES = (
    "super_admin",
    "campus_admin",
    "hod",
    "staff",
    "event_coordinator"
)


# ==========================================
# HELPER FUNCTIONS
# ==========================================

def event_details(event):

    registered_count = EventRegistration.query.filter_by(
        event_id=event.id
    ).count()

    data = event.to_dict()

    data["registered_count"] = registered_count

    data["available_seats"] = max(
        0,
        event.capacity - registered_count
    )

    return data


def create_event_notification(
    user_id,
    title,
    message,
    event_id
):

    notification = Notification(
        user_id=user_id,
        title=title,
        message=message,
        category="event",
        related_module="event",
        related_id=event_id
    )

    db.session.add(notification)


def notify_registered_students(event, title, message):

    registrations = EventRegistration.query.filter_by(
        event_id=event.id
    ).all()

    notified_users = set()

    for registration in registrations:

        if registration.student_id in notified_users:
            continue

        create_event_notification(
            user_id=registration.student_id,
            title=title,
            message=message,
            event_id=event.id
        )

        notified_users.add(registration.student_id)


# ==========================================
# 1. VIEW ALL EVENTS
# ==========================================

@bp.get("")
@jwt_required()
def list_events():

    events = CampusEvent.query.order_by(
        CampusEvent.event_date
    ).all()

    return jsonify([
        event_details(event)
        for event in events
    ]), 200


# ==========================================
# 2. CREATE AN EVENT
# ==========================================

@bp.post("")
@roles_required(*EVENT_MANAGEMENT_ROLES)
def create_event():

    data = request.get_json(silent=True) or {}

    title = data.get("title")
    event_date = data.get("event_date")

    if (
        not isinstance(title, str)
        or not title.strip()
        or not event_date
    ):
        return jsonify({
            "error": "title and event_date are required"
        }), 400

    try:
        event_day = date.fromisoformat(event_date)

    except (ValueError, TypeError):
        return jsonify({
            "error": "event_date must be in YYYY-MM-DD format"
        }), 400

    if event_day < date.today():
        return jsonify({
            "error": "Past events cannot be created"
        }), 400

    try:
        capacity = int(data.get("capacity", 100))

    except (ValueError, TypeError):
        return jsonify({
            "error": "capacity must be a valid number"
        }), 400

    if capacity <= 0:
        return jsonify({
            "error": "capacity must be greater than zero"
        }), 400

    event = CampusEvent(
        title=title.strip(),
        description=data.get("description"),
        category=data.get("category"),
        event_date=event_day,
        start_time=data.get("start_time"),
        venue=data.get("venue"),
        capacity=capacity,
        created_by=current_user_id()
    )

    db.session.add(event)
    db.session.flush()

    # Notify every student about the new event.
    students = User.query.filter_by(
        role="student"
    ).all()

    for student in students:

        create_event_notification(
            user_id=student.id,
            title="New Campus Event",
            message=(
                f"A new event '{event.title}' has been announced "
                f"for {event.event_date.isoformat()}."
            ),
            event_id=event.id
        )

    db.session.commit()

    return jsonify(event_details(event)), 201


# ==========================================
# 3. REGISTER FOR AN EVENT
# ==========================================

@bp.post("/<int:event_id>/register")
@jwt_required()
def register_event(event_id):

    if get_jwt().get("role") != "student":
        return jsonify({
            "error": "Only students can register for events"
        }), 403

    event = db.session.get(
        CampusEvent,
        event_id
    )

    if not event:
        return jsonify({
            "error": "Event not found"
        }), 404

    if event.event_date < date.today():
        return jsonify({
            "error": "Registration is closed for past events"
        }), 400

    student_id = current_user_id()

    existing = EventRegistration.query.filter_by(
        event_id=event_id,
        student_id=student_id
    ).first()

    if existing:
        return jsonify({
            "error": "Already registered for this event"
        }), 409

    registered_count = EventRegistration.query.filter_by(
        event_id=event_id
    ).count()

    if registered_count >= event.capacity:
        return jsonify({
            "error": "Event is full"
        }), 409

    registration = EventRegistration(
        event_id=event_id,
        student_id=student_id
    )

    db.session.add(registration)

    create_event_notification(
        user_id=student_id,
        title="Event Registration Successful",
        message=(
            f"You have successfully registered for "
            f"'{event.title}'."
        ),
        event_id=event.id
    )

    db.session.commit()

    return jsonify({
        "message": "Registered successfully",
        "event": event_details(event)
    }), 201


# ==========================================
# 4. VIEW REGISTRATIONS FOR AN EVENT
# ==========================================

@bp.get("/<int:event_id>/registrations")
@roles_required(*EVENT_MANAGEMENT_ROLES)
def event_registrations(event_id):

    event = db.session.get(
        CampusEvent,
        event_id
    )

    if not event:
        return jsonify({
            "error": "Event not found"
        }), 404

    registrations = EventRegistration.query.filter_by(
        event_id=event_id
    ).all()

    return jsonify([
        registration.to_dict()
        for registration in registrations
    ]), 200


# ==========================================
# 5. UPDATE AN EVENT
# ==========================================

@bp.put("/<int:event_id>")
@roles_required(*EVENT_MANAGEMENT_ROLES)
def update_event(event_id):

    event = db.session.get(
        CampusEvent,
        event_id
    )

    if not event:
        return jsonify({
            "error": "Event not found"
        }), 404

    data = request.get_json(silent=True) or {}

    if not data:
        return jsonify({
            "error": "No update data provided"
        }), 400

    if "title" in data:

        if (
            not isinstance(data["title"], str)
            or not data["title"].strip()
        ):
            return jsonify({
                "error": "title cannot be empty"
            }), 400

        event.title = data["title"].strip()

    if "event_date" in data:

        try:
            new_date = date.fromisoformat(
                data["event_date"]
            )

        except (ValueError, TypeError):
            return jsonify({
                "error": "event_date must be in YYYY-MM-DD format"
            }), 400

        if new_date < date.today():
            return jsonify({
                "error": "Event date cannot be in the past"
            }), 400

        event.event_date = new_date

    if "capacity" in data:

        try:
            new_capacity = int(data["capacity"])

        except (ValueError, TypeError):
            return jsonify({
                "error": "capacity must be a valid number"
            }), 400

        registered_count = EventRegistration.query.filter_by(
            event_id=event_id
        ).count()

        if (
            new_capacity <= 0
            or new_capacity < registered_count
        ):
            return jsonify({
                "error": (
                    "Capacity cannot be less than "
                    "the current registrations"
                )
            }), 400

        event.capacity = new_capacity

    for field in [
        "description",
        "category",
        "start_time",
        "venue"
    ]:

        if field in data:
            setattr(event, field, data[field])

    # Notify registered students about the event update.
    notify_registered_students(
        event,
        title="Campus Event Updated",
        message=(
            f"The event '{event.title}' has been updated. "
            "Please check the latest event details."
        )
    )

    db.session.commit()

    return jsonify({
        "message": "Event updated successfully",
        "event": event_details(event)
    }), 200


# ==========================================
# 6. DELETE / CANCEL AN EVENT
# ==========================================

@bp.delete("/<int:event_id>")
@roles_required(*EVENT_MANAGEMENT_ROLES)
def delete_event(event_id):

    event = db.session.get(
        CampusEvent,
        event_id
    )

    if not event:
        return jsonify({
            "error": "Event not found"
        }), 404

    # Notify registered students before deleting registrations.
    notify_registered_students(
        event,
        title="Campus Event Cancelled",
        message=(
            f"The event '{event.title}' scheduled for "
            f"{event.event_date.isoformat()} has been cancelled."
        )
    )

    # Delete registrations before deleting the event.
    EventRegistration.query.filter_by(
        event_id=event_id
    ).delete(synchronize_session=False)

    db.session.delete(event)
    db.session.commit()

    return jsonify({
        "message": "Event deleted successfully"
    }), 200


# ==========================================
# 7. VIEW MY EVENT REGISTRATIONS
# ==========================================

@bp.get("/my-registrations")
@jwt_required()
def my_event_registrations():

    if get_jwt().get("role") != "student":
        return jsonify({
            "error": "Only students can view their registrations"
        }), 403

    registrations = EventRegistration.query.filter_by(
        student_id=current_user_id()
    ).all()

    result = []

    for registration in registrations:

        event = db.session.get(
            CampusEvent,
            registration.event_id
        )

        if event:

            result.append({
                "registration": registration.to_dict(),
                "event": event_details(event)
            })

    return jsonify(result), 200
