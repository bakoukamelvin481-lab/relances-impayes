from celery import Celery
from celery.schedules import crontab
from app.config import settings

celery_app = Celery("relances", broker=settings.redis_url, backend=settings.redis_url)

celery_app.conf.beat_schedule = {
    "verifier-echeances-quotidien": {
        "task": "app.tasks.relance_tasks.verifier_et_declencher_relances",
        "schedule": crontab(hour=8, minute=0),
    },
}
celery_app.conf.timezone = "Europe/Paris"
