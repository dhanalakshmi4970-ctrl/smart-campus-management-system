from models.gate_pass import GatePass

def analyze_gate_pass_pattern(student_id):
    rows = GatePass.query.filter_by(student_id=student_id).all()
    rejected = sum(1 for row in rows if row.status == "rejected")
    pending = sum(1 for row in rows if row.status == "pending")
    # This is a review flag only, never an automatic denial.
    flag = "review" if len(rows) >= 5 or rejected >= 3 else "normal"
    return {"student_id": student_id, "total_requests": len(rows),
            "rejected_requests": rejected, "pending_requests": pending,
            "flag": flag, "note": "Pattern flag is advisory; a human must review requests."}
