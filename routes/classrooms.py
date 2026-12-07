
from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required

from database import db
from models.classroom import Classroom
from models.user import User
from models.notification import Notification
from routes.common import roles_required


bp = Blueprint("classrooms", __name__, url_prefix="/api/classrooms")


# --------------------------------------------------
# ROLE CONFIGURATION
# --------------------------------------------------

ALL_CAMPUS_ROLES = [
    "super_admin",
    "campus_admin",
    "hod",
    "staff",
    "student",
    "security",
    "maintenance",
    "event_coordinator"
]

CLASSROOM_MANAGERS = (
    "super_admin",
    "campus_admin",
    "hod",
    "staff"
)

CLASSROOM_DELETE_ROLES = (
    "super_admin",
    "campus_admin",
    "hod"
)


# --------------------------------------------------
# NOTIFICATION HELPER
# --------------------------------------------------

def notify_classroom_users(title, message, room_id):
    """
    Notify all campus users about important
    classroom changes.
    """

    users = User.query.filter(
        User.role.in_(ALL_CAMPUS_ROLES)
    ).all()

    for user in users:
        notification = Notification(
            user_id=user.id,
            title=title,
            message=message,
            category="classroom",
            related_module="classroom",
            related_id=room_id
        )

        db.session.add(notification)


# --------------------------------------------------
# 1. VIEW ALL CLASSROOMS
# GET /api/classrooms
# --------------------------------------------------

@bp.get("")
@jwt_required()
def list_rooms():

    rooms = Classroom.query.order_by(
        Classroom.room_number
    ).all()

    return jsonify([
        room.to_dict() for room in rooms
    ]), 200


# --------------------------------------------------
# 2. CREATE CLASSROOM
# POST /api/classrooms
# --------------------------------------------------

@bp.post("")
@roles_required(*CLASSROOM_MANAGERS)
def create_room():

    d = request.get_json(silent=True) or {}

    room_number = d.get("room_number")
    capacity = d.get("capacity")

    if not isinstance(room_number, str) or not room_number.strip():
        return jsonify({
            "error": "Valid room_number is required"
        }), 400

    if type(capacity) is not int or capacity < 1:
        return jsonify({
            "error": "Positive integer capacity is required"
        }), 400

    status = d.get("status", "available")

    if status not in ("available", "maintenance"):
        return jsonify({
            "error": "Status must be available or maintenance"
        }), 400

    room_number = room_number.strip()

    existing_room = Classroom.query.filter_by(
        room_number=room_number
    ).first()

    if existing_room:
        return jsonify({
            "error": "Room number already exists"
        }), 409

    room = Classroom(
        room_number=room_number,
        capacity=capacity,
        building=d.get("building"),
        facilities=d.get("facilities"),
        status=status
    )

    db.session.add(room)
    db.session.flush()

    notify_classroom_users(
        title="New Classroom Added",
        message=(
            f"Classroom {room.room_number} has been added. "
            f"Building: {room.building or 'Not specified'}. "
            f"Capacity: {room.capacity}."
        ),
        room_id=room.id
    )

    db.session.commit()

    return jsonify(room.to_dict()), 201


# --------------------------------------------------
# 3. UPDATE CLASSROOM
# PATCH /api/classrooms/<room_id>
# --------------------------------------------------

@bp.patch("/<int:room_id>")
@roles_required(*CLASSROOM_MANAGERS)
def update_room(room_id):

    room = db.session.get(Classroom, room_id)

    if not room:
        return jsonify({
            "error": "Classroom not found"
        }), 404

    d = request.get_json(silent=True) or {}

    if "capacity" in d:
        if type(d["capacity"]) is not int or d["capacity"] < 1:
            return jsonify({
                "error": "Capacity must be a positive integer"
            }), 400

    if "status" in d:
        if d["status"] not in ("available", "maintenance"):
            return jsonify({
                "error": "Status must be available or maintenance"
            }), 400

    old_status = room.status

    for key in ("building", "facilities", "status", "capacity"):
        if key in d:
            setattr(room, key, d[key])

    if old_status != room.status:

        if room.status == "maintenance":
            title = "Classroom Under Maintenance"
            message = (
                f"Classroom {room.room_number} "
                "has been marked as under maintenance. "
                "Please use another available classroom."
            )

        else:
            title = "Classroom Available"
            message = (
                f"Classroom {room.room_number} "
                "is now available for use."
            )

        notify_classroom_users(
            title=title,
            message=message,
            room_id=room.id
        )

    db.session.commit()

    return jsonify(room.to_dict()), 200


# --------------------------------------------------
# 4. DELETE CLASSROOM
# DELETE /api/classrooms/<room_id>
# --------------------------------------------------

@bp.delete("/<int:room_id>")
@roles_required(*CLASSROOM_DELETE_ROLES)
def delete_room(room_id):

    room = db.session.get(Classroom, room_id)

    if not room:
        return jsonify({
            "error": "Classroom not found"
        }), 404

    room_number = room.room_number
    room_id_value = room.id

    notify_classroom_users(
        title="Classroom Removed",
        message=(
            f"Classroom {room_number} "
            "has been removed from the classroom list."
        ),
        room_id=room_id_value
    )

    db.session.delete(room)
    db.session.commit()

    return jsonify({
        "message": "Classroom deleted successfully"
    }), 200
