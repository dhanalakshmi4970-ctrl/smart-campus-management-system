
from app import app
from database import db
from models.department import Department
from models.specialization import Specialization


ACADEMIC_STRUCTURE = {
    "CS": {
        "name": "Computer Science",
        "description": "Department of Computer Science",
        "specializations": [
            ("CS-AI", "Artificial Intelligence"),
            ("CS-AIDS", "Artificial Intelligence and Data Science"),
            ("CS-CC", "Cloud Computing")
        ]
    },

    "BBA": {
        "name": "Bachelor of Business Administration",
        "description": "Department of Business Administration",
        "specializations": [
            ("BBA-DM", "Digital Marketing"),
            ("BBA-AM", "Airline Management"),
            ("BBA-FD", "Fashion Designing")
        ]
    },

    "BCOM": {
        "name": "Bachelor of Commerce",
        "description": "Department of Commerce",
        "specializations": [
            ("BCOM-FTAI", "FinTech and AI")
        ]
    }
}


with app.app_context():

    try:
        for department_code, details in ACADEMIC_STRUCTURE.items():

            department = Department.query.filter_by(
                code=department_code
            ).first()

            if not department:
                department = Department(
                    name=details["name"],
                    code=department_code,
                    description=details["description"]
                )

                db.session.add(department)
                db.session.flush()

                print("Created department:", department.name)

            else:
                department.name = details["name"]
                department.description = details["description"]

                print("Department already exists:", department.name)

            for specialization_code, specialization_name in details[
                "specializations"
            ]:

                specialization = Specialization.query.filter_by(
                    code=specialization_code
                ).first()

                if not specialization:
                    specialization = Specialization(
                        name=specialization_name,
                        code=specialization_code,
                        department_id=department.id
                    )

                    db.session.add(specialization)

                    print("  Added:", specialization_name)

                else:
                    specialization.name = specialization_name
                    specialization.department_id = department.id

                    print("  Already exists:", specialization_name)

        db.session.commit()

        print("\n================================")
        print("ACADEMIC STRUCTURE CREATED!")
        print("================================")

        departments = Department.query.order_by(
            Department.name
        ).all()

        for department in departments:
            print("\n", department.name)

            for specialization in department.specializations:
                print("  -", specialization.name)

        print("\nTotal departments:", len(departments))

        total_specializations = Specialization.query.count()

        print("Total specializations:", total_specializations)

    except Exception as error:
        db.session.rollback()
        print("ERROR:", error)
        raise
