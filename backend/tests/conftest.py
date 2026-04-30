import os

os.environ.setdefault("DATABASE_URL", "sqlite:///:memory:")
os.environ.setdefault("ANTHROPIC_API_KEY", "test")
os.environ.setdefault("REDIS_URL", "redis://localhost:6379")
os.environ.setdefault("BREVO_API_KEY", "test")
os.environ.setdefault("BREVO_SMS_SENDER", "TestSender")
os.environ.setdefault("AR24_API_KEY", "test")
os.environ.setdefault("AR24_SENDER_EMAIL", "test@test.fr")
os.environ.setdefault("SECRET_KEY", "test")

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool
from fastapi.testclient import TestClient
from app.database import Base, get_db
from app.api.deps import get_session
import app.models  # noqa: F401 — registers all models with Base.metadata
from app.main import app


@pytest.fixture(scope="session")
def test_engine():
    engine = create_engine(
        "sqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(engine)
    yield engine
    Base.metadata.drop_all(engine)


@pytest.fixture
def db(test_engine):
    with Session(test_engine) as s:
        yield s


@pytest.fixture
def api_client(test_engine):
    def override():
        with Session(test_engine) as s:
            yield s
    app.dependency_overrides[get_session] = override
    yield TestClient(app)
    app.dependency_overrides.clear()
