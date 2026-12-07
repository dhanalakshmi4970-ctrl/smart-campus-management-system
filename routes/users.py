
from flask import Blueprint, request, jsonify
from flask_jwt_extended import get_jwt_identity
from sqlalchemy.exc import IntegrityError

from database import db
from models.user import User
from models.department import Department
from routes.common import roles_required


bp = Blueprint("users", __name__, url_prefix="/api/users")

SUPER_ADMIN = "super_admin"
CAMPUS_ADMIN = "campus_admin"
HOD = "hod"

ADMIN_ROLES = (SUPER_ADMIN, CAMPUS_ADMIN)

ALL_ROLES = {
    SUPER_ADMIN,
    CAMPUS_ADMIN,
    HOD,
    "staff",
    "student",
    "security",
    "maintenance",
    "event_coordinator"
}

MANAGEABLE_ROLES = ALL_ROLES - {SUPER_ADMIN}


def get_logged_in_user():
    return db.session.get(User, int(get_jwt_identity()))


def can_manage_target(actor, target):
    if actor.role == SUPER_ADMIN:
        return target.role != SUPER_ADMIN or actor.id == target.id

    if actor.role == CAMPUS_ADMIN:
        return (
            target.role not in {SUPER_ADMIN, CAMPUS_ADMIN}
            and target.id != actor.id
        )

    return False


def validate_department(department_id):
    if department_id in (None, ""):
        return None, None

    try:
        department_id = int(department_id)
    except (ValueError, TypeError):
        return None, "Invalid department ID."

    department = db.session.get(Department, department_id)

    if not department:
        return None, "Department not found."

    return department, None


@bp.get("/")
@roles_required(SUPER_ADMIN, CAMPUS_ADMIN, HOD)
def get_users():
    actor = get_logged_in_user()

    if not actor:
        return jsonify({"error": "User account not found."}), 404

    query = User.query

    if actor.role == HOD:
        if not actor.department_id:
            return jsonify({"users": [], "total": 0}), 200
        query = query.filter_by(department_id=actor.department_id)

    elif actor.role == CAMPUS_ADMIN:
        query = query.filter(User.role != SUPER_ADMIN)

    users = query.order_by(User.created_at.desc()).all()

    return jsonify({
        "users": [user.to_dict() for user in users],
        "total": len(users)
    }), 200


@bp.get("/<int:user_id>")
@roles_required(SUPER_ADMIN, CAMPUS_ADMIN, HOD)
def get_user(user_id):
    actor = get_logged_in_user()
    target = db.session.get(User, user_id)

    if not target:
        return jsonify({"error": "User not found."}), 404

    if actor.role == HOD:
        if (
            not actor.department_id
            or target.department_id != actor.department_id
        ):
            return jsonify({"error": "You cannot access this user."}), 403

    elif actor.role == CAMPUS_ADMIN:
        if target.role == SUPER_ADMIN:
            return jsonify({"error": "You cannot access this user."}), 403

    return jsonify({"user": target.to_dict()}), 200


@bp.post("/")
@roles_required(*ADMIN_ROLES)
def create_user():
    actor = get_logged_in_user()
    data = request.get_json(silent=True) or {}

    name = (data.get("name") or "").strip()
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""
    role = (data.get("role") or "").strip().lower()

    if not name or not email or not password or not role:
        return jsonify({
            "error": "Name, email, password and role are required."
        }), 400

    if len(name) > 120 or len(email) > 120:
        return jsonify({"error": "Name or email is too long."}), 400

    if len(password) < 8:
        return jsonify({
            "error": "Password must contain at least 8 characters."
        }), 400

    if role not in MANAGEABLE_ROLES:
        return jsonify({"error": "Invalid or unauthorized role."}), 400

    if actor.role == CAMPUS_ADMIN and role in {
        SUPER_ADMIN,
        CAMPUS_ADMIN
    }:
        return jsonify({
            "error": "Campus Admin cannot create this role."
        }), 403

    if User.query.filter_by(email=email).first():
        return jsonify({"error": "Email already registered."}), 409

    department, error = validate_department(data.get("department_id"))

    if error:
        return jsonify({"error": error}), 400

    if role == HOD and not department:
        return jsonify({
            "error": "An HOD must be assigned to a department."
        }), 400

    if role == HOD and department.hod_id:
        return jsonify({
            "error": "This department already has an assigned HOD."
        }), 409

    user = User(
        name=name,
        email=email,
        role=role,
        department_id=department.id if department else None,
        department=department.name if department else None,
        student_id=data.get("student_id"),
        year=data.get("year"),
        employee_id=data.get("employee_id"),
        designation=data.get("designation"),
        shift=data.get("shift"),
        account_status="approved"
    )

    user.set_password(password)

    try:
        db.session.add(user)
        db.session.flush()

        if role == HOD:
            department.hod_id = user.id

        db.session.commit()

        return jsonify({
            "message": "User created successfully.",
            "user": user.to_dict()
        }), 201

    except IntegrityError:
        db.session.rollback()
        return jsonify({"error": "Email or another unique field already exists."}), 409


