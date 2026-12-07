
from werkzeug.security import generate_password_hash, check_password_hash

from database import db


class User(db.Model):
    __tablename__ = "users"

    id = db.Column(db.Integer, primary_key=True)

    name = db.Column(
        db.String(120),
        nullable=False
    )

    email = db.Column(
        db.String(160),
        unique=True,
        nullable=False,
        index=True
    )

    password_hash = db.Column(
        db.String(255),
        nullable=False
    )

    # Eight user roles
    role = db.Column(
        db.String(30),
        nullable=False,
        default="student"
    )

    # Temporary legacy department field
    department = db.Column(
        db.String(120),
        nullable=True
    )

    # Department relationship
    department_id = db.Column(
        db.Integer,
        db.ForeignKey("departments.id"),
        nullable=True
    )

    department_info = db.relationship(
        "Department",
        back_populates="users",
        foreign_keys=[department_id]
    )

    # Specialization relationship
    specialization_id = db.Column(
        db.Integer,
        db.ForeignKey("specializations.id"),
        nullable=True
    )

    specialization_info = db.relationship(
        "Specialization",
        back_populates="users",
        foreign_keys=[specialization_id]
    )

    # Student details
    student_id = db.Column(
        db.String(50),
        unique=True,
        nullable=True
    )

    year = db.Column(
        db.String(20),
        nullable=True
    )

    # Employee details
    employee_id = db.Column(
        db.String(50),
        nullable=True
    )

    designation = db.Column(
        db.String(100),
        nullable=True
    )

    shift = db.Column(
        db.String(50),
        nullable=True
    )

    # Account status
    account_status = db.Column(
        db.String(20),
        nullable=False,
        default="approved"
    )

    created_at = db.Column(
        db.DateTime,
        server_default=db.func.now()
    )

    def set_password(self, password):
        if not password:
            raise ValueError("Password cannot be empty.")

        self.password_hash = generate_password_hash(password)

    def check_password(self, password):
        if not password or not self.password_hash:
            return False

        return check_password_hash(
            self.password_hash,
            password
        )

    def to_dict(self):
        return {
            "id": self.id,
            "name": self.name,
            "email": self.email,
            "role": self.role,

            # Legacy department field
            "department": self.department,

            # Department details
            "department_id": self.department_id,
            "department_name": (
                self.department_info.name
                if self.department_info else None
            ),

            # Specialization details
            "specialization_id": self.specialization_id,
            "specialization_name": (
                self.specialization_info.name
                if self.specialization_info else None
            ),

            # Student details
            "student_id": self.student_id,
            "year": self.year,

            # Employee details
            "employee_id": self.employee_id,
            "designation": self.designation,
            "shift": self.shift,

            "account_status": self.account_status,

            "created_at": (
                self.created_at.isoformat()
                if self.created_at else None
            )
        }

    def __repr__(self):
        return f"<User {self.email} - {self.role}>"
