
from database import db


class GatePass(db.Model):
    __tablename__ = "gate_passes"

    id = db.Column(db.Integer, primary_key=True)

    # Student Information
    student_id = db.Column(
        db.Integer,
        db.ForeignKey("users.id"),
        nullable=False
    )

    # Gate Pass Details
    reason = db.Column(db.Text, nullable=False)
    departure_date = db.Column(db.Date, nullable=False)
    departure_time = db.Column(db.String(10), nullable=False)
    expected_return_time = db.Column(db.String(10))

    # Approval Information
    status = db.Column(db.String(20), default="pending")
    reviewed_by = db.Column(db.Integer, db.ForeignKey("users.id"))
    review_note = db.Column(db.Text)

    # Exit and Return Tracking
    exit_time = db.Column(db.DateTime)
    return_time = db.Column(db.DateTime)

    # GPS Coordinates at Exit
    exit_latitude = db.Column(db.Float)
    exit_longitude = db.Column(db.Float)

    # GPS Coordinates at Return
    return_latitude = db.Column(db.Float)
    return_longitude = db.Column(db.Float)

    # Record Creation Time
    created_at = db.Column(db.DateTime, server_default=db.func.now())

    # Student Relationship
    student = db.relationship(
        "User",
        foreign_keys=[student_id]
    )

    def to_dict(self):
        return {
            "id": self.id,
            "student_id": self.student_id,
            "student_name": self.student.name if self.student else None,

            "reason": self.reason,
            "departure_date": (
                self.departure_date.isoformat()
                if self.departure_date else None
            ),
            "departure_time": self.departure_time,
            "expected_return_time": self.expected_return_time,

            "status": self.status,
            "reviewed_by": self.reviewed_by,
            "review_note": self.review_note,

            "exit_time": (
                self.exit_time.isoformat()
                if self.exit_time else None
            ),
            "return_time": (
                self.return_time.isoformat()
                if self.return_time else None
            ),

            "exit_latitude": self.exit_latitude,
            "exit_longitude": self.exit_longitude,

            "return_latitude": self.return_latitude,
            "return_longitude": self.return_longitude,

            "created_at": (
                self.created_at.isoformat()
                if self.created_at else None
            )
        }
