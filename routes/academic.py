
from flask import Blueprint, jsonify

from models.department import Department
from models.specialization import Specialization


bp = Blueprint(
    "academic",
    __name__,
    url_prefix="/api/academic"
)


@bp.get("/departments")
def get_academic_departments():

    departments = Department.query.order_by(
        Department.name.asc()
    ).all()

    return jsonify({
        "departments": [
            {
                "id": department.id,
                "name": department.name,
                "code": department.code
            }
            for department in departments
        ]
    }), 200


@bp.get("/departments/<int:department_id>/specializations")
def get_specializations(department_id):

    department = Department.query.get(department_id)

    if not department:
        return jsonify({
            "error": "Department not found."
        }), 404

    specializations = Specialization.query.filter_by(
        department_id=department_id
    ).order_by(Specialization.name.asc()).all()

    return jsonify({
        "department": department.name,
        "specializations": [
            specialization.to_dict()
            for specialization in specializations
        ]
    }), 200
