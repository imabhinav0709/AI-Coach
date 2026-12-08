import hashlib
import os
import secrets
from datetime import datetime, timezone
from pathlib import Path
from uuid import uuid4
from dotenv import load_dotenv
from sqlalchemy import (
    JSON,
    Column,
    Float,
    ForeignKey,
    Integer,
    String,
    create_engine,
    event,
    text,
)
from sqlalchemy.orm import declarative_base, sessionmaker

load_dotenv()
Path("var").mkdir(exist_ok=True)
AUDIO = Path(os.getenv("PRIVATE_AUDIO_DIR", "var/audio"))
AUDIO.mkdir(parents=True, exist_ok=True)
url = os.getenv("DATABASE_URL", "sqlite:///var/studio.db")
engine = create_engine(
    url,
    connect_args={"check_same_thread": False, "timeout": 20}
    if url.startswith("sqlite")
    else {},
)
if url.startswith("sqlite"):

    @event.listens_for(engine, "connect")
    def configure(connection, _):
        connection.execute("PRAGMA foreign_keys=ON")
        connection.execute("PRAGMA journal_mode=WAL")


DB = sessionmaker(bind=engine, expire_on_commit=False)
Base = declarative_base()


def uid():
    return str(uuid4())


def now():
    return datetime.now(timezone.utc).timestamp()


def digest(value):
    return hashlib.sha256(value.encode()).hexdigest()


class Owner(Base):
    __tablename__ = "owners"
    id = Column(String, primary_key=True, default=uid)
    email = Column(String, unique=True)
    password = Column(String)
    zone = Column(String, default="UTC")
    locale = Column(String, default="en")
    created = Column(Float, default=now)


class Login(Base):
    __tablename__ = "sessions"
    token = Column(String, primary_key=True)
    owner = Column(String, ForeignKey("owners.id", ondelete="CASCADE"), index=True)
    expires = Column(Float, nullable=False)


class Attempt(Base):
    __tablename__ = "attempts"
    id = Column(String, primary_key=True, default=uid)
    owner = Column(String, ForeignKey("owners.id", ondelete="CASCADE"), index=True)
    series = Column(String, index=True, default=uid)
    retry_of = Column(String)
    created = Column(Float, default=now)
    setup = Column(JSON, nullable=False)
    state = Column(String, default="prepare", index=True)
    audio = Column(String)
    consent = Column(Float)
    keep = Column(Integer, default=0)
    error = Column(String)
    report = Column(JSON)
    lease = Column(String)
    started = Column(Float)
    complaint = Column(String)


class Rate(Base):
    __tablename__ = "rate_limits"
    key = Column(String, primary_key=True)
    count = Column(Integer, default=1)
    expires = Column(Float)


class Removal(Base):
    __tablename__ = "pending_audio_deletions"
    name = Column(String, primary_key=True)


def issue(db, owner, response, days):
    token = secrets.token_urlsafe(32)
    db.add(Login(token=digest(token), owner=owner.id, expires=now() + days * 86400))
    response.set_cookie(
        "studio_session",
        token,
        max_age=days * 86400,
        httponly=True,
        samesite="strict",
        secure=os.getenv("COOKIE_SECURE") == "true",
        path="/",
    )


def initialize():
    with engine.begin() as connection:
        if engine.dialect.name == "postgresql":
            connection.execute(text("SELECT pg_advisory_xact_lock(7913618)"))
        else:
            connection.exec_driver_sql("BEGIN IMMEDIATE")
        connection.exec_driver_sql(
            "CREATE TABLE IF NOT EXISTS schema_versions (version VARCHAR PRIMARY KEY)"
        )
        applied = set(
            connection.exec_driver_sql("SELECT version FROM schema_versions").scalars()
        )
        for path in sorted(Path(__file__).with_name("migrations").glob("*.sql")):
            if path.stem in applied:
                continue
            for statement in path.read_text(encoding="utf-8").split(";"):
                if statement.strip():
                    connection.exec_driver_sql(statement)
            connection.execute(
                text("INSERT INTO schema_versions(version) VALUES (:v)"),
                {"v": path.stem},
            )
