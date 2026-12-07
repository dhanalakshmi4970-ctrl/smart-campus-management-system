
from database import db


class ActivityLog(db.Model):
    __tablename__ = "activity_logs"

    id = db.Column(db.Integer, primary_key=True)

    # User who performed the action
    user_id = db.Column(
        db.Integer,
        db.ForeignKey("users.id"),
        nullable=True
    )

    # Activity details
    action = db.Column(
        db.String(100),
        nullable=False
    )

    module = db.Column(
        db.String(80),
        nullable=False
    )

    description = db.Column(
        db.Text,
        nullable=True
    )

    # Related record, if applicable
    record_id = db.Column(
        db.Integer,
        nullable=True
    )

    ip_address = db.Column(
        db.String(50),
        nullable=True
    )

    created_at = db.Column(
        db.DateTime,
        server_default=db.func.now()
    )

    # Relationship
    user = db.relationship(
        "User",
        foreign_keys=[user_id]
    )

    def to_dict(self):
        return {
            "id": self.id,
            "user_id": self.user_id,
            "user_name": self.user.name if self.user else None,
            "action": self.action,
            "module": self.module,
            "description": self.description,
            "record_id": self.record_id,
            "ip_address": self.ip_address,
            "created_at": (
                self.created_at.isoformat()
                if self.created_at else None
            )
        }

    def __repr__(self):
        return f"<ActivityLog {self.id}>"
