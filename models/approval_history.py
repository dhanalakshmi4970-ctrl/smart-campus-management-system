
from database import db


class ApprovalHistory(db.Model):
    __tablename__ = "approval_history"

    id = db.Column(db.Integer, primary_key=True)

    # Type of request: on_duty, gate_pass, hall_booking, etc.
    request_type = db.Column(
        db.String(50),
        nullable=False
    )

    request_id = db.Column(
        db.Integer,
        nullable=False
    )

    action = db.Column(
        db.String(20),
        nullable=False
    )

    action_by = db.Column(
        db.Integer,
        db.ForeignKey("users.id"),
        nullable=False
    )

    remarks = db.Column(db.Text, nullable=True)

    action_at = db.Column(
        db.DateTime,
        server_default=db.func.now()
    )

    actor = db.relationship(
        "User",
        foreign_keys=[action_by]
    )

    def to_dict(self):
        return {
            "id": self.id,
            "request_type": self.request_type,
            "request_id": self.request_id,
            "action": self.action,
            "action_by": self.action_by,
            "actor_name": (
                self.actor.name if self.actor else None
            ),
            "remarks": self.remarks,
            "action_at": (
                self.action_at.isoformat()
                if self.action_at else None
            )
        }

    def __repr__(self):
        return f"<ApprovalHistory {self.id}>"
