
from app import app
from database import db
from sqlalchemy import inspect, text


with app.app_context():

    # Check whether the gate_passes table exists
    inspector = inspect(db.engine)

    if not inspector.has_table("gate_passes"):
        raise SystemExit(
            "Error: gate_passes table does not exist."
        )

    # Get existing column names
    existing_columns = {
        column["name"]
        for column in inspector.get_columns("gate_passes")
    }

    # New columns to add
    new_columns = {
        "exit_time": "DATETIME",
        "return_time": "DATETIME",
        "exit_latitude": "FLOAT",
        "exit_longitude": "FLOAT",
        "return_latitude": "FLOAT",
        "return_longitude": "FLOAT"
    }

    # Add only missing columns
    with db.engine.begin() as connection:

        for column_name, column_type in new_columns.items():

            if column_name not in existing_columns:

                connection.execute(
                    text(
                        f"ALTER TABLE gate_passes "
                        f"ADD COLUMN {column_name} {column_type}"
                    )
                )

                print(f"Added column: {column_name}")

            else:
                print(f"Already exists: {column_name}")

    print("\nGate Pass database migration completed successfully!")
