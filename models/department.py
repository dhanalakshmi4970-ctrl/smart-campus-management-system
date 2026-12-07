
from database import db


class Department(db.Model):
    __tablename__ = "departments"

    id = db.Column(db.Integer, primary_key=True)

    name = db.Column(
        db.String(120),
        unique=True,
        nullable=False
    )

    code = db.Column(
        db.String(20),
        unique=True,
        nullable=False
    )

    description = db.Column(db.Text, nullable=True)

    # Department Head
    hod_id = db.Column(
        db.Integer,
        db.ForeignKey("users.id"),
        nullable=True
    )

    created_at = db.Column(
        db.DateTime,
        server_default=db.func.now()
    )

    # Users belonging to this department
    users = db.relationship(
        "User",
        back_populates="department_info",
        foreign_keys="User.department_id"
    )

    # HOD assigned to this department
    hod = db.relationship(
        "User",
        foreign_keys=[hod_id]
    )

    # Specializations belonging to this department
    specializations = db.relationship(
        "Specialization",
        back_populates="department",
        cascade="all, delete-orphan"
    )

    def to_dict(self):
        return {
            "id": self.id,
            "name": self.name,
            "code": self.code,
            "description": self.description,
            "hod_id": self.hod_id,
            "hod_name": self.hod.name if self.hod else None,
            "specializations": [
                specialization.to_dict()
                for specialization in self.specializations
            ],
            "created_at": (
                self.created_at.isoformat()
                if self.created_at else None
            )
        }

    def __repr__(self):
        return f"<Department {self.name}>"
