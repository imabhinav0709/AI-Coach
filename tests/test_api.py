import io
import json
from provider_fixture import coaching_fixture
import math
import os
import tempfile
import unittest
import wave
import httpx
from uuid import uuid4
from array import array
from pathlib import Path
from unittest.mock import patch

temp = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
os.environ["DATABASE_URL"] = os.getenv(
    "STUDIO_TEST_DATABASE_URL"
) or "sqlite:///" + str(Path(temp.name) / "test.db")
os.environ["PRIVATE_AUDIO_DIR"] = str(Path(temp.name) / "audio")
os.environ["STORAGE_URL"] = ""
from fastapi.testclient import TestClient
from api.main import app
from api.db import AUDIO, DB, Attempt, now
from api.providers import inspect_audio, parse_coaching, ProviderError
from api.worker import process_one, maintain


def wav(silent=False):
    out = io.BytesIO()
    with wave.open(out, "wb") as w:
        w.setparams((1, 2, 8000, 0, "NONE", ""))
        w.writeframes(
            array(
                "h",
                (0 if silent else int(3000 * math.sin(i / 5)) for i in range(48000)),
            ).tobytes()
        )
    return out.getvalue()


class Practice(unittest.TestCase):
    def setUp(self):
        self.client = self.enterContext(TestClient(app))
        self.base = "/api/v1"
        self.client.post(self.base + "/guest-sessions")
        self.path = (
            self.base
            + "/practice-sessions/"
            + self.client.post(
                self.base + "/practice-sessions", json={"topic": "A morning habit"}
            ).json()["id"]
        )

    def test_replayed_creation_returns_the_original_attempt(self):
        path = self.base + "/practice-sessions?request_id=" + str(uuid4())
        body = {"topic": "A quiet morning"}
        first = self.client.post(path, json=body).json()["id"]
        again = self.client.post(path, json=body).json()["id"]
        self.assertEqual(again, first)
        self.assertEqual(
            len(self.client.get(self.base + "/progress/history").json()), 2
        )

    def test_lifecycle(self):
        data = wav()
        self.assertEqual(
            self.client.post(self.path + "/recording", content=data).status_code, 400
        )
        self.assertEqual(
            self.client.post(
                self.path + "/recording?consent=true&keep=true", content=data
            ).status_code,
            200,
        )
        coaching = {
            "strength": {"title": "Clear opening", "evidence": "I walk"},
            "priority_fixes": [],
        }
        with patch("api.worker.transcribe", side_effect=TimeoutError):
            process_one()
        self.assertEqual(self.client.get(self.path).json()["state"], "failed")
        self.client.post(self.path + "/analyse")
        with (
            patch(
                "api.worker.transcribe",
                return_value=("I walk each morning.", {"source": "test fixture"}),
            ),
            patch("api.worker.evaluate", return_value=coaching),
        ):
            process_one()
        first = self.client.get(self.path).json()
        self.assertEqual(first["state"], "done")
        self.assertEqual(first["report"]["metrics"]["words_per_minute"], 40)
        other = self.enterContext(TestClient(app))
        other.post(self.base + "/guest-sessions")
        self.assertEqual(other.get(self.path).status_code, 404)
        recording = self.base + "/recordings/" + first["id"]
        self.assertEqual(other.get(recording).status_code, 404)
        self.assertEqual(self.client.get(recording).content, data)
        retry = self.client.post(self.path + "/retry").json()
        self.assertEqual(first["series"], retry["series"])
        credentials = {"email": "learner@example.test", "password": "example password"}
        self.assertEqual(
            self.client.post(
                self.base + "/account/register", json=credentials
            ).status_code,
            200,
        )
        self.assertEqual(
            other.post(self.base + "/account/login", json=credentials).status_code, 200
        )
        self.assertEqual(len(other.get(self.base + "/progress/history").json()), 2)
        other.delete(self.base + "/recordings/" + first["id"])
        self.assertFalse(other.get(self.path).json()["has_audio"])
        self.assertEqual(other.delete(self.base + "/account").status_code, 200)
        self.assertEqual(self.client.get(self.path).status_code, 401)

    def test_silence_and_bad_evidence(self):
        with self.assertRaisesRegex(ValueError, "hear usable"):
            inspect_audio(wav(True))
        invalid = coaching_fixture()
        invalid["strength"]["evidence"] = "Invented"
        with self.assertRaisesRegex(ProviderError, "quotation"):
            parse_coaching(
                json.dumps(invalid),
                "My real words.",
            )

    def test_silence_recovery(self):
        self.client.post(self.path + "/recording?consent=true", content=wav(True))
        process_one()
        self.assertEqual(self.client.get(self.path).json()["state"], "failed")
        self.assertEqual(
            self.client.post(self.path + "/retry").json()["setup"]["topic"],
            "A morning habit",
        )

    def test_real_adapter_error_reaches_poll_and_retry(self):
        self.client.post(self.path + "/recording?consent=true", content=wav())
        with patch.dict(os.environ, {}, clear=True):
            process_one()
        failed = self.client.get(self.path).json()
        self.assertIn("STT provider configuration is incomplete", failed["error"])
        self.assertIsNone(failed["report"])
        self.assertTrue(failed["has_audio"])
        self.client.post(self.path + "/analyse")
        with (
            patch.dict(os.environ, {"GROQ_API_KEY": "unit"}, clear=True),
            patch(
                "api.providers.httpx.post",
                side_effect=[
                    httpx.Response(
                        200,
                        json={"text": "I walk each morning because it helps me think."},
                    ),
                    httpx.Response(401),
                ],
            ),
        ):
            process_one()
        failed = self.client.get(self.path).json()
        self.assertIn("Coaching provider HTTP 401", failed["error"])
        self.assertEqual(failed["state"], "failed")
        self.assertIsNone(failed["report"])

    def test_deletion_during_evaluation(self):
        self.client.post(self.path + "/recording?consent=true&keep=true", content=wav())
        delete_path = self.base + "/recordings/" + self.path.split("/")[-1]

        def delete_before_return(*args):
            self.client.delete(delete_path)
            return {
                "strength": {"title": "Opening", "evidence": "I walk"},
                "priority_fixes": [],
            }

        with (
            patch(
                "api.worker.transcribe",
                return_value=("I walk", {"source": "test fixture"}),
            ),
            patch("api.worker.evaluate", side_effect=delete_before_return),
        ):
            process_one()
        after = self.client.get(self.path).json()
        self.assertEqual(after["state"], "deleted")
        self.assertIsNone(after["report"])
        self.assertFalse(after["has_audio"])

    def test_retention_and_job_recovery(self):
        self.client.post(self.path + "/recording?consent=true", content=wav())
        id = self.path.split("/")[-1]
        with DB() as db:
            row = db.get(Attempt, id)
            row.state = "evaluating"
            row.started = now() - 700
            row.lease = "old-worker"
            filename = row.audio
            db.commit()
        maintain()
        self.assertEqual(self.client.get(self.path).json()["state"], "queued")
        with DB() as db:
            db.get(Attempt, id).consent = now() - 86401
            db.commit()
        maintain()
        self.assertFalse((AUDIO / filename).exists())
        self.assertEqual(self.client.get(self.path).json()["state"], "deleted")
