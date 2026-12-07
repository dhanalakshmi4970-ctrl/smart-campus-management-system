
from models.latecomer import Latecomer
from collections import Counter


def predict_latecomer_risk(student_id):

    records = Latecomer.query.filter_by(
        student_id=student_id
    ).all()

    count = len(records)

    if count == 0:
        return {
            "student_id": student_id,
            "late_records": 0,
            "risk": "low",
            "recommendation": "No late arrival history."
        }

    # Analyse reasons for late arrival
    reasons = [
        (record.reason or "Unknown").lower()
        for record in records
    ]

    common_reason = Counter(reasons).most_common(1)[0][0]

    # Analyse average delay
    delays = [
        record.minutes_late or 0
        for record in records
    ]

    average_delay = round(sum(delays) / count, 2)

    # Calculate risk score
    score = 0

    if count >= 5:
        score += 50
    elif count >= 2:
        score += 25

    if average_delay >= 30:
        score += 30
    elif average_delay >= 15:
        score += 15

    if score >= 50:
        risk = "high"
        recommendation = "Schedule a counselling session."

    elif score >= 25:
        risk = "medium"
        recommendation = "Monitor attendance regularly."

    else:
        risk = "low"
        recommendation = "Maintain punctuality."

    return {
        "student_id": student_id,
        "late_records": count,
        "average_delay": average_delay,
        "common_reason": common_reason,
        "risk_score": score,
        "risk": risk,
        "recommendation": recommendation
    }
