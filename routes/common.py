
from functools import wraps

from flask import jsonify
from flask_jwt_extended import (
    verify_jwt_in_request,
    get_jwt,
    get_jwt_identity
)


# ==========================================
# SMART CAMPUS - EIGHT USER ROLES
# ==========================================

SUPER_ADMIN = "super_admin"
CAMPUS_ADMIN = "campus_admin"
HOD = "hod"
STAFF = "staff"
STUDENT = "student"
SECURITY = "security"
MAINTENANCE = "maintenance"
EVENT_COORDINATOR = "event_coordinator"


ALL_ROLES = {
    SUPER_ADMIN,
    CAMPUS_ADMIN,
    HOD,
    STAFF,
    STUDENT,
    SECURITY,
    MAINTENANCE,
    EVENT_COORDINATOR
}


# ==========================================
# ROLE PERMISSION DECORATOR
# ==========================================

def roles_required(*roles):

    def decorator(fn):

        @wraps(fn)
        def wrapper(*args, **kwargs):

            verify_jwt_in_request()

            claims = get_jwt()
            user_role = claims.get("role")

            if user_role not in roles:
                return jsonify({
                    "error": "You do not have permission for this action."
                }), 403

            return fn(*args, **kwargs)

        return wrapper

    return decorator


# ==========================================
# CURRENT LOGGED-IN USER ID
# ==========================================

def current_user_id():

    return int(get_jwt_identity())


# ==========================================
# ROLE CHECK HELPER
# ==========================================

def has_role(*roles):

    verify_jwt_in_request()

    claims = get_jwt()

    return claims.get("role") in roles
