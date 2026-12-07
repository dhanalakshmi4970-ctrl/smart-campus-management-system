
from models.classroom import Classroom


def recommend_classrooms(required_capacity, required_facility=None):

    if required_capacity < 1:
        return []

    rooms = Classroom.query.filter(
        Classroom.status == "available",
        Classroom.capacity >= required_capacity
    ).all()

    recommendations = []

    for room in rooms:

        facilities = (room.facilities or "").lower()

        if required_facility:
            if required_facility.lower() not in facilities:
                continue

        # Calculate classroom suitability
        extra_capacity = room.capacity - required_capacity

        if extra_capacity == 0:
            score = 100
        else:
            score = max(50, 100 - extra_capacity)

        recommendations.append({
            "classroom": room.to_dict(),
            "score": score,
            "reason": (
                "Best capacity match"
                if extra_capacity == 0
                else "Available classroom with sufficient capacity"
            )
        })

    # Highest score first
    recommendations.sort(
        key=lambda x: (-x["score"], x["classroom"]["capacity"])
    )

    return recommendations[:10]
