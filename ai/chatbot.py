
import re


FAQ = {
    "gate_pass": {
        "keywords": [
            "gate pass",
            "leave campus",
            "go outside",
            "outside permission",
            "exit permission"
        ],
        "answer": (
            "To leave the campus, submit a Gate Pass request. "
            "Provide your reason, departure date and time, and expected "
            "return time. Wait for approval before leaving. "
            "Security personnel can verify your approved pass."
        )
    },

    "complaint": {
        "keywords": [
            "complaint",
            "problem",
            "issue",
            "report a problem",
            "maintenance"
        ],
        "answer": (
            "You can submit a complaint through Complaint Management. "
            "Enter a title and description of the problem. "
            "The complaint can be assigned to maintenance staff, "
            "and you can track its status."
        )
    },

    "hall_booking": {
        "keywords": [
            "hall",
            "book a hall",
            "hall booking",
            "auditorium",
            "seminar hall"
        ],
        "answer": (
            "Open Hall Booking to check hall availability and submit "
            "a booking request. Your request remains pending until "
            "an authorized administrator approves it."
        )
    },

    "event": {
        "keywords": [
            "event",
            "college function",
            "fest",
            "workshop",
            "seminar",
            "register for event"
        ],
        "answer": (
            "Open College Event Management to view upcoming events "
            "and register for events that have available seats."
        )
    },

    "classroom": {
        "keywords": [
            "classroom",
            "class room",
            "class availability",
            "available classroom",
            "room availability"
        ],
        "answer": (
            "Open Classroom Management to view classroom information "
            "and availability. Contact your department if you need "
            "additional classroom assistance."
        )
    },

    "latecomer": {
        "keywords": [
            "latecomer",
            "late arrival",
            "late entry",
            "late to college",
            "attendance delay"
        ],
        "answer": (
            "Latecomer Management records late arrivals and helps "
            "authorized staff monitor late-entry information."
        )
    },

    "login": {
        "keywords": [
            "login",
            "log in",
            "password",
            "forgot password",
            "account"
        ],
        "answer": (
            "Use your registered campus account to log in. "
            "If you cannot access your account, contact the campus "
            "administrator for assistance."
        )
    },

    "contact": {
        "keywords": [
            "contact",
            "help",
            "support",
            "administrator",
            "who should i contact"
        ],
        "answer": (
            "For assistance that is not covered by the chatbot, "
            "please contact your campus administrator or the "
            "relevant department."
        )
    }
}


def answer_question(question):

    if not isinstance(question, str) or not question.strip():
        return {
            "answer": "Please enter a question.",
            "source": "validation"
        }

    q = re.sub(r"[^a-z0-9\s]", " ", question.lower())
    q = " ".join(q.split())

    # Check every FAQ category
    for category, details in FAQ.items():

        for keyword in details["keywords"]:

            if keyword in q:
                return {
                    "answer": details["answer"],
                    "source": "campus_faq",
                    "category": category
                }

    # No matching question found
    return {
        "answer": (
            "Sorry, I couldn't find a confirmed answer to your question. "
            "Please contact the campus administration for assistance."
        ),
        "source": "fallback",
        "category": "unknown"
    }
