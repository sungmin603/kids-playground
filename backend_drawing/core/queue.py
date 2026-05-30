import json
from typing import Any

from core.config import Settings, get_settings
from core.logging import log_event


class ProjectionQueue:
    def __init__(self, settings: Settings | None = None) -> None:
        self.settings = settings or get_settings()

    def is_configured(self) -> bool:
        return bool(self.settings.sqs_projection_queue_url)

    def send_job(self, job: dict[str, Any]) -> bool:
        if not self.settings.sqs_projection_queue_url:
            return False

        try:
            import boto3  # type: ignore[import-not-found]
        except ImportError:
            log_event("sqs_send_skipped", reason="boto3_not_installed", job_id=job.get("id"))
            return False

        client = boto3.client("sqs", region_name=self.settings.aws_region)
        client.send_message(
            QueueUrl=self.settings.sqs_projection_queue_url,
            MessageBody=json.dumps({"job_id": job["id"]}),
        )
        log_event("sqs_job_sent", job_id=job["id"])
        return True

    def receive_messages(self, wait_time_seconds: int = 10, max_messages: int = 1) -> list[dict[str, Any]]:
        if not self.settings.sqs_projection_queue_url:
            return []

        try:
            import boto3  # type: ignore[import-not-found]
        except ImportError as exc:
            raise RuntimeError("boto3 is required to run the SQS worker.") from exc

        client = boto3.client("sqs", region_name=self.settings.aws_region)
        response = client.receive_message(
            QueueUrl=self.settings.sqs_projection_queue_url,
            MaxNumberOfMessages=max_messages,
            WaitTimeSeconds=wait_time_seconds,
        )
        messages = response.get("Messages", [])
        for message in messages:
            message["_client"] = client
        return messages

    def delete_message(self, message: dict[str, Any]) -> None:
        client = message.get("_client")
        if client is None or not self.settings.sqs_projection_queue_url:
            return
        client.delete_message(
            QueueUrl=self.settings.sqs_projection_queue_url,
            ReceiptHandle=message["ReceiptHandle"],
        )
