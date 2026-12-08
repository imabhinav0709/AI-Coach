"""Isolated E2E stack. Test service responses are reachable only on loopback."""

import os
import sys
import tempfile
import threading
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
sandbox = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
os.environ.update(
    STUDIO_ENV="test",
    STUDIO_PROVIDER_MODE="test-fixture",
    COACH_RESPONSE_FORMAT="json_schema",
    STORAGE_URL="",
    DATABASE_URL="sqlite:///" + str(Path(sandbox.name) / "browser.db"),
    PRIVATE_AUDIO_DIR=str(Path(sandbox.name) / "audio"),
    STT_API_KEY="test",
    COACH_API_KEY="test",
    STT_MODEL="test",
    COACH_MODEL="test",
    STT_URL="http://127.0.0.1:8102/transcribe",
    COACH_URL="http://127.0.0.1:8102/coach",
)
import json
import uvicorn
from fastapi import FastAPI, Request
from provider_fixture import coaching_fixture
from api.main import app
from api.db import initialize
from api.worker import process_one

fixture = FastAPI()


@fixture.post("/transcribe")
def transcribe():
    return {"text": "I walk each morning because it helps me think."}


@fixture.post("/coach")
async def coach(request: Request):
    body = await request.json()
    context = json.loads(body["messages"][1]["content"])
    assert context["topic"] and context["category"] and context["difficulty"]
    assert "proficiency" in context and "previous_attempt" in context
    if context["previous_attempt"]:
        assert (
            context["previous_attempt"]["target_correction"]["original_text"]
            == "I walk each morning"
        )
    result = coaching_fixture()
    ids = {
        phrase: identifier for identifier, phrase in context["quote_options"].items()
    }
    for observation in [result["strength"], *result["observations"].values()]:
        observation["evidence"] = ids[observation["evidence"]]
    for fix in result["priority_fixes"]:
        fix["original_text"] = ids[fix["original_text"]]
    return {
        "model": "test",
        "choices": [{"message": {"content": json.dumps(result)}}],
        "usage": {"prompt_tokens": 100, "completion_tokens": 120},
    }


def worker():
    while True:
        if not process_one():
            time.sleep(0.1)


if __name__ == "__main__":
    initialize()
    threading.Thread(
        target=lambda: uvicorn.run(fixture, host="127.0.0.1", port=8102), daemon=True
    ).start()
    threading.Thread(target=worker, daemon=True).start()
    uvicorn.run(app, host="127.0.0.1", port=8101)
