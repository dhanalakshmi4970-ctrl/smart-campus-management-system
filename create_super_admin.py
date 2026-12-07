
from getpass import getpass

from app import app
from database import db
from models.user import User


with app.app_context():

    print("\n===== CREATE SUPER ADMIN =====\n")

    existing_admin = User.query.filter_by(
        role="super_admin"
    ).first()

    if existing_admin:
        print("A Super Admin account already exists.")
        print("Email:", existing_admin.email)

    else:
        name = input("Enter Super Admin name: ").strip()
        email = input("Enter Super Admin email: ").strip().lower()
        password = getpass("Create password: ")
        confirm_password = getpass("Confirm password: ")

        if not name or not email or not password:
            print("All fields are required.")

        elif password != confirm_password:
            print("Passwords do not match.")

        elif User.query.filter_by(email=email).first():
            print("This email is already registered.")

        else:
            admin = User(
                name=name,
                email=email,
                role="super_admin",
                account_status="approved"
            )

            admin.set_password(password)

            try:
                db.session.add(admin)
                db.session.commit()

                print("\nSuper Admin created successfully!")
                print("Name:", admin.name)
                print("Email:", admin.email)
                print("Role:", admin.role)

            except Exception as error:
                db.session.rollback()
                print("Error creating Super Admin:", error)
