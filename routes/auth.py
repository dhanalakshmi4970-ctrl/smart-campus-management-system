
from flask import Blueprint, request, jsonify
from flask_jwt_extended import (
    create_access_token,
    jwt_required,
    get_jwt_identity
)
from sqlalchemy.exc import IntegrityError

from database import db
from models.user import User
from models.department import Department
from models.specialization import Specialization


bp = Blueprint("auth", __name__, url_prefix="/api/auth")

PUBLIC_REGISTRATION_ROLES = {"student"}


# ==========================================
# REGISTER - STUDENT ONLY
# ==========================================

@bp.post("/register")
def register():

    data = request.get_json(silent=True) or {}

    name = (data.get("name") or "").strip()
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""
    role = (data.get("role") or "").strip().lower()

    if not isinstance(password, str):
        return jsonify({"error": "Invalid password."}), 400

    if not name or not email or not password or not role:
        return jsonify({
            "error": "Name, email, password and role are required."
        }), 400

    if len(name) > 120 or len(email) > 160:
        return jsonify({
            "error": "Name or email is too long."
        }), 400

    if len(password) < 8:
        return jsonify({
            "error": "Password must contain at least 8 characters."
        }), 400

    if role not in PUBLIC_REGISTRATION_ROLES:
        return jsonify({
            "error": (
                "Public registration is available for students only. "
                "Other accounts must be created by an authorized administrator."
            )
        }), 403

    # DEPARTMENT AND SPECIALIZATION

    try:
        department_id = int(data.get("department_id"))
        specialization_id = int(data.get("specialization_id"))
    except (ValueError, TypeError):
        return jsonify({
            "error": "Valid department and specialization are required."
        }), 400

    department = db.session.get(Department, department_id)

    if not department:
        return jsonify({
            "error": "Selected department does not exist."
        }), 404

    specialization = db.session.get(
        Specialization,
        specialization_id
    )

    if not specialization:
        return jsonify({
            "error": "Selected specialization does not exist."
        }), 404

    if specialization.department_id != department.id:
        return jsonify({
            "error": "Selected specialization does not belong to this department."
        }), 400

    # STUDENT DETAILS

    student_id = (data.get("student_id") or "").strip()

    year_value = data.get("year")
    year = str(year_value).strip() if year_value is not None else ""

    if not student_id or not year:
        return jsonify({
            "error": "Student ID and academic year are required."
        }), 400

    if len(student_id) > 50 or len(year) > 20:
        return jsonify({
            "error": "Student ID or academic year is too long."
        }), 400

    # CHECK DUPLICATE EMAIL

    if User.query.filter_by(email=email).first():
        return jsonify({
            "error": "Email already registered."
        }), 409

    # CHECK DUPLICATE STUDENT ID

    if User.query.filter_by(student_id=student_id).first():
        return jsonify({
            "error": "Student ID already registered."
        }), 409

    # CREATE STUDENT

    user = User(
        name=name,
        email=email,
        role="student",

        department=department.name,
        department_id=department.id,
        specialization_id=specialization.id,

        student_id=student_id,
        year=year,

        employee_id=None,
        designation=None,
        shift=None,

        account_status="approved"
    )

    user.set_password(password)

    try:
        db.session.add(user)
        db.session.commit()

    except IntegrityError:
        db.session.rollback()

        return jsonify({
            "error": "This email or student ID is already registered."
        }), 409

    return jsonify({
        "message": "Student account created successfully! You can now log in.",
        "user": user.to_dict()
    }), 201


# ==========================================
# LOGIN
# ==========================================

@bp.post("/login")
def login():

    data = request.get_json(silent=True) or {}

    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""

    if not isinstance(password, str) or not email or not password:
        return jsonify({
            "error": "Email and password are required."
        }), 400

    user = User.query.filter_by(email=email).first()

    if not user or not user.check_password(password):
        return jsonify({
            "error": "Invalid email or password."
        }), 401

    if user.account_status != "approved":
        return jsonify({
            "error": "Your account is not active. Please contact the administrator."
        }), 403

    token = create_access_token(
        identity=str(user.id),
        additional_claims={
            "role": user.role
        }
    )

    return jsonify({
        "access_token": token,
        "user": user.to_dict()
    }), 200


