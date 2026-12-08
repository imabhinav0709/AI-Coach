from contextlib import asynccontextmanager
import hashlib
import hmac
import os
from typing import Annotated
from uuid import UUID
from fastapi import APIRouter, Depends, FastAPI, HTTPException, Request, Response
from pydantic import BaseModel, Field
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from .db import (
    AUDIO,
    DB,
    Attempt,
    Login,
    Owner,
    Rate,
    digest,
    initialize,
    issue,
    now,
    uid,
)
from .topics import Setup, TopicRequest, hints, topic_for
from . import storage


@asynccontextmanager
async def lifespan(app):
    initialize()
    yield


app = FastAPI(title="SpeakUp practice API", version="1", lifespan=lifespan)
router = APIRouter(prefix="/api/v1")


def session():
    with DB() as db:
        yield db


Database = Annotated[Session, Depends(session)]


def identity(request, db):
    ticket = db.get(Login, digest(request.cookies.get("studio_session", "")))
    return db.get(Owner, ticket.owner) if ticket and ticket.expires > now() else None


def current(request: Request, db: Database):
    owner = identity(request, db)
    if not owner:
        raise HTTPException(401, "Your session expired. Start a new practice.")
    return owner


User = Annotated[Owner, Depends(current)]


def limited(db, key, maximum):
    # A fixed hourly bucket and conditional update bound concurrent requests.
    bucket = digest(key + str(int(now() // 3600)))
    if not db.get(Rate, bucket):
        try:
            with db.begin_nested():
                db.add(Rate(key=bucket, count=0, expires=now() + 3600))
                db.flush()
        except IntegrityError:
            pass
    if (
        not db.query(Rate)
        .filter(Rate.key == bucket, Rate.count < maximum)
        .update({Rate.count: Rate.count + 1})
    ):
        raise HTTPException(
            429, "The hourly practice limit was reached. Please try later."
        )
    db.commit()


def owned(db, owner, id):
    row = db.query(Attempt).filter_by(id=id, owner=owner.id).first()
    if not row:
        raise HTTPException(404, "Practice not found.")
    return row


def snapshot(a):
    return {
        "id": a.id,
        "series": a.series,
        "retry_of": a.retry_of,
        "created": a.created,
        "setup": a.setup,
        "state": a.state,
        "has_audio": bool(a.audio),
        "error": a.error,
        "report": a.report,
        "hints": hints(a.setup["level"], a.setup["category"], a.setup["topic"]),
        "reported": bool(a.complaint),
    }


@router.post("/guest-sessions")
def guest(request: Request, response: Response, db: Database, zone: str = "UTC"):
    owner = identity(request, db)
    if not owner:
        limited(db, "guest:" + request.client.host, 40)
        owner = Owner(zone=zone[:80])
        db.add(owner)
        db.flush()
        issue(db, owner, response, 1)
        db.commit()
    return {"email": owner.email}


@router.get("/topics/today")
def today():
    return topic_for(TopicRequest(), daily=True)


@router.post("/topics/generate")
def generate(req: TopicRequest):
    return topic_for(req)


def save_attempt(db, owner, setup, series, request_id, retry_of=None):
    key = str(request_id) if request_id else uid()

    def existing():
        row = db.get(Attempt, key)
        if row and (
            row.owner != owner.id
            or row.setup != setup
            or (series and row.series != series)
            or (retry_of and row.retry_of and row.retry_of != retry_of)
        ):
            raise HTTPException(409, "This request belongs to another turn.")
        return row

    previous = existing()
    if previous:
        return snapshot(previous)
    limited(db, "create:" + owner.id, 60)
    row = Attempt(
        id=key, owner=owner.id, setup=setup, series=series or uid(), retry_of=retry_of
    )
    db.add(row)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        previous = existing()
        if previous:
            return snapshot(previous)
        raise
    return snapshot(row)


@router.post("/practice-sessions")
def create(req: Setup, owner: User, db: Database, request_id: UUID | None = None):
    return save_attempt(
        db, owner, req.model_dump(exclude={"previous"}), None, request_id
    )


@router.get("/practice-sessions/{id}")
def status(id: str, owner: User, db: Database):
    return snapshot(owned(db, owner, id))


@router.post("/practice-sessions/{id}/recording")
async def upload(
    id: str,
    request: Request,
    owner: User,
    db: Database,
    consent: bool = False,
    keep: bool = False,
):
    row = owned(db, owner, id)
    if not consent:
        raise HTTPException(400, "Consent is required before uploading audio.")
    if row.state != "prepare":
        raise HTTPException(409, "This take already has a recording.")
    limited(db, "upload:" + owner.id, 40)
    name = uid() + ".wav"
    path = AUDIO / (name + ".part")
    try:
        size = 0
        with path.open("xb") as out:
            async for chunk in request.stream():
                size += len(chunk)
                if size > 30_000_000:
                    raise HTTPException(413, "The audio file is too large.")
                out.write(chunk)
        with path.open("rb") as inp:
            header = inp.read(12)
        if header[:4] != b"RIFF" or header[8:] != b"WAVE":
            raise HTTPException(422, "Record a fresh WAV take.")
        storage.store(name, path)
        changed = (
            db.query(Attempt)
            .filter_by(id=id, owner=owner.id, state="prepare")
            .update(dict(state="queued", audio=name, consent=now(), keep=int(keep)))
        )
        if not changed:
            raise HTTPException(409, "This take was already submitted.")
        db.commit()
    except BaseException:
        db.rollback()
        storage.schedule(db, name)
        db.commit()
        storage.flush()
        raise
    finally:
        path.unlink(missing_ok=True)
    return {"state": "queued"}


@router.post("/practice-sessions/{id}/analyse")
def analyse(id: str, owner: User, db: Database):
    row = owned(db, owner, id)
    if row.state == "failed" and row.audio:
        limited(db, "analysis:" + owner.id, 30)
        db.query(Attempt).filter_by(id=id, state="failed").update(
            dict(state="queued", error=None)
        )
        db.commit()
    return snapshot(row)


@router.post("/practice-sessions/{id}/retry")
def retry(id: str, owner: User, db: Database, request_id: UUID | None = None):
    old = owned(db, owner, id)
    return save_attempt(db, owner, old.setup, old.series, request_id, old.id)


@router.get("/progress/history")
def history(owner: User, db: Database):
    return [
        snapshot(a)
        for a in db.query(Attempt)
        .filter_by(owner=owner.id)
        .order_by(Attempt.created.desc())
        .all()
    ]


@router.get("/recordings/{id}")
def playback(id: str, owner: User, db: Database):
    row = owned(db, owner, id)
    if not row.audio:
        raise HTTPException(404, "This recording has been removed.")
    return Response(
        storage.read(row.audio),
        media_type="audio/wav",
        headers={"Cache-Control": "private, no-store"},
    )


@router.delete("/recordings/{id}")
def delete_recording(id: str, owner: User, db: Database):
    row = owned(db, owner, id)
    file = row.audio
    row.audio = row.lease = None
    storage.schedule(db, file)
    if not row.report:
        row.state = "deleted"
    db.commit()
    storage.flush()
    return {"deleted": True}


@router.post("/practice-sessions/{id}/report")
def report(id: str, owner: User, db: Database):
    row = owned(db, owner, id)
    if not row.report:
        raise HTTPException(409, "Feedback is not ready.")
    row.complaint = "Learner flagged this feedback for review."
    db.commit()
    return {"reported": True}


class Credentials(BaseModel):
    email: str = Field(
        min_length=3, max_length=254, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$"
    )
    password: str = Field(min_length=10, max_length=128)


def password_hash(password, salt):
    return hashlib.scrypt(
        password.encode(), salt=bytes.fromhex(salt), n=2**14, r=8, p=1
    ).hex()


@router.post("/account/{action}")
def account(
    action: str,
    req: Credentials,
    request: Request,
    response: Response,
    owner: User,
    db: Database,
):
    limited(db, "auth:" + request.client.host, 20)
    email = req.email.strip().lower()
    if owner.email:
        raise HTTPException(409, "Already signed in.")
    if action == "register":
        salt = os.urandom(16).hex()
        owner.email, owner.password = (
            email,
            salt + "." + password_hash(req.password, salt),
        )
        target = owner
    elif action == "login":
        target = db.query(Owner).filter_by(email=email).first()
        salt, expected = target.password.split(".") if target else ("00" * 16, "")
        if not hmac.compare_digest(password_hash(req.password, salt), expected):
            raise HTTPException(401, "Check your email and password.")
        db.query(Attempt).filter_by(owner=owner.id).update(dict(owner=target.id))
        db.delete(owner)
    else:
        raise HTTPException(404)
    try:
        db.query(Login).filter_by(owner=owner.id).delete()
        issue(db, target, response, 30)
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "That email cannot be registered. Try signing in.")
    return {"email": target.email}


@router.post("/logout")
def logout(request: Request, response: Response, db: Database):
    db.query(Login).filter_by(
        token=digest(request.cookies.get("studio_session", ""))
    ).delete()
    db.commit()
    response.delete_cookie("studio_session")
    return {"signed_out": True}


@router.delete("/account")
def delete_account(owner: User, db: Database, response: Response):
    names = [a.audio for a in db.query(Attempt).filter_by(owner=owner.id) if a.audio]
    for name in names:
        storage.schedule(db, name)
    db.delete(owner)
    db.commit()
    storage.flush()
    response.delete_cookie("studio_session")
    return {"deleted": True}


app.include_router(router)
