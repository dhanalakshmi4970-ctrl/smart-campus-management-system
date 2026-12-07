# Lightweight baseline classifier. Replace/enhance with a trained NLP model later.
KEYWORDS = {
    "Infrastructure": ["building", "classroom", "bench", "door", "roof", "furniture"],
    "Electrical": ["electric", "power", "light", "fan", "socket", "wire"],
    "Cleanliness": ["clean", "garbage", "dust", "toilet", "water leak"],
    "IT": ["wifi", "internet", "computer", "projector", "network"],
    "Transport": ["bus", "transport", "vehicle", "parking"]
}
URGENT = ["fire", "shock", "injury", "unsafe", "emergency", "smoke"]

def classify_complaint(text):
    value = text.lower()
    scores = {cat: sum(1 for word in words if word in value) for cat, words in KEYWORDS.items()}
    category = max(scores, key=scores.get) if max(scores.values(), default=0) else "Other"
    priority = "high" if any(word in value for word in URGENT) else ("medium" if category != "Other" else "low")
    return {"category": category, "priority": priority, "method": "keyword_baseline",
            "note": "Baseline classification; verify urgent complaints manually."}
