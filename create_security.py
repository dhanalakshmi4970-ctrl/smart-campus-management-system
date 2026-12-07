
"""Create a Security Personnel account interactively."""

from getpass import getpass
from app import app
from database import db
from models.user import User

with app.app_context():

    name = input("Security Personnel name: ").strip()
    email = input("Security Personnel email: ").strip().lower()
    password = getpass("Password (minimum 8 characters): ")

    if not name or not email or len(password) < 8:
        raise SystemExit(
            "Name/email are required and password must be at least 8 characters."
        )

    if User.query.filter_by(email=email).first():
        raise SystemExit("An account with that email already exists.")

    user = User(
        name=name,
        email=email,
        role="security"
    )

    user.set_password(password)

    db.session.add(user)
    db.session.commit()

    print("Security Personnel account created successfully!")