@bp.put("/<int:user_id>")
@roles_required(*ADMIN_ROLES)
def update_user(user_id):
    actor = get_logged_in_user()
    target = db.session.get(User, user_id)

    if not target:
        return jsonify({"error": "User not found."}), 404

    if not can_manage_target(actor, target):
        return jsonify({"error": "You cannot manage this user."}), 403

    data = request.get_json(silent=True) or {}

    if "name" in data:
        name = (data.get("name") or "").strip()
        if not name or len(name) > 120:
            return jsonify({"error": "Invalid name."}), 400
        target.name = name

    if "email" in data:
        email = (data.get("email") or "").strip().lower()
        if not email or len(email) > 120:
            return jsonify({"error": "Invalid email."}), 400

        existing = User.query.filter(
            User.email == email,
            User.id != target.id
        ).first()

        if existing:
            return jsonify({"error": "Email already registered."}), 409

        target.email = email

    if "role" in data:
        new_role = (data.get("role") or "").strip().lower()

        if new_role not in MANAGEABLE_ROLES:
            return jsonify({"error": "Invalid or unauthorized role."}), 400

        if actor.role == CAMPUS_ADMIN and new_role in {
            SUPER_ADMIN,
            CAMPUS_ADMIN
        }:
            return jsonify({"error": "You cannot assign this role."}), 403

        if target.role == HOD and new_role != HOD:
            old_department = db.session.get(
                Department, target.department_id
            )
            if old_department and old_department.hod_id == target.id:
                old_department.hod_id = None

        target.role = new_role

    if "department_id" in data:
        department, error = validate_department(data.get("department_id"))

        if error:
            return jsonify({"error": error}), 400

        if target.role == HOD and not department:
            return jsonify({
                "error": "An HOD must be assigned to a department."
            }), 400

        if target.role == HOD and department.hod_id not in (
            None, target.id
        ):
            return jsonify({
                "error": "This department already has an assigned HOD."
            }), 409

        old_department = db.session.get(
            Department, target.department_id
        ) if target.department_id else None

        if old_department and old_department.hod_id == target.id:
            old_department.hod_id = None

        target.department_id = department.id if department else None
        target.department = department.name if department else None

        if target.role == HOD and department:
            department.hod_id = target.id

    for field in ("student_id", "year", "employee_id", "designation", "shift"):
        if field in data:
            setattr(target, field, data[field])

    if "password" in data:
        password = data.get("password") or ""
        if len(password) < 8:
            return jsonify({
                "error": "New password must contain at least 8 characters."
            }), 400
        target.set_password(password)

    try:
        db.session.commit()
        return jsonify({
            "message": "User updated successfully.",
            "user": target.to_dict()
        }), 200

    except IntegrityError:
        db.session.rollback()
        return jsonify({"error": "Unable to update user. Check unique fields."}), 409


@bp.patch("/<int:user_id>/status")
@roles_required(*ADMIN_ROLES)
def update_user_status(user_id):
    actor = get_logged_in_user()
    target = db.session.get(User, user_id)

    if not target:
        return jsonify({"error": "User not found."}), 404

    if not can_manage_target(actor, target):
        return jsonify({"error": "You cannot manage this user."}), 403

    data = request.get_json(silent=True) or {}
    status = (data.get("account_status") or "").strip().lower()

    if status not in {"approved", "inactive", "suspended"}:
        return jsonify({
            "error": "Status must be approved, inactive or suspended."
        }), 400

    target.account_status = status
    db.session.commit()

    return jsonify({
        "message": "Account status updated successfully.",
        "user": target.to_dict()
    }), 200


@bp.delete("/<int:user_id>")
@roles_required(SUPER_ADMIN, CAMPUS_ADMIN)
def delete_user(user_id):
    actor = get_logged_in_user()
    target = db.session.get(User, user_id)

    if not target:
        return jsonify({"error": "User not found."}), 404

    if not can_manage_target(actor, target):
        return jsonify({"error": "You cannot delete this user."}), 403

    if target.id == actor.id:
        return jsonify({
            "error": "You cannot delete your own account."
        }), 400

    if target.role == HOD:
        department = db.session.get(
            Department, target.department_id
        )
        if department and department.hod_id == target.id:
            department.hod_id = None

    db.session.delete(target)

    try:
        db.session.commit()
        return jsonify({"message": "User deleted successfully."}), 200
    except IntegrityError:
        db.session.rollback()
        return jsonify({
            "error": "Cannot delete this user because related records exist. Deactivate the account instead."
        }), 409
