import os


from flask import Flask, jsonify, request
from flask_cors import CORS
from flask_jwt_extended import JWTManager, jwt_required

from config import Config
from database import db

# ==========================================
# IMPORT ALL MODELS
# ==========================================

from models import (
    User,
    Department,
    Latecomer,
    Classroom,
    HallBooking,
    GatePass,
    CampusEvent,
    EventRegistration,
    Complaint,
    Conversation,
    ChatMessage,
    OnDutyRequest,
    EventAttendance,
    ComplaintAssignment,
    ApprovalHistory,
    ActivityLog
)

from models.notification import Notification

# ==========================================
# ROUTE IMPORTS
# ==========================================

from routes.auth import bp as auth_bp
from routes.latecomers import bp as latecomers_bp
from routes.classrooms import bp as classrooms_bp
from routes.hall_bookings import bp as hall_bookings_bp
from routes.gate_passes import bp as gate_passes_bp
from routes.events import bp as events_bp
from routes.complaints import bp as complaints_bp
from routes.chatbot import bp as chatbot_bp
from routes.notifications import bp as notifications_bp
from routes.departments import bp as departments_bp
from routes.users import bp as users_bp
from routes.academic import bp as academic_bp

from routes.common import roles_required

# ==========================================
# AI IMPORTS
# ==========================================

from ai.chatbot import answer_question
from ai.latecomer_prediction import predict_latecomer_risk
from ai.classroom_recommendation import recommend_classrooms
from ai.hall_recommendation import recommend_halls
from ai.gate_pass_analyzer import analyze_gate_pass_pattern


# ==========================================
# APPLICATION FACTORY
# ==========================================

