def recommend_events(events, interests):
    terms = [x.strip().lower() for x in interests if x.strip()]
    ranked = []
    for event in events:
        text = f"{event.get('title','')} {event.get('description','')} {event.get('category','')}".lower()
        score = sum(1 for term in terms if term in text)
        ranked.append((score, event))
    ranked.sort(key=lambda item: item[0], reverse=True)
    return [event for score, event in ranked if score > 0]
