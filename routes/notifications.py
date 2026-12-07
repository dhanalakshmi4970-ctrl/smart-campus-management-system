
from flask import Blueprint, jsonify, request
from flask_jwt_extended import jwt_required

from models.notification import Notification
from database import db
from routes.common import current_user_id


bp = Blueprint(
    "notifications",
    __name__,
    url_prefix="/api/notifications"
)


# -----------------------------------------
# 1. VIEW MY NOTIFICATIONS
# -----------------------------------------

@bp.get("/")
@jwt_required()
def get_notifications():

    user_id = current_user_id()

    query = Notification.query.filter_by(
        user_id=user_id
    )

    unread_only = request.args.get(
        "unread",
        "false"
    ).lower() == "true"

    if unread_only:
        query = query.filter_by(is_read=False)

    notifications = query.order_by(
        Notification.created_at.desc()
    ).all()

    return jsonify({
        "total": len(notifications),
        "unread_count": Notification.query.filter_by(
            user_id=user_id,
            is_read=False
        ).count(),
        "notifications": [
            notification.to_dict()
            for notification in notifications
        ]
    }), 200


# -----------------------------------------
# 2. MARK ONE NOTIFICATION AS READ
# -----------------------------------------

@bp.patch("/<int:notification_id>/read")
@jwt_required()
def mark_notification_read(notification_id):

    user_id = current_user_id()

    notification = Notification.query.filter_by(
        id=notification_id,
        user_id=user_id
    ).first()

    if not notification:
        return jsonify({
            "error": "Notification not found"
        }), 404

    notification.is_read = True

    db.session.commit()

    return jsonify({
        "message": "Notification marked as read",
        "notification": notification.to_dict()
    }), 200


# -----------------------------------------
# 3. MARK ALL NOTIFICATIONS AS READ
# -----------------------------------------

@bp.patch("/read-all")
@jwt_required()
def mark_all_notifications_read():

    user_id = current_user_id()

    Notification.query.filter_by(
        user_id=user_id,
        is_read=False
    ).update({
        "is_read": True
    })

    db.session.commit()

    return jsonify({
        "message": "All notifications marked as read"
    }), 200
