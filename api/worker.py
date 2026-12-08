import logging
import re
import time
from .db import AUDIO, DB, Attempt, Login, Owner, Rate, initialize, now, uid
from .providers import (
    PROMPT,
    ProviderError,
    RUBRIC,
    evaluate,
    inspect_audio,
    transcribe,
    estimate_cost,
)
from . import storage

BUSY = ("preparing", "transcribing", "measuring", "evaluating")
log = logging.getLogger("studio.worker")


def process_one(*, only_attempt=None):
    with DB() as db:
        queued = (
            db.query(Attempt)
            .filter_by(state="queued")
            .filter(Attempt.consent.is_not(None), Attempt.audio.is_not(None))
        )
        if only_attempt is not None:
            queued = queued.filter_by(id=only_attempt)
        row = queued.order_by(Attempt.created).first()
        if not row:
            return False
        lease = uid()
        id, filename = row.id, row.audio
        context = {
            "topic": row.setup["topic"],
            "category": row.setup["category"],
            "difficulty": row.setup["level"],
            "proficiency": row.setup.get("proficiency"),
            "previous_attempt": None,
        }
        earlier = db.query(Attempt).filter(
            Attempt.owner == row.owner,
            Attempt.series == row.series,
            Attempt.created < row.created,
            Attempt.state == "done",
        )
        prior = (
            earlier.filter_by(id=row.retry_of).first()
            if row.retry_of
            else earlier.order_by(Attempt.created.desc()).first()
        )
        if only_attempt is None and prior and prior.report:
            context["previous_attempt"] = {
                "transcript": prior.report["transcript"],
                "target_correction": next(iter(prior.report["priority_fixes"]), None),
            }
        if (
            not db.query(Attempt)
            .filter_by(id=id, state="queued")
            .update(dict(state="preparing", lease=lease, started=now()))
        ):
            db.rollback()
            return True
        db.commit()

    def change(**values):
        with DB() as db:
            changed = db.query(Attempt).filter_by(id=id, lease=lease).update(values)
            db.commit()
            return bool(changed)

    start = now()
    stage = "preparing"
    try:
        data = storage.read(filename)
        metrics = inspect_audio(data)
        if not change(state="transcribing"):
            return True
        stage = "transcribing"
        transcript, speech_provider = transcribe(data)
        if not change(state="measuring"):
            return True
        words = re.findall(r"\b[\w]+(?:['’][\w]+)*\b", transcript)
        duration = metrics["duration_seconds"]
        metrics.update(
            words_per_minute=round(len(words) * 60 / duration)
            if duration >= 5
            else None,
            filler_count=len(re.findall(r"\b(?:um+|uh+|erm+)\b", transcript, re.I)),
        )
        if not change(state="evaluating"):
            return True
        stage = "evaluating"
        feedback = evaluate(context, transcript, metrics)
        result = dict(
            **feedback,
            speech_provider=speech_provider,
            transcript=transcript,
            metrics=metrics,
            rubric=RUBRIC,
            prompt=PROMPT,
            latency_seconds=round(now() - start, 2),
        )
        result["estimated_cost_usd"] = estimate_cost(
            duration, feedback.get("provider_usage", {})
        )
        with DB() as db:
            row = db.query(Attempt).filter_by(id=id, lease=lease).first()
            if row:
                retain = row.keep
                changed = (
                    db.query(Attempt)
                    .filter_by(id=id, lease=lease)
                    .update(
                        dict(
                            state="done",
                            report=result,
                            lease=None,
                            audio=filename if retain else None,
                        )
                    )
                )
                if changed and not retain:
                    storage.schedule(db, filename)
                db.commit()
                storage.flush()
    except Exception as exc:
        message = (
            str(exc)
            if isinstance(exc, ProviderError)
            or (stage == "preparing" and type(exc) is ValueError)
            else "Analysis was interrupted. Retry analysis or record another take."
        )
        change(state="failed", error=message, lease=None)
        log.warning(
            "analysis failed attempt=%s stage=%s type=%s message=%s",
            id,
            stage,
            type(exc).__name__,
            message,
        )
    return True


def maintain():
    with DB() as db:
        db.query(Attempt).filter(
            Attempt.state.in_(BUSY), Attempt.started < now() - 600
        ).update(dict(state="queued", lease=None))
        files = []
        for row in db.query(Attempt).filter(
            Attempt.audio.is_not(None),
            Attempt.keep == 0,
            Attempt.consent < now() - 86400,
        ):
            files.append(row.audio)
            row.audio = row.lease = None
            row.state = "done" if row.report else "deleted"
        db.query(Login).filter(Login.expires < now()).delete()
        db.query(Rate).filter(Rate.expires < now()).delete()
        for owner in db.query(Owner).filter(
            Owner.email.is_(None), Owner.created < now() - 86400
        ):
            files.extend(
                a.audio for a in db.query(Attempt).filter_by(owner=owner.id) if a.audio
            )
            db.delete(owner)
        for name in files:
            storage.schedule(db, name)
        db.commit()
        storage.flush()
        for path in AUDIO.glob("*.part"):
            if path.stat().st_mtime < now() - 86400:
                path.unlink(missing_ok=True)
        for path in AUDIO.glob("*.wav"):
            if (
                path.stat().st_mtime < now() - 86400
                and not db.query(Attempt.id).filter_by(audio=path.name).first()
            ):
                path.unlink(missing_ok=True)


if __name__ == "__main__":
    from .providers import settings

    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s %(message)s")
    logging.getLogger("httpx").setLevel(logging.WARNING)
    for service in ("STT", "COACH"):
        try:
            _, _, metadata = settings(service)
            log.info(
                "provider configured stage=%s source=%s host=%s model=%s",
                service,
                metadata["source"],
                metadata["provider"],
                metadata["model"],
            )
        except ProviderError as exc:
            log.warning("provider unavailable stage=%s message=%s", service, exc)
    initialize()
    last = 0
    while True:
        if now() - last > 60:
            maintain()
            last = now()
        if not process_one():
            time.sleep(0.5)
