
import os
from dotenv import load_dotenv

load_dotenv()


class Config:
    SQLALCHEMY_DATABASE_URI = os.getenv(
        "DATABASE_URL",
        "sqlite:///smart_campus.db"
    )

    SQLALCHEMY_TRACK_MODIFICATIONS = False

    JWT_SECRET_KEY = os.getenv(
        "JWT_SECRET_KEY",
        "development-only-change-me"
    )

    JWT_ACCESS_TOKEN_EXPIRES = 60 * 60 * 8

    # Campus Geo-Fencing Configuration
    CAMPUS_LATITUDE = 12.956819607861936
    CAMPUS_LONGITUDE = 80.14561913915645
    CAMPUS_GEOFENCE_RADIUS = 200
