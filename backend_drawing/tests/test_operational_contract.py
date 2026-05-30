import unittest

from fastapi.testclient import TestClient

from main import create_app


class OperationalContractTest(unittest.TestCase):
    def setUp(self) -> None:
        self.client = TestClient(create_app())

    def test_health_returns_request_id(self) -> None:
        response = self.client.get(
            "/health",
            headers={
                "x-request-id": "test-request-id",
                "x-guest-session-id": "guest-test",
            },
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.headers.get("x-request-id"), "test-request-id")
        self.assertEqual(response.json()["status"], "ok")
        self.assertEqual(response.json()["service"], "deeping-backend")
        self.assertRegex(response.json()["version"], r"^\d+\.\d+\.\d+$")

    def test_missing_model_uses_error_envelope(self) -> None:
        response = self.client.get("/api/models/not-a-real-model", headers={"x-request-id": "missing-model-test"})
        payload = response.json()

        self.assertEqual(response.status_code, 404)
        self.assertEqual(response.headers.get("x-request-id"), "missing-model-test")
        self.assertEqual(payload["status"], "error")
        self.assertEqual(payload["code"], "MODEL_NOT_FOUND")
        self.assertEqual(payload["request_id"], "missing-model-test")
        self.assertIn("Project not found", payload["message"])


if __name__ == "__main__":
    unittest.main()
