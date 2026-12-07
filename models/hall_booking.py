from database import db

class HallBooking(db.Model):
    __tablename__ = "hall_bookings"
    id = db.Column(db.Integer, primary_key=True)
    hall_name = db.Column(db.String(120), nullable=False)
    requested_by = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)
    event_title = db.Column(db.String(180), nullable=False)
    booking_date = db.Column(db.Date, nullable=False)
    start_time = db.Column(db.String(10), nullable=False)
    end_time = db.Column(db.String(10), nullable=False)
    expected_people = db.Column(db.Integer, nullable=False)
    purpose = db.Column(db.Text)
    status = db.Column(db.String(20), default="pending")
    reviewed_by = db.Column(db.Integer, db.ForeignKey("users.id"))
    created_at = db.Column(db.DateTime, server_default=db.func.now())
    requester = db.relationship("User", foreign_keys=[requested_by])

    def to_dict(self):
        return {"id": self.id, "hall_name": self.hall_name,
                "requested_by": self.requested_by,
                "requester_name": self.requester.name if self.requester else None,
                "event_title": self.event_title, "booking_date": self.booking_date.isoformat(),
                "start_time": self.start_time, "end_time": self.end_time,
                "expected_people": self.expected_people, "purpose": self.purpose,
                "status": self.status}