# ==========================================
# CURRENT LOGGED-IN USER - VIEW PROFILE
# ==========================================

@bp.get("/me")
@jwt_required()
def me():

    user_id = int(get_jwt_identity())
    user = db.session.get(User, user_id)

    if not user:
        return jsonify({
            "error": "User not found."
        }), 404

    return jsonify({
        "user": user.to_dict()
    }), 200


# ==========================================
# UPDATE OWN PROFILE
# ==========================================

@bp.put("/me")
@jwt_required()
def update_my_profile():

    user_id = int(get_jwt_identity())
    user = db.session.get(User, user_id)

    if not user:
        return jsonify({
            "error": "User not found."
        }), 404

    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({
            "error": "Invalid request data."
        }), 400

    allowed_fields = {"name", "email"}

    if not data:
        return jsonify({
            "error": "No profile information was provided."
        }), 400

    forbidden_fields = set(data.keys()) - allowed_fields

    if forbidden_fields:
        return jsonify({
            "error": (
                "You can update only your name and email. "
                "Other account details require administrator access."
            )
        }), 403

    new_name = user.name
    new_email = user.email

    if "name" in data:

        if not isinstance(data["name"], str):
            return jsonify({
                "error": "Name must be valid text."
            }), 400

        new_name = data["name"].strip()

        if not new_name:
            return jsonify({
                "error": "Name cannot be empty."
            }), 400

        if len(new_name) > 120:
            return jsonify({
                "error": "Name cannot exceed 120 characters."
            }), 400

    if "email" in data:

        if not isinstance(data["email"], str):
            return jsonify({
                "error": "Email must be valid text."
            }), 400

        new_email = data["email"].strip().lower()

        if not new_email or "@" not in new_email:
            return jsonify({
                "error": "Please enter a valid email address."
            }), 400

        if len(new_email) > 160:
            return jsonify({
                "error": "Email cannot exceed 160 characters."
            }), 400

        existing_email = User.query.filter(
            User.email == new_email,
            User.id != user.id
        ).first()

        if existing_email:
            return jsonify({
                "error": "This email address is already in use."
            }), 409

    user.name = new_name
    user.email = new_email

    try:
        db.session.commit()

    except IntegrityError:
        db.session.rollback()

        return jsonify({
            "error": "This email address is already in use."
        }), 409

    return jsonify({
        "message": "Your profile was updated successfully.",
        "user": user.to_dict()
    }), 200


# ==========================================
# CHANGE OWN PASSWORD
# ==========================================

@bp.put("/change-password")
@jwt_required()
def change_password():

    user_id = int(get_jwt_identity())
    user = db.session.get(User, user_id)

    if not user:
        return jsonify({
            "error": "User not found."
        }), 404

    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({
            "error": "Invalid request data."
        }), 400

    current_password = data.get("current_password")
    new_password = data.get("new_password")
    confirm_password = data.get("confirm_password")

    if not all(
        isinstance(value, str) and value
        for value in (
            current_password,
            new_password,
            confirm_password
        )
    ):
        return jsonify({
            "error": "All password fields are required."
        }), 400

    if len(new_password) < 8:
        return jsonify({
            "error": "New password must contain at least 8 characters."
        }), 400

    if new_password != confirm_password:
        return jsonify({
            "error": "New password and confirmation do not match."
        }), 400

    if not user.check_password(current_password):
        return jsonify({
            "error": "Your current password is incorrect."
        }), 401

    if user.check_password(new_password):
        return jsonify({
            "error": "Your new password must be different from your current password."
        }), 400

    user.set_password(new_password)

    try:
        db.session.commit()

    except Exception:
        db.session.rollback()

        return jsonify({
            "error": "Unable to update your password. Please try again."
        }), 500

    return jsonify({
        "message": "Your password was changed successfully."
    }), 200
