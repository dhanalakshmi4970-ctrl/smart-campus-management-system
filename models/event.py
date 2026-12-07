
from database import db


class CampusEvent(db.Model):
    __tablename__ = "events"

    id = db.Column(db.Integer, primary_key=True)

    title = db.Column(db.String(180), nullable=False)
    description = db.Column(db.Text)
    category = db.Column(db.String(80))

    event_date = db.Column(db.Date, nullable=False)
    start_time = db.Column(db.String(10))
    venue = db.Column(db.String(120))

    capacity = db.Column(db.Integer, default=100)

    created_by = db.Column(
        db.Integer,
        db.ForeignKey("users.id"),
        nullable=False
    )

    created_at = db.Column(
        db.DateTime,
        server_default=db.func.now()
    )

    def to_dict(self):
        return {
            "id": self.id,
            "title": self.title,
            "description": self.description,
            "category": self.category,

            "event_date": (
                self.event_date.isoformat()
                if self.event_date else None
            ),

            "start_time": self.start_time,
            "venue": self.venue,
            "capacity": self.capacity,
            "created_by": self.created_by,

            "created_at": (
                self.created_at.isoformat()
                if self.created_at else None
            )
        }


class EventRegistration(db.Model):
    __tablename__ = "event_registrations"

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

    registered_at = db.Column(
        db.DateTime,
        server_default=db.func.now()
    )

    __table_args__ = (
        db.UniqueConstraint(
            "event_id",
            "student_id",
            name="unique_event_student_registration"
        ),
    )

    def to_dict(self):
        return {
            "id": self.id,
            "event_id": self.event_id,
            "student_id": self.student_id,
            "registered_at": (
                self.registered_at.isoformat()
                if self.registered_at else None
            )
        }
