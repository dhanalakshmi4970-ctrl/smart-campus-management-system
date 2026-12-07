
from database import db


class ComplaintAssignment(db.Model):
    __tablename__ = "complaint_assignments"

    id = db.Column(db.Integer, primary_key=True)

    complaint_id = db.Column(
        db.Integer,
        db.ForeignKey("complaints.id"),
        nullable=False,
        unique=True
    )

    assigned_to = db.Column(
        db.Integer,
        db.ForeignKey("users.id"),
        nullable=False
    )

    assigned_by = db.Column(
        db.Integer,
        db.ForeignKey("users.id"),
        nullable=False
    )

    assignment_note = db.Column(db.Text, nullable=True)

    assigned_at = db.Column(
        db.DateTime,
        server_default=db.func.now()
    )

    status = db.Column(
        db.String(20),
        default="assigned",
        nullable=False
    )

    complaint = db.relationship(
        "Complaint",
        foreign_keys=[complaint_id]
    )

    maintenance_staff = db.relationship(
        "User",
        foreign_keys=[assigned_to]
    )

    assigner = db.relationship(
        "User",
        foreign_keys=[assigned_by]
    )

    def to_dict(self):
        return {
            "id": self.id,
            "complaint_id": self.complaint_id,
            "complaint_title": (
                self.complaint.title if self.complaint else None
            ),
            "assigned_to": self.assigned_to,
            "maintenance_staff_name": (
                self.maintenance_staff.name
                if self.maintenance_staff else None
            ),
            "assigned_by": self.assigned_by,
            "assigned_by_name": (
                self.assigner.name if self.assigner else None
            ),
            "assignment_note": self.assignment_note,
            "assigned_at": (
                self.assigned_at.isoformat()
                if self.assigned_at else None
            ),
            "status": self.status
        }

    def __repr__(self):
        return f"<ComplaintAssignment {self.id}>"
