
from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt

from database import db
from models.complaint import Complaint
from models.user import User
from models.notification import Notification

from routes.common import current_user_id
from ai.complaint_classifier import classify_complaint


bp = Blueprint(
    "complaints",
    __name__,
    url_prefix="/api/complaints"
)


VALID_STATUSES = (
    "open",
    "in_progress",
    "resolved",
    "rejected"
)

VALID_PRIORITIES = (
    "low",
    "medium",
    "high"
)

MANAGER_ROLES = (
    "admin",
    "super_admin",
    "campus_admin",
    "hod"
)

STAFF_ROLES = (
    "staff",
    "maintenance",
    "maintenance_staff"
)


def get_role():
    return get_jwt().get("role")


def complaint_access_error():
    return jsonify({
        "error": "You do not have permission to access this complaint"
    }), 403


def get_visible_complaints(user_id, role):
    if role in MANAGER_ROLES:
        return Complaint.query

    if role in STAFF_ROLES:
        return Complaint.query.filter_by(assigned_to=user_id)

    if role == "student":
        return Complaint.query.filter_by(submitted_by=user_id)

    return None


# --------------------------------------------------
# NOTIFICATION HELPER
# --------------------------------------------------

def create_complaint_notification(
    user_id,
    title,
    message,
    complaint_id
):
    notification = Notification(
        user_id=user_id,
        title=title,
        message=message,
        category="complaint",
        related_module="complaint",
        related_id=complaint_id
    )

    db.session.add(notification)


# --------------------------------------------------
# 1. VIEW COMPLAINTS
# --------------------------------------------------

@bp.get("")
@jwt_required()
def list_complaints():

    user_id = current_user_id()
    role = get_role()

    query = get_visible_complaints(user_id, role)

    if query is None:
        return complaint_access_error()

    complaints = query.order_by(
        Complaint.created_at.desc()
    ).all()

    return jsonify([
        complaint.to_dict()
        for complaint in complaints
    ])


# --------------------------------------------------
# 2. VIEW ONE COMPLAINT
# --------------------------------------------------

@bp.get("/<int:complaint_id>")
@jwt_required()
def get_complaint(complaint_id):

    user_id = current_user_id()
    role = get_role()

    complaint = db.session.get(Complaint, complaint_id)

    if not complaint:
        return jsonify({
            "error": "Complaint not found"
        }), 404

    allowed = (
        role in MANAGER_ROLES
        or (
            role in STAFF_ROLES
            and complaint.assigned_to == user_id
        )
        or (
            role == "student"
            and complaint.submitted_by == user_id
        )
    )

    if not allowed:
        return complaint_access_error()

    return jsonify(complaint.to_dict())


# --------------------------------------------------
# 3. SUBMIT COMPLAINT
# --------------------------------------------------

@bp.post("")
@jwt_required()
def create_complaint():

    if get_role() != "student":
        return jsonify({
            "error": "Only students can submit complaints"
        }), 403

    data = request.get_json(silent=True) or {}

    title = data.get("title")
    description = data.get("description")

    if not isinstance(title, str) or not title.strip():
        return jsonify({
            "error": "A valid title is required"
        }), 400

    if not isinstance(description, str) or not description.strip():
        return jsonify({
            "error": "A valid description is required"
        }), 400

    title = title.strip()
    description = description.strip()

    if len(title) > 180:
        return jsonify({
            "error": "Title cannot exceed 180 characters"
        }), 400

    prediction = classify_complaint(
        title + " " + description
    )

    category = data.get("category") or prediction["category"]
    priority = data.get("priority") or prediction["priority"]

    if not isinstance(category, str) or not category.strip():
        return jsonify({
            "error": "Invalid complaint category"
        }), 400

    if len(category.strip()) > 80:
        return jsonify({
            "error": "Category cannot exceed 80 characters"
        }), 400

    if priority not in VALID_PRIORITIES:
        return jsonify({
            "error": "Priority must be low, medium, or high"
        }), 400

    complaint = Complaint(
        submitted_by=current_user_id(),
        title=title,
        description=description,
        category=category.strip(),
        priority=priority
    )

    db.session.add(complaint)
    db.session.flush()

    # Notify the student that the complaint was submitted.
    create_complaint_notification(
        user_id=complaint.submitted_by,
        title="Complaint Submitted",
        message=(
            f"Your complaint '{complaint.title}' "
            "has been submitted successfully."
        ),
        complaint_id=complaint.id
    )

    db.session.commit()

    return jsonify({
        "message": "Complaint submitted successfully",
        "complaint": complaint.to_dict(),
        "ai_prediction": prediction
    }), 201


# --------------------------------------------------
# 4. UPDATE COMPLAINT
# --------------------------------------------------

