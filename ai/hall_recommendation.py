
# AI Smart Hall Recommendation

DEFAULT_HALLS = [
    {
        "name": "Seminar Hall",
        "capacity": 100,
        "facilities": ["projector", "wifi", "microphone"],
        "status": "available"
    },
    {
        "name": "Auditorium",
        "capacity": 500,
        "facilities": ["projector", "wifi", "sound system"],
        "status": "available"
    },
    {
        "name": "Conference Hall",
        "capacity": 50,
        "facilities": ["projector", "wifi"],
        "status": "available"
    }
]


def recommend_halls(expected_people, halls=None, required_facility=None):

    if int(expected_people) < 1:
        return []

    options = halls if halls is not None else DEFAULT_HALLS

    suitable = []

    for hall in options:

        capacity = int(hall["capacity"])

        if capacity < int(expected_people):
            continue

        if hall.get("status", "available").lower() != "available":
            continue

        facilities = [
            f.lower() for f in hall.get("facilities", [])
        ]

        if required_facility:
            if required_facility.lower() not in facilities:
                continue

        extra_seats = capacity - int(expected_people)

        score = max(50, 100 - extra_seats)

        suitable.append({
            "hall": hall,
            "score": score,
            "reason": (
                "Best capacity match"
                if extra_seats == 0
                else "Available hall with sufficient capacity"
            )
        })

    suitable.sort(
        key=lambda x: (-x["score"], x["hall"]["capacity"])
    )

    return suitable[:10]
