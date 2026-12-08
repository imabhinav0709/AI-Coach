"""Private filesystem or Supabase Storage, selected through server configuration."""

import os
from pathlib import Path
from urllib.parse import quote

import httpx
from .db import AUDIO, DB, Removal


def remote(name):
    origin = os.getenv("STORAGE_URL", "").rstrip("/")
    if not origin:
        return None
    bucket = os.environ["STORAGE_BUCKET"]
    key = os.environ["STORAGE_SERVICE_KEY"]
    return origin + "/storage/v1/object/" + quote(bucket, safe="") + "/" + quote(
        name, safe=""
    ), {"apikey": key, "Authorization": "Bearer " + key}


def store(name, staged: Path):
    endpoint = remote(name)
    if endpoint:
        url, headers = endpoint
        with staged.open("rb") as audio:
            reply = httpx.post(
                url,
                headers={**headers, "Content-Type": "audio/wav"},
                content=audio,
                timeout=90,
            )
        reply.raise_for_status()
    else:
        staged.replace(AUDIO / name)


def read(name):
    endpoint = remote(name)
    if not endpoint:
        return (AUDIO / name).read_bytes()
    url, headers = endpoint
    result = httpx.get(url, headers=headers, timeout=90)
    result.raise_for_status()
    return result.content


def schedule(db, name):
    if name and not db.get(Removal, name):
        db.add(Removal(name=name))


def flush():
    with DB() as db:
        for pending in db.query(Removal).limit(100):
            endpoint = remote(pending.name)
            try:
                if endpoint:
                    url, headers = endpoint
                    result = httpx.delete(url, headers=headers, timeout=10)
                    if result.status_code != 404:
                        result.raise_for_status()
                else:
                    (AUDIO / pending.name).unlink(missing_ok=True)
            except (OSError, httpx.HTTPError):
                continue
            db.delete(pending)
        db.commit()
