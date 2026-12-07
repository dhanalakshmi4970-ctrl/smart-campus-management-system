
from database import db


class Classroom(db.Model):
    __tablename__ = "classrooms"

    id = db.Column(
        db.Integer,
        primary_key=True
    )

    room_number = db.Column(
        db.String(40),
        unique=True,
        nullable=False
    )

    building = db.Column(
        db.String(100)
    )

    capacity = db.Column(
        db.Integer,
        nullable=False
    )

    facilities = db.Column(
        db.Text
    )

    status = db.Column(
        db.String(20),
        default="available",
        nullable=False
    )  # available / maintenance

    created_at = db.Column(
        db.DateTime,
        server_default=db.func.now()
    )

    def to_dict(self):
        return {
            "id": self.id,
            "room_number": self.room_number,
            "building": self.building,
            "capacity": self.capacity,
            "facilities": self.facilities,
            "status": self.status,
            "created_at": (
                self.created_at.isoformat()
                if self.created_at else None
            )
        }
