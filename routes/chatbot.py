
from datetime import date, datetime

from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt

from database import db

from models.complaint import Complaint
from models.gate_pass import GatePass
from models.event import CampusEvent, EventRegistration
from models.hall_booking import HallBooking
from models.conversation import Conversation
from models.chat_message import ChatMessage

from routes.common import current_user_id
from ai.chatbot import answer_question


bp = Blueprint("chatbot", __name__, url_prefix="/api/chatbot")


# --------------------------------------------------
# ROLE PERMISSIONS
# --------------------------------------------------

COMPLAINT_MANAGER_ROLES = (
    "admin",
    "super_admin",
    "campus_admin",
    "hod"
)

COMPLAINT_STAFF_ROLES = (
    "staff",
    "maintenance",
    "maintenance_staff"
)

GATE_PASS_VIEW_ROLES = (
    "admin",
    "hod",
    "staff",
    "security"
)

HALL_BOOKING_MANAGER_ROLES = (
    "admin",
    "hod",
    "staff"
)


# --------------------------------------------------
# HELPER: CHECK CONVERSATION OWNERSHIP
# --------------------------------------------------

def get_user_conversation(conversation_id):
    return Conversation.query.filter_by(
        id=conversation_id,
        user_id=current_user_id()
    ).first()


# --------------------------------------------------
# 1. CREATE NEW CONVERSATION
# --------------------------------------------------

@bp.post("/conversations")
@jwt_required()
def create_conversation():

    conversation = Conversation(
        user_id=current_user_id(),
        title="New Chat"
    )

    db.session.add(conversation)
    db.session.commit()

    return jsonify({
        "message": "New conversation created",
        "conversation": conversation.to_dict()
    }), 201


# --------------------------------------------------
# 2. GET ALL USER CONVERSATIONS
# --------------------------------------------------

@bp.get("/conversations")
@jwt_required()
def get_conversations():

    conversations = Conversation.query.filter_by(
        user_id=current_user_id()
    ).order_by(
        Conversation.updated_at.desc()
    ).all()

    return jsonify({
        "total": len(conversations),
        "conversations": [
            conversation.to_dict()
            for conversation in conversations
        ]
    }), 200


# --------------------------------------------------
# 3. LOAD ONE CONVERSATION
# --------------------------------------------------

@bp.get("/conversations/<int:conversation_id>")
@jwt_required()
def get_conversation(conversation_id):

    conversation = get_user_conversation(conversation_id)

    if not conversation:
        return jsonify({
            "error": "Conversation not found"
        }), 404

    messages = ChatMessage.query.filter_by(
        conversation_id=conversation.id
    ).order_by(
        ChatMessage.created_at.asc()
    ).all()

    return jsonify({
        "conversation": conversation.to_dict(),
        "messages": [
            message.to_dict()
            for message in messages
        ]
    }), 200


# --------------------------------------------------
# 4. RENAME CONVERSATION
# --------------------------------------------------

@bp.patch("/conversations/<int:conversation_id>")
@jwt_required()
def rename_conversation(conversation_id):

    conversation = get_user_conversation(conversation_id)

    if not conversation:
        return jsonify({
            "error": "Conversation not found"
        }), 404

    data = request.get_json(silent=True) or {}
    new_title = data.get("title")

    if not isinstance(new_title, str) or not new_title.strip():
        return jsonify({
            "error": "Please provide a valid conversation title"
        }), 400

    new_title = new_title.strip()

    if len(new_title) > 200:
        return jsonify({
            "error": "Conversation title cannot exceed 200 characters"
        }), 400

    conversation.title = new_title
    conversation.updated_at = datetime.utcnow()

    db.session.commit()

    return jsonify({
        "message": "Conversation renamed successfully",
        "conversation": conversation.to_dict()
    }), 200


# --------------------------------------------------
# 5. DELETE ONE CONVERSATION
# --------------------------------------------------

@bp.delete("/conversations/<int:conversation_id>")
@jwt_required()
def delete_conversation(conversation_id):

    conversation = get_user_conversation(conversation_id)

    if not conversation:
        return jsonify({
            "error": "Conversation not found"
        }), 404

    db.session.delete(conversation)
    db.session.commit()

    return jsonify({
        "message": "Conversation deleted successfully"
    }), 200


