import json
import os
import unittest
from unittest.mock import patch
import httpx
from api.providers import evaluate, transcribe, ProviderError, quote_options
from provider_fixture import coaching_fixture


class Adapters(unittest.TestCase):
    transcript = "I walk each morning because it helps me think."
    metrics = {"duration_seconds": 8, "words_per_minute": None}
    context = {
        "topic": "My routine",
        "category": "Everyday life",
        "difficulty": "Beginner",
        "proficiency": None,
        "previous_attempt": None,
    }

    def setUp(self):
        self.enterContext(
            patch.dict(os.environ, {"GROQ_API_KEY": "synthetic-unit-key"}, clear=True)
        )
        self.post = self.enterContext(patch("api.providers.httpx.post"))

    def test_groq_requests_and_strict_feedback(self):
        self.post.side_effect = [
            httpx.Response(200, json={"text": self.transcript}),
            httpx.Response(
                200,
                json={
                    "model": "openai/gpt-oss-20b",
                    "choices": [
                        {"message": {"content": json.dumps(coaching_fixture())}}
                    ],
                    "usage": {"prompt_tokens": 45, "completion_tokens": 90},
                },
            ),
        ]
        text, speech = transcribe(b"unit audio")
        self.assertEqual(speech["model"], "whisper-large-v3-turbo")
        report = evaluate(self.context, text, self.metrics)
        speech_call, coach_call = self.post.call_args_list
        self.assertEqual(
            speech_call.kwargs["headers"]["Authorization"], "Bearer synthetic-unit-key"
        )
        self.assertIn("file", speech_call.kwargs["files"])
        request = coach_call.kwargs["json"]
        self.assertTrue(request["response_format"]["json_schema"]["strict"])
        self.assertEqual(
            json.loads(request["messages"][1]["content"]),
            {
                **self.context,
                "transcript": text,
                "measurements": self.metrics,
                "quote_options": {
                    f"q{i}": phrase for i, phrase in enumerate(quote_options(text), 1)
                },
            },
        )
        self.assertEqual(report["provider_usage"]["input_tokens"], 45)
        self.assertEqual(report["coach_provider"]["source"], "provider API")

    def test_missing_credentials_and_fixture_rejection(self):
        with (
            patch.dict(os.environ, {}, clear=True),
            self.assertRaisesRegex(ProviderError, "STT provider configuration"),
        ):
            transcribe(b"x")
        with (
            patch.dict(
                os.environ,
                {"STUDIO_ENV": "production", "STUDIO_PROVIDER_MODE": "test-fixture"},
            ),
            self.assertRaisesRegex(ProviderError, "isolated test"),
        ):
            evaluate(self.context, self.transcript, self.metrics)
        with (
            patch.dict(
                os.environ,
                {
                    "STT_URL": "https://example.invalid/transcribe",
                    "STT_MODEL": "custom",
                },
            ),
            self.assertRaisesRegex(ProviderError, "configuration"),
        ):
            transcribe(b"x")
        self.post.assert_not_called()

    def test_malformed_envelopes_and_model_json(self):
        for payload, msg in [
            ({}, "no feedback message"),
            ({"choices": [{"message": {"content": "{broken"}}]}, "malformed"),
        ]:
            with (
                self.subTest(payload=payload),
                self.assertRaisesRegex(ProviderError, msg),
            ):
                self.post.return_value = httpx.Response(200, json=payload)
                evaluate(self.context, self.transcript, self.metrics)
        for payload, msg in [
            ({"text": None}, "missing its text"),
            ({"text": "   "}, "No words"),
        ]:
            with (
                self.subTest(payload=payload),
                self.assertRaisesRegex(ProviderError, msg),
            ):
                self.post.return_value = httpx.Response(200, json=payload)
                transcribe(b"x")
        self.post.return_value = httpx.Response(200, content=b"not JSON")
        with self.assertRaisesRegex(ProviderError, "invalid JSON"):
            transcribe(b"x")

    def test_provider_failures_and_backoff(self):
        for status in [401, 403, 404, 429, 500]:
            with (
                self.subTest(status=status),
                self.assertRaisesRegex(ProviderError, str(status)),
            ):
                self.post.return_value = httpx.Response(
                    status, headers={"Retry-After": "60"}
                )
                transcribe(b"x")
        self.post.side_effect = httpx.ReadTimeout("test")
        with self.assertRaisesRegex(ProviderError, "Coaching timed out"):
            evaluate(self.context, self.transcript, self.metrics)
        self.post.side_effect = [
            httpx.Response(429, headers={"Retry-After": "0"}),
            httpx.Response(200, json={"text": self.transcript}),
        ]
        self.assertEqual(transcribe(b"x")[0], self.transcript)

    def test_unavailable_delivery_metric_rejected(self):
        data = coaching_fixture()
        data["delivery"]["metric"] = "words_per_minute"
        self.post.return_value = httpx.Response(
            200, json={"choices": [{"message": {"content": json.dumps(data)}}]}
        )
        with self.assertRaisesRegex(ProviderError, "unavailable measurement"):
            evaluate(self.context, self.transcript, self.metrics)

    def test_live_schema_generation_failure_regenerates_once(self):
        self.post.side_effect = [
            httpx.Response(400, json={"error": {"code": "json_validate_failed"}}),
            httpx.Response(
                200,
                json={
                    "choices": [
                        {"message": {"content": json.dumps(coaching_fixture())}}
                    ]
                },
            ),
        ]
        result = evaluate(self.context, self.transcript, self.metrics)
        self.assertEqual(len(result["priority_fixes"]), 2)
        self.assertEqual(self.post.call_count, 2)
