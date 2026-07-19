"""
MongoDB connection manager (Motor async client).

Exposes a single `db` accessor used across repositories, plus
`connect_to_mongo` / `close_mongo_connection` lifecycle hooks and
`create_indexes` for one-time index setup on startup.
"""
import logging

from motor.motor_asyncio import AsyncIOMotorClient, AsyncIOMotorDatabase

from app.core.config import settings

logger = logging.getLogger(__name__)


class MongoManager:
    client: AsyncIOMotorClient | None = None
    db: AsyncIOMotorDatabase | None = None


mongo_manager = MongoManager()


def get_database() -> AsyncIOMotorDatabase:
    if mongo_manager.db is None:
        raise RuntimeError("Database not initialized. Did the app start up correctly?")
    return mongo_manager.db


async def connect_to_mongo() -> None:
    logger.info("Connecting to MongoDB at %s ...", settings.MONGO_URI)
    mongo_manager.client = AsyncIOMotorClient(settings.MONGO_URI, uuidRepresentation="standard")
    mongo_manager.db = mongo_manager.client[settings.MONGO_DB_NAME]
    # Verify connection early so startup fails fast with a clear error.
    await mongo_manager.client.admin.command("ping")
    logger.info("MongoDB connection established (db=%s)", settings.MONGO_DB_NAME)


async def close_mongo_connection() -> None:
    if mongo_manager.client is not None:
        mongo_manager.client.close()
        logger.info("MongoDB connection closed")


async def create_indexes() -> None:
    """Create indexes required by the auth module. Safe to run every startup (idempotent)."""
    db = get_database()
    await db.users.create_index("email", unique=True)
    await db.refresh_tokens.create_index("jti", unique=True)
    await db.refresh_tokens.create_index("expires_at", expireAfterSeconds=0)

    await db.students.create_index("email", unique=True)
    await db.students.create_index("roll_number", unique=True)
    await db.students.create_index("user_id", unique=True)
    await db.students.create_index("department")
    await db.students.create_index("semester")

    await db.faculty.create_index("email", unique=True)
    await db.faculty.create_index("employee_id", unique=True)
    await db.faculty.create_index("department")
    await db.faculty.create_index("designation")

    await db.courses.create_index("course_code", unique=True)
    await db.courses.create_index("department")
    await db.courses.create_index("semester")
    await db.courses.create_index("faculty_id")

    await db.attendance.create_index(
        [("course_id", 1), ("student_id", 1), ("date", 1)], unique=True
    )
    await db.attendance.create_index("student_id")
    await db.attendance.create_index("department")
    await db.attendance.create_index("date")

    await db.results.create_index([("student_id", 1), ("course_id", 1)], unique=True)
    await db.results.create_index("student_id")
    await db.results.create_index([("student_id", 1), ("semester", 1)])
    await db.results.create_index("department")

    await db.fees.create_index("student_id")
    await db.fees.create_index("status")
    await db.fees.create_index("department")
    await db.fees.create_index("due_date")

    await db.notifications.create_index("target_type")
    await db.notifications.create_index("created_at")
    await db.notification_reads.create_index([("notification_id", 1), ("student_id", 1)], unique=True)
    await db.notification_reads.create_index("student_id")

    await db.assignments.create_index("course_id")
    await db.assignments.create_index("due_date")
    await db.assignment_submissions.create_index([("assignment_id", 1), ("student_id", 1)], unique=True)
    await db.assignment_submissions.create_index("student_id")

    await db.timetable_slots.create_index("course_id")
    await db.timetable_slots.create_index("day_of_week")
    await db.calendar_events.create_index("event_date")

    await db.audit_logs.create_index([("entity_type", 1), ("entity_id", 1)])
    await db.audit_logs.create_index("timestamp")

    logger.info(
        "MongoDB indexes ensured (users, refresh_tokens, students, faculty, courses, "
        "attendance, results, fees, notifications, audit_logs)"
    )