# --------------------------------------------------
# 6. SAVE CHAT MESSAGE
# --------------------------------------------------

def save_chat_message(conversation, role, content, source=None):

    message = ChatMessage(
        conversation_id=conversation.id,
        role=role,
        content=content,
        source=source
    )

    db.session.add(message)
    conversation.updated_at = datetime.utcnow()

    db.session.commit()

    return message


# --------------------------------------------------
# 7. CHATBOT ASK API WITH HISTORY
# --------------------------------------------------

@bp.post("/ask")
@jwt_required()
def ask_chatbot():

    data = request.get_json(silent=True) or {}

    question = data.get("question")
    conversation_id = data.get("conversation_id")

    if not isinstance(question, str) or not question.strip():
        return jsonify({
            "error": "Please provide a valid question"
        }), 400

    question = question.strip()
    user_id = current_user_id()
    role = get_jwt().get("role")

    # --------------------------------------------------
    # CREATE OR LOAD CONVERSATION
    # --------------------------------------------------

    if conversation_id is None:

        conversation = Conversation(
            user_id=user_id,
            title=question[:60]
        )

        db.session.add(conversation)
        db.session.commit()

    else:

        if isinstance(conversation_id, bool) or not isinstance(
            conversation_id, int
        ):
            return jsonify({
                "error": "Invalid conversation ID"
            }), 400

        conversation = get_user_conversation(conversation_id)

        if not conversation:
            return jsonify({
                "error": "Conversation not found"
            }), 404

        if conversation.title == "New Chat":

            previous_messages = ChatMessage.query.filter_by(
                conversation_id=conversation.id,
                role="user"
            ).count()

            if previous_messages == 0:
                conversation.title = question[:60]
                db.session.commit()

    # --------------------------------------------------
    # SAVE USER QUESTION
    # --------------------------------------------------

    save_chat_message(
        conversation,
        "user",
        question
    )

    q = question.lower()

    answer = ""
    source = "ai"
    category = "unknown"
    extra_data = {}

    # --------------------------------------------------
    # 1. COMPLAINT STATUS
    # --------------------------------------------------

    if any(keyword in q for keyword in [
        "my complaint",
        "complaint status",
        "track complaint",
        "my complaints"
    ]):

        if role == "student":

            complaints = Complaint.query.filter_by(
                submitted_by=user_id
            ).order_by(
                Complaint.created_at.desc()
            ).limit(10).all()

        elif role in COMPLAINT_MANAGER_ROLES:

            complaints = Complaint.query.order_by(
                Complaint.created_at.desc()
            ).limit(10).all()

        elif role in COMPLAINT_STAFF_ROLES:

            complaints = Complaint.query.filter_by(
                assigned_to=user_id
            ).order_by(
                Complaint.created_at.desc()
            ).limit(10).all()

        else:

            complaints = []
            answer = (
                "You do not have permission to view complaint records."
            )

        details = []

        for complaint in complaints:
            details.append({
                "id": complaint.id,
                "title": complaint.title,
                "status": complaint.status,
                "priority": complaint.priority,
                "category": complaint.category,
                "resolution_note": complaint.resolution_note
            })

        if not answer:
            answer = (
                "Here are the complaint records available to your account."
                if details else
                "No complaint records were found for your account."
            )

            source = "database"

        category = "complaint"

        extra_data = {
            "total": len(details),
            "complaints": details
        }

    # --------------------------------------------------
    # 2. GATE PASS STATUS
    # --------------------------------------------------

    elif any(keyword in q for keyword in [
        "my gate pass",
        "gate pass status",
        "track gate pass",
        "my gate passes"
    ]):

        if role == "student":

            passes = GatePass.query.filter_by(
                student_id=user_id
            ).order_by(
                GatePass.created_at.desc()
            ).limit(10).all()

        elif role in GATE_PASS_VIEW_ROLES:

            passes = GatePass.query.order_by(
                GatePass.created_at.desc()
            ).limit(10).all()

        else:

            passes = []
            answer = (
                "You do not have permission to view gate pass records."
            )

        details = []

        for gate_pass in passes:
            details.append({
                "id": gate_pass.id,
                "reason": gate_pass.reason,
                "departure_date": (
                    gate_pass.departure_date.isoformat()
                    if gate_pass.departure_date else None
                ),
                "departure_time": gate_pass.departure_time,
                "expected_return_time": gate_pass.expected_return_time,
                "status": gate_pass.status
            })

        if not answer:
            answer = (
                "Here are the gate pass records available to your account."
                if details else
                "No gate pass requests were found."
            )

            source = "database"

        category = "gate_pass"

        extra_data = {
            "total": len(details),
            "gate_passes": details
        }

    # --------------------------------------------------
    # 3. UPCOMING EVENTS
    # --------------------------------------------------

    elif any(keyword in q for keyword in [
        "upcoming event",
        "upcoming events",
        "college events",
        "events available"
    ]):

        events = CampusEvent.query.filter(
            CampusEvent.event_date >= date.today()
        ).order_by(
            CampusEvent.event_date.asc()
        ).limit(10).all()

        event_details = []

        for event in events:

            registered_count = EventRegistration.query.filter_by(
                event_id=event.id
            ).count()

            capacity = event.capacity or 0

            event_details.append({
                "id": event.id,
                "title": event.title,
                "description": event.description,
                "category": event.category,
                "event_date": (
                    event.event_date.isoformat()
                    if event.event_date else None
                ),
                "start_time": event.start_time,
                "venue": event.venue,
                "capacity": capacity,
                "registered_count": registered_count,
                "available_seats": max(
                    0,
                    capacity - registered_count
                )
            })

        answer = (
            "Here are the upcoming college events from the campus database."
            if event_details else
            "There are currently no upcoming college events."
        )

        source = "database"
        category = "event"

        extra_data = {
            "total": len(event_details),
            "events": event_details
        }

    # --------------------------------------------------
    # 4. MY EVENT REGISTRATIONS
    # --------------------------------------------------

    elif any(keyword in q for keyword in [
        "my registered event",
        "my event registration",
        "events i registered"
    ]):

        if role != "student":

            answer = (
                "This feature is currently available for students."
            )

            source = "permission"

        else:

            registrations = EventRegistration.query.filter_by(
                student_id=user_id
            ).all()

            registered_events = []

            for registration in registrations:

                event = db.session.get(
                    CampusEvent,
                    registration.event_id
                )

                if event:
                    registered_events.append({
                        "event_id": event.id,
                        "title": event.title,
                        "event_date": (
                            event.event_date.isoformat()
                            if event.event_date else None
                        ),
                        "venue": event.venue
                    })

            answer = (
                "Here are the events you have registered for."
                if registered_events else
                "You have not registered for any college events."
            )

            source = "database"

            extra_data = {
                "total": len(registered_events),
                "registrations": registered_events
            }

        category = "event_registration"

    # --------------------------------------------------
    # 5. HALL BOOKING STATUS
    # --------------------------------------------------

    elif any(keyword in q for keyword in [
        "my hall booking",
        "my hall bookings",
        "hall booking status",
        "track hall booking",
        "my hall request"
    ]):

        query = HallBooking.query

        if role not in HALL_BOOKING_MANAGER_ROLES:

            query = query.filter_by(
                requested_by=user_id
            )

        bookings = query.order_by(
            HallBooking.id.desc()
        ).limit(10).all()

        booking_details = []

        for booking in bookings:
            booking_details.append({
                "id": booking.id,
                "hall_name": booking.hall_name,
                "event_title": booking.event_title,
                "booking_date": (
                    booking.booking_date.isoformat()
                    if booking.booking_date else None
                ),
                "start_time": booking.start_time,
                "end_time": booking.end_time,
                "purpose": booking.purpose,
                "status": booking.status
            })

        answer = (
            "Here are the hall booking records available to your account."
            if booking_details else
            "No hall booking records were found."
        )

        source = "database"
        category = "hall_booking"

        extra_data = {
            "total": len(booking_details),
            "bookings": booking_details
        }

    # --------------------------------------------------
    # 6. EXISTING AI CHATBOT
    # --------------------------------------------------

    else:

        result = answer_question(question)

        answer = result["answer"]
        source = result["source"]
        category = result.get("category", "unknown")

    # --------------------------------------------------
    # SAVE CHATBOT RESPONSE
    # --------------------------------------------------

    save_chat_message(
        conversation,
        "assistant",
        answer,
        source
    )

    return jsonify({
        "question": question,
        "answer": answer,
        "source": source,
        "category": category,
        "conversation_id": conversation.id,
        **extra_data
    }), 200
