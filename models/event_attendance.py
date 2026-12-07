
from database import db


class EventAttendance(db.Model):
    __tablename__ = "event_attendance"

    id = db.Column(db.Integer, primary_key=True)

    event_id = db.Column(
        db.Integer,
        db.ForeignKey("events.id"),
        nullable=False
    )

    student_id = db.Column(
        db.Integer,
        db.ForeignKey("users.id"),
        nullable=False
    )

    attendance_status = db.Column(
        db.String(20),
        default="present",
        nullable=False
    )

    marked_by = db.Column(
        db.Integer,
        db.ForeignKey("users.id"),
        nullable=True
    )

    marked_at = db.Column(
        db.DateTime,
        server_default=db.func.now()
    )

    event = db.relationship(
        "CampusEvent",
        foreign_keys=[event_id]
    )

    student = db.relationship(
        "User",
        foreign_keys=[student_id]
    )

    marker = db.relationship(
        "User",
        foreign_keys=[marked_by]
    )

    __table_args__ = (
        db.UniqueConstraint(
            "event_id",
            "student_id",
            name="unique_event_attendance"
        ),
    )

    def to_dict(self):
        return {
            "id": self.id,
            "event_id": self.event_id,
            "event_title": (
                self.event.title if self.event else None
            ),
            "student_id": self.student_id,
            "student_name": (
                self.student.name if self.student else None
            ),
            "attendance_status": self.attendance_status,
            "marked_by": self.marked_by,
            "marked_by_name": (
                self.marker.name if self.marker else None
            ),
            "marked_at": (
                self.marked_at.isoformat()
                if self.marked_at else None
            )
        }

    def __repr__(self):
        return f"<EventAttendance {self.id}>"