def create_app():

    app = Flask(__name__)

    app.config.from_object(Config)

        # ======================================
    # CORS CONFIGURATION
    # ======================================

    frontend_url = os.getenv("FRONTEND_URL")

    allowed_origins = [
        "http://127.0.0.1:5500",
        "http://localhost:5500",
        "http://127.0.0.1:5501",
        "http://localhost:5501"
    ]

    if frontend_url:
        allowed_origins.append(frontend_url)

    CORS(
        app,
        resources={
            r"/api/*": {
                "origins": allowed_origins
            }
        },
        supports_credentials=False
    )

    # ======================================
    # DATABASE AND JWT
    # ======================================

    db.init_app(app)

    JWTManager(app)

    # ======================================
    # REGISTER BLUEPRINTS
    # ======================================

    blueprints = (
        auth_bp,
        latecomers_bp,
        classrooms_bp,
        hall_bookings_bp,
        gate_passes_bp,
        events_bp,
        complaints_bp,
        chatbot_bp,
        notifications_bp,
        departments_bp,
        users_bp,
        academic_bp
    )

    for blueprint in blueprints:
        app.register_blueprint(blueprint)

    # ======================================
    # HOME API
    # ======================================

    @app.get("/")
    def home():

        return jsonify({
            "message": "Smart Campus Management API is running",
            "project": "Smart Campus Management System",
            "roles": [
                "super_admin",
                "campus_admin",
                "hod",
                "staff",
                "student",
                "security",
                "maintenance",
                "event_coordinator"
            ],
            "modules": [
                "auth",
                "departments",
                "users",
                "latecomers",
                "classrooms",
                "hall-bookings",
                "gate-passes",
                "on-duty",
                "events",
                "event-attendance",
                "complaints",
                "notifications",
                "reports",
                "chatbot",
                "activity-logs"
            ]
        })

    # ======================================
    # HEALTH CHECK
    # ======================================

    @app.get("/api/health")
    def health():

        return jsonify({
            "status": "ok",
            "message": "Backend is healthy"
        })

    # ======================================
    # AI CHATBOT
    # ======================================

    @app.post("/api/ai/chat")
    @jwt_required()
    def chatbot():

        data = request.get_json(silent=True) or {}

        question = data.get("question")

        if not isinstance(question, str) or not question.strip():

            return jsonify({
                "error": "Please provide a valid question"
            }), 400

        result = answer_question(question.strip())

        return jsonify({
            "question": question.strip(),
            "answer": result["answer"],
            "source": result["source"],
            "category": result.get("category", "unknown")
        }), 200

    # ======================================
    # AI LATECOMER RISK PREDICTION
    # ======================================

    @app.get("/api/ai/latecomer-risk/<int:student_id>")
    @roles_required(
        "super_admin",
        "campus_admin",
        "hod",
        "staff"
    )
    def latecomer_risk(student_id):

        result = predict_latecomer_risk(student_id)

        return jsonify(result), 200

    # ======================================
    # AI CLASSROOM RECOMMENDATIONS
    # ======================================

    @app.get("/api/ai/classroom-recommendations")
    @jwt_required()
    def classroom_recommendations():

        try:

            capacity = int(
                request.args.get("capacity", 1)
            )

            if capacity < 1:
                raise ValueError

        except (ValueError, TypeError):

            return jsonify({
                "error": "Capacity must be a positive integer"
            }), 400

        facility = request.args.get("facility")

        result = recommend_classrooms(
            capacity,
            facility
        )

        return jsonify(result), 200

    # ======================================
    # AI HALL RECOMMENDATIONS
    # ======================================

    @app.get("/api/ai/hall-recommendations")
    @jwt_required()
    def hall_recommendations():

        try:

            people = int(
                request.args.get("people", 1)
            )

            if people < 1:
                raise ValueError

        except (ValueError, TypeError):

            return jsonify({
                "error": "People must be a positive integer"
            }), 400

        result = recommend_halls(people)

        return jsonify(result), 200

    # ======================================
    # AI GATE PASS ANALYSIS
    # ======================================

    @app.get("/api/ai/gate-pass-analysis/<int:student_id>")
    @roles_required(
        "super_admin",
        "campus_admin",
        "hod",
        "staff"
    )
    def gate_pass_analysis(student_id):

        result = analyze_gate_pass_pattern(student_id)

        return jsonify(result), 200

    # ======================================
    # DASHBOARD SUMMARY
    # ======================================

    @app.get("/api/dashboard/summary")
    @jwt_required()
    def dashboard_summary():

        return jsonify({

            "total_users": User.query.count(),

            "students": User.query.filter_by(
                role="student"
            ).count(),

            "departments": Department.query.count(),

            "latecomers_today": Latecomer.query.filter_by(
                date=db.func.current_date()
            ).count(),

            "available_classrooms": Classroom.query.filter_by(
                status="available"
            ).count(),

            "pending_hall_bookings": HallBooking.query.filter_by(
                status="pending"
            ).count(),

            "pending_gate_passes": GatePass.query.filter_by(
                status="pending"
            ).count(),

            "pending_on_duty_requests": OnDutyRequest.query.filter_by(
                status="pending"
            ).count(),

            "upcoming_events": CampusEvent.query.filter(
                CampusEvent.event_date >= db.func.current_date()
            ).count(),

            "open_complaints": Complaint.query.filter(
                Complaint.status.in_([
                    "open",
                    "in_progress"
                ])
            ).count(),

            "event_registrations": EventRegistration.query.count(),

            "event_attendance_records": EventAttendance.query.count(),

            "complaint_assignments": ComplaintAssignment.query.count(),

            "activity_logs": ActivityLog.query.count(),

            "approval_history": ApprovalHistory.query.count()

        }), 200

    # ======================================
    # 404 ERROR HANDLER
    # ======================================

    @app.errorhandler(404)
    def not_found(error):

        return jsonify({
            "error": "Resource not found"
        }), 404

    # ======================================
    # 500 ERROR HANDLER
    # ======================================

    @app.errorhandler(500)
    def server_error(error):

        db.session.rollback()

        return jsonify({
            "error": "Internal server error"
        }), 500

    # ======================================
    # DATABASE INITIALIZATION
    # ======================================

    with app.app_context():

        db.create_all()

    return app


# ==========================================
# CREATE APPLICATION
# ==========================================

app = create_app()


# ==========================================
# RUN SERVER
# ==========================================

if __name__ == "__main__":

    app.run(
        host="127.0.0.1",
        port=5000,
        debug=app.config.get("DEBUG", True)
    )
