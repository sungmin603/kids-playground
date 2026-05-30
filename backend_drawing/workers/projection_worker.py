import json
import time

from core.logging import configure_logging, log_event, log_exception
from core.queue import ProjectionQueue
from services.projection_service import ProjectionService


def run_forever() -> None:
    configure_logging()
    queue = ProjectionQueue()
    projection_service = ProjectionService()
    log_event("projection_worker_started", queue_configured=queue.is_configured())

    while True:
        try:
            messages = queue.receive_messages(wait_time_seconds=10, max_messages=1)
            if not messages:
                time.sleep(1)
                continue

            for message in messages:
                payload = json.loads(message.get("Body", "{}"))
                job_id = payload.get("job_id")
                if isinstance(job_id, str):
                    projection_service.run_submitted_job(job_id)
                queue.delete_message(message)
        except KeyboardInterrupt:
            log_event("projection_worker_stopped")
            return
        except Exception as exc:  # noqa: BLE001 - worker must stay alive across job failures
            log_exception("projection_worker_error", exc)
            time.sleep(3)


if __name__ == "__main__":
    run_forever()
