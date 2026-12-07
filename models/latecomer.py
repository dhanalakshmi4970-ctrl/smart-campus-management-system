from database import db

class Latecomer(db.Model):
    __tablename__ = "latecomers"
    id = db.Column(db.Integer, primary_key=True)
    student_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)
    date = db.Column(db.Date, nullable=False)
    arrival_time = db.Column(db.String(10), nullable=False)
    reason = db.Column(db.Text)
    minutes_late = db.Column(db.Integer, nullable=False, default=0)
    recorded_by = db.Column(db.Integer, db.ForeignKey("users.id"))
    created_at = db.Column(db.DateTime, server_default=db.func.now())

    student = db.relationship("User", foreign_keys=[student_id])
    def to_dict(self):
        return {"id": self.id, "student_id": self.student_id,
                "student_name": self.student.name if self.student else None,
                "date": self.date.isoformat(), "arrival_time": self.arrival_time,
                "reason": self.reason, "minutes_late": self.minutes_late}
