
"""Create the first Super Admin account interactively."""

from getpass import getpass

from app import app
from database import db
from models.user import User


with app.app_context():

    # Check whether a Super Admin already exists
    existing_admin = User.query.filter_by(
        role="super_admin"
    ).first()

    if existing_admin:
        raise SystemExit(
            "A Super Admin account already exists. "
            "No new account was created."
        )

    print("\n===== CREATE SUPER ADMIN =====\n")

    name = input("Admin name: ").strip()
    email = input("Admin email: ").strip().lower()

    password = getpass(
        "Admin password (minimum 8 characters): "
    )

    confirm_password = getpass(
        "Confirm password: "
    )

    if not name or not email:
        raise SystemExit("Name and email are required.")

    if len(password) < 8:
        raise SystemExit(
            "Password must contain at least 8 characters."
        )

    if password != confirm_password:
        raise SystemExit("Passwords do not match.")

    if User.query.filter_by(email=email).first():
        raise SystemExit(
            "An account with that email already exists."
        )

    try:
        user = User(
            name=name,
            email=email,
            role="super_admin",
            account_status="approved"
        )

        user.set_password(password)

        db.session.add(user)
        db.session.commit()

        print("\nSuper Admin created successfully!")

    except Exception as error:
        db.session.rollback()
        print("\nError creating Super Admin:", error)
        raise
