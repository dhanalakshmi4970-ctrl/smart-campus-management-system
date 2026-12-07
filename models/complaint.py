
from database import db


class Complaint(db.Model):
    __tablename__ = "complaints"

    id = db.Column(db.Integer, primary_key=True)

    submitted_by = db.Column(
        db.Integer,
        db.ForeignKey("users.id"),
        nullable=False
    )

    title = db.Column(db.String(180), nullable=False)
    description = db.Column(db.Text, nullable=False)

    category = db.Column(db.String(80), default="Other")
    priority = db.Column(db.String(20), default="medium")
    status = db.Column(db.String(20), default="open")

    assigned_to = db.Column(
        db.Integer,
        db.ForeignKey("users.id")
    )

    resolution_note = db.Column(db.Text)

    created_at = db.Column(
        db.DateTime,
        server_default=db.func.now()
    )

    # Relationships
    submitter = db.relationship(
        "User",
        foreign_keys=[submitted_by]
    )

    assigned_user = db.relationship(
        "User",
        foreign_keys=[assigned_to]
    )

    def to_dict(self):
        return {
            "id": self.id,
            "submitted_by": self.submitted_by,
            "submitter_name": (
                self.submitter.name if self.submitter else None
            ),
            "title": self.title,
            "description": self.description,
            "category": self.category,
            "priority": self.priority,
            "status": self.status,
            "assigned_to": self.assigned_to,
            "assigned_to_name": (
                self.assigned_user.name if self.assigned_user else None
            ),
            "resolution_note": self.resolution_note,
            "created_at": (
                self.created_at.isoformat()
                if self.created_at else None
            )
        }
