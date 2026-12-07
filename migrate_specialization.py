
import os
import sqlite3
from datetime import datetime

from app import app
from database import db
from sqlalchemy import inspect


with app.app_context():

    database_path = os.path.abspath(db.engine.url.database)

    if not os.path.exists(database_path):
        raise FileNotFoundError(
            f"Database not found: {database_path}"
        )

    # STEP 1: Create a safety backup
    backup_name = (
        "smart_campus_before_specialization_"
        + datetime.now().strftime("%Y%m%d_%H%M%S")
        + ".db"
    )

    backup_path = os.path.join(
        os.path.dirname(database_path),
        backup_name
    )

    source = sqlite3.connect(database_path)
    backup = sqlite3.connect(backup_path)

    try:
        source.backup(backup)
    finally:
        backup.close()
        source.close()

    print("SUCCESS: Database backup created!")
    print("Backup location:", backup_path)

    # STEP 2: Create missing tables
    db.create_all()

    print("SUCCESS: Specialization table checked/created!")

    # STEP 3: Add specialization_id to users
    inspector = inspect(db.engine)

    user_columns = [
        column["name"]
        for column in inspector.get_columns("users")
    ]

    if "specialization_id" not in user_columns:
        db.session.execute(
            db.text("""
                ALTER TABLE users
                ADD COLUMN specialization_id INTEGER
                REFERENCES specializations(id)
            """)
        )

        db.session.commit()
        print("SUCCESS: specialization_id column added!")

    else:
        print("INFO: specialization_id already exists.")

    # STEP 4: Verify database
    inspector = inspect(db.engine)

    print("\n===== DATABASE VERIFICATION =====")

    print(
        "Specializations table:",
        "specializations" in inspector.get_table_names()
    )

    print(
        "Users columns:",
        [
            column["name"]
            for column in inspector.get_columns("users")
        ]
    )

    print("\nDATABASE MIGRATION COMPLETED SUCCESSFULLY!")
