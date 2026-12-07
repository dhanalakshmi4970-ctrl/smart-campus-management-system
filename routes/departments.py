
from flask import Blueprint, request, jsonify
from flask_jwt_extended import get_jwt_identity
from sqlalchemy.exc import IntegrityError

from database import db
from models.department import Department
from models.user import User
from routes.common import roles_required


bp = Blueprint(
    "departments",
    __name__,
    url_prefix="/api/departments"
)

# ==========================================
# ROLE GROUPS
# ==========================================

ADMIN_ROLES = (
    "super_admin",
    "campus_admin"
)

VIEW_ROLES = (
    "super_admin",
    "campus_admin",
    "hod",
    "staff",
    "student"
)


def get_logged_in_user():
    user_id = int(get_jwt_identity())
    return db.session.get(User, user_id)


def validate_hod(hod_id, department_id=None):

    if hod_id is None:
        return None, None

    try:
        hod_id = int(hod_id)
    except (ValueError, TypeError):
        return None, "Invalid HOD ID."

    hod = db.session.get(User, hod_id)

    if not hod:
        return None, "HOD account not found."

    if hod.role != "hod":
        return None, "Selected user does not have the HOD role."

    if (
        hod.department_id is not None
        and hod.department_id != department_id
    ):
        return None, "This HOD already belongs to another department."

    return hod, None


def assign_hod(department, new_hod):

    old_hod = (
        db.session.get(User, department.hod_id)
        if department.hod_id else None
    )

    if old_hod and old_hod.id != (
        new_hod.id if new_hod else None
    ):
        if old_hod.department_id == department.id:
            old_hod.department_id = None

    department.hod_id = new_hod.id if new_hod else None

    if new_hod:
        new_hod.department_id = department.id


# ==========================================
# GET ALL DEPARTMENTS
# ==========================================

@bp.get("/")
@roles_required(*VIEW_ROLES)
def get_departments():

    user = get_logged_in_user()

    if not user:
        return jsonify({"error": "User not found."}), 404

    query = Department.query

    # Non-admin users can only view their own department.
    if user.role not in ADMIN_ROLES:

        if not user.department_id:
            return jsonify({
                "departments": []
            }), 200

        query = query.filter_by(id=user.department_id)

    departments = query.order_by(
        Department.name.asc()
    ).all()

    return jsonify({
        "departments": [
            department.to_dict()
            for department in departments
        ],
        "total": len(departments)
    }), 200


# ==========================================
# GET ONE DEPARTMENT
# ==========================================

@bp.get("/<int:department_id>")
@roles_required(*VIEW_ROLES)
def get_department(department_id):

    user = get_logged_in_user()

    department = db.session.get(
        Department,
        department_id
    )

    if not department:
        return jsonify({
            "error": "Department not found."
        }), 404

    if user.role not in ADMIN_ROLES:

        if user.department_id != department.id:
            return jsonify({
                "error": "You cannot access another department."
            }), 403

    return jsonify({
        "department": department.to_dict(),
        "members": [
            {
                "id": member.id,
                "name": member.name,
                "email": member.email,
                "role": member.role,
                "employee_id": member.employee_id,
                "student_id": member.student_id
            }
            for member in department.users
        ]
    }), 200


# ==========================================
# CREATE DEPARTMENT
# ==========================================

@bp.post("/")
@roles_required(*ADMIN_ROLES)
def create_department():

    data = request.get_json(silent=True) or {}

    name = (data.get("name") or "").strip()
    code = (data.get("code") or "").strip().upper()
    description = (data.get("description") or "").strip()

    if not name or not code:
        return jsonify({
            "error": "Department name and code are required."
        }), 400

    if len(name) > 120 or len(code) > 20:
        return jsonify({
            "error": "Department name or code is too long."
        }), 400

    if Department.query.filter_by(name=name).first():
        return jsonify({
            "error": "Department name already exists."
        }), 409

    if Department.query.filter_by(code=code).first():
        return jsonify({
            "error": "Department code already exists."
        }), 409

    hod_id = data.get("hod_id")

    new_hod, error = validate_hod(hod_id)

    if error:
        return jsonify({"error": error}), 400

    department = Department(
        name=name,
        code=code,
        description=description or None
    )

    try:
        db.session.add(department)
        db.session.flush()

        if new_hod:
            assign_hod(department, new_hod)

        db.session.commit()

        return jsonify({
            "message": "Department created successfully.",
            "department": department.to_dict()
        }), 201

    except IntegrityError:
        db.session.rollback()

        return jsonify({
            "error": "Department name or code already exists."
        }), 409

    except Exception:
        db.session.rollback()
        raise


# ==========================================
# UPDATE DEPARTMENT
# ==========================================

@bp.put("/<int:department_id>")
@roles_required(*ADMIN_ROLES)
def update_department(department_id):

    department = db.session.get(
        Department,
        department_id
    )

    if not department:
        return jsonify({
            "error": "Department not found."
        }), 404

    data = request.get_json(silent=True) or {}

    if "name" in data:

        name = (data.get("name") or "").strip()

        if not name:
            return jsonify({
                "error": "Department name cannot be empty."
            }), 400

        if len(name) > 120:
            return jsonify({
                "error": "Department name is too long."
            }), 400

        existing = Department.query.filter(
            Department.name == name,
            Department.id != department_id
        ).first()

        if existing:
            return jsonify({
                "error": "Department name already exists."
            }), 409

        department.name = name

    if "code" in data:

        code = (data.get("code") or "").strip().upper()

        if not code:
            return jsonify({
                "error": "Department code cannot be empty."
            }), 400

        if len(code) > 20:
            return jsonify({
                "error": "Department code is too long."
            }), 400

        existing = Department.query.filter(
            Department.code == code,
            Department.id != department_id
        ).first()

        if existing:
            return jsonify({
                "error": "Department code already exists."
            }), 409

        department.code = code

    if "description" in data:
        department.description = (
            data.get("description") or ""
        ).strip() or None

    if "hod_id" in data:

        hod_id = data.get("hod_id")

        new_hod, error = validate_hod(
            hod_id,
            department_id
        )

        if error:
            return jsonify({"error": error}), 400

        assign_hod(department, new_hod)

    try:
        db.session.commit()

        return jsonify({
            "message": "Department updated successfully.",
            "department": department.to_dict()
        }), 200

    except IntegrityError:
        db.session.rollback()

        return jsonify({
            "error": "Unable to update department."
        }), 409


# ==========================================
# DELETE DEPARTMENT
# ==========================================

@bp.delete("/<int:department_id>")
@roles_required(*ADMIN_ROLES)
def delete_department(department_id):

    department = db.session.get(
        Department,
        department_id
    )

    if not department:
        return jsonify({
            "error": "Department not found."
        }), 404

    if department.users:
        return jsonify({
            "error": (
                "Cannot delete this department because users "
                "are still assigned to it."
            )
        }), 409

    if department.hod_id is not None:
        return jsonify({
            "error": (
                "Remove the HOD assignment before deleting "
                "this department."
            )
        }), 409

    db.session.delete(department)
    db.session.commit()

    return jsonify({
        "message": "Department deleted successfully."
    }), 200
