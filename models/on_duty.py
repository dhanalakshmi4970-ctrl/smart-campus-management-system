
from database import db


class OnDutyRequest(db.Model):
    __tablename__ = "on_duty_requests"

    id = db.Column(db.Integer, primary_key=True)

    # Applicant information
    requested_by = db.Column(
        db.Integer,
        db.ForeignKey("users.id"),
        nullable=False
    )

    department_id = db.Column(
        db.Integer,
        db.ForeignKey("departments.id"),
        nullable=True
    )

    # On-Duty details
    purpose = db.Column(db.Text, nullable=False)
    location = db.Column(db.String(180), nullable=True)

    od_date = db.Column(db.Date, nullable=False)
    start_time = db.Column(db.String(10), nullable=False)
    end_time = db.Column(db.String(10), nullable=False)

    # Approval information
    status = db.Column(
        db.String(20),
        default="pending",
        nullable=False
    )

    reviewed_by = db.Column(
        db.Integer,
        db.ForeignKey("users.id"),
        nullable=True
    )

    review_note = db.Column(db.Text, nullable=True)

    created_at = db.Column(
        db.DateTime,
        server_default=db.func.now()
    )

    # Relationships
    requester = db.relationship(
        "User",
        foreign_keys=[requested_by]
    )

    department = db.relationship(
        "Department",
        foreign_keys=[department_id]
    )

    reviewer = db.relationship(
        "User",
        foreign_keys=[reviewed_by]
    )

    def to_dict(self):
        return {
            "id": self.id,
            "requested_by": self.requested_by,
            "requester_name": (
                self.requester.name if self.requester else None
            ),
            "department_id": self.department_id,
            "department_name": (
                self.department.name if self.department else None
            ),
            "purpose": self.purpose,
            "location": self.location,
            "od_date": (
                self.od_date.isoformat()
                if self.od_date else None
            ),
            "start_time": self.start_time,
            "end_time": self.end_time,
            "status": self.status,
            "reviewed_by": self.reviewed_by,
            "reviewer_name": (
                self.reviewer.name if self.reviewer else None
            ),
            "review_note": self.review_note,
            "created_at": (
                self.created_at.isoformat()
                if self.created_at else None
            )
        }

    def __repr__(self):
        return f"<OnDutyRequest {self.id}>"
