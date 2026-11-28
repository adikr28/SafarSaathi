
import os
from pathlib import Path

from dotenv import load_dotenv
from pymongo import MongoClient

# Load environment variables from backend/.env
BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")

MONGODB_URI = os.getenv("MONGODB_URI")

if not MONGODB_URI:
    raise ValueError("MONGODB_URI is missing from backend/.env")

# Connect to MongoDB Atlas
client = MongoClient(
    MONGODB_URI,
    serverSelectionTimeoutMS=5000
)

db = client["safarsaathi"]

# Collections
journeys_collection = db["journeys"]


def check_database_connection():
    client.admin.command("ping")
    return True