@bp.patch("/<int:complaint_id>")
@jwt_required()
def update_complaint(complaint_id):

    user_id = current_user_id()
    role = get_role()

    complaint = db.session.get(Complaint, complaint_id)

    if not complaint:
        return jsonify({
            "error": "Complaint not found"
        }), 404

    is_manager = role in MANAGER_ROLES

    is_assigned_staff = (
        role in STAFF_ROLES
        and complaint.assigned_to == user_id
    )

    if not is_manager and not is_assigned_staff:
        return complaint_access_error()

    data = request.get_json(silent=True) or {}

    allowed_fields = {
        "status",
        "priority",
        "category",
        "assigned_to",
        "resolution_note"
    }

    if not data or any(key not in allowed_fields for key in data):
        return jsonify({
            "error": "Invalid or empty update data"
        }), 400

    old_assigned_to = complaint.assigned_to
    old_status = complaint.status

    # Only admin and HOD can assign or reassign complaints.
    if "assigned_to" in data:

        if not is_manager:
            return jsonify({
                "error": "Only admin or HOD can assign complaints"
            }), 403

        assigned_to = data["assigned_to"]

        if assigned_to is None:
            complaint.assigned_to = None

        else:
            try:
                assigned_to = int(assigned_to)
            except (ValueError, TypeError):
                return jsonify({
                    "error": "assigned_to must be a valid user ID"
                }), 400

            staff_member = db.session.get(User, assigned_to)

            if not staff_member:
                return jsonify({
                    "error": "Assigned user does not exist"
                }), 404

            if staff_member.role not in STAFF_ROLES:
                return jsonify({
                    "error": (
                        "Complaint can only be assigned to staff "
                        "or maintenance staff"
                    )
                }), 400

            complaint.assigned_to = staff_member.id

    if "status" in data:

        if data["status"] not in VALID_STATUSES:
            return jsonify({
                "error": "Invalid complaint status"
            }), 400

        complaint.status = data["status"]

    if "priority" in data:

        if not is_manager:
            return jsonify({
                "error": "Only admin or HOD can change complaint priority"
            }), 403

        if data["priority"] not in VALID_PRIORITIES:
            return jsonify({
                "error": "Priority must be low, medium, or high"
            }), 400

        complaint.priority = data["priority"]

    if "category" in data:

        if not is_manager:
            return jsonify({
                "error": "Only admin or HOD can change complaint category"
            }), 403

        category = data["category"]

        if (
            not isinstance(category, str)
            or not category.strip()
            or len(category.strip()) > 80
        ):
            return jsonify({
                "error": "Invalid complaint category"
            }), 400

        complaint.category = category.strip()

    if "resolution_note" in data:

        note = data["resolution_note"]

        if note is not None and not isinstance(note, str):
            return jsonify({
                "error": "Resolution note must be text"
            }), 400

        complaint.resolution_note = (
            note.strip() if note else None
        )

    # Notify newly assigned staff only when assignment changes.
    if (
        complaint.assigned_to is not None
        and complaint.assigned_to != old_assigned_to
    ):
        create_complaint_notification(
            user_id=complaint.assigned_to,
            title="New Complaint Assigned",
            message=(
                f"The complaint '{complaint.title}' "
                "has been assigned to you."
            ),
            complaint_id=complaint.id
        )

    # Notify the student when status changes to resolved.
    if (
        complaint.status == "resolved"
        and old_status != "resolved"
    ):
        create_complaint_notification(
            user_id=complaint.submitted_by,
            title="Complaint Resolved",
            message=(
                f"Your complaint '{complaint.title}' "
                "has been resolved. "
                f"Note: {complaint.resolution_note or 'No resolution note provided.'}"
            ),
            complaint_id=complaint.id
        )

    # Notify the student when status changes to rejected.
    elif (
        complaint.status == "rejected"
        and old_status != "rejected"
    ):
        create_complaint_notification(
            user_id=complaint.submitted_by,
            title="Complaint Rejected",
            message=(
                f"Your complaint '{complaint.title}' "
                "has been rejected. "
                f"Reason: {complaint.resolution_note or 'No reason provided.'}"
            ),
            complaint_id=complaint.id
        )

    db.session.commit()

    return jsonify({
        "message": "Complaint updated successfully",
        "complaint": complaint.to_dict()
    })


# --------------------------------------------------
# 5. STUDENT'S OWN COMPLAINTS
# --------------------------------------------------

@bp.get("/my")
@jwt_required()
def my_complaints():

    if get_role() != "student":
        return jsonify({
            "error": "Only students can access this endpoint"
        }), 403

    complaints = Complaint.query.filter_by(
        submitted_by=current_user_id()
    ).order_by(
        Complaint.created_at.desc()
    ).all()

    return jsonify([
        complaint.to_dict()
        for complaint in complaints
    ])


# --------------------------------------------------
# 6. STAFF'S ASSIGNED COMPLAINTS
# --------------------------------------------------

@bp.get("/assigned")
@jwt_required()
def assigned_complaints():

    if get_role() not in STAFF_ROLES:
        return jsonify({
            "error": "Only staff can access assigned complaints"
        }), 403

    complaints = Complaint.query.filter_by(
        assigned_to=current_user_id()
    ).order_by(
        Complaint.created_at.desc()
    ).all()

    return jsonify([
        complaint.to_dict()
        for complaint in complaints
    ])
