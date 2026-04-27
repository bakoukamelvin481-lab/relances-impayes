import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool
from passlib.context import CryptContext
from app.main import app as fastapi_app
from app.database import Base, get_db
from app.api.deps import get_session
import app.config as cfg_module
import app.models  # noqa: F401 — register all models with Base.metadata
from app.models.pme import PME

pwd_context = CryptContext(schemes=["bcrypt"])

@pytest.fixture
def client(monkeypatch):
    engine = create_engine("sqlite:///:memory:")
    Base.metadata.create_all(engine)

    def override():
        with Session(engine) as s:
            yield s

    fastapi_app.dependency_overrides[get_db] = override
    monkeypatch.setattr(cfg_module.settings, "admin_email", "admin@test.fr")
    monkeypatch.setattr(cfg_module.settings, "admin_password_hash", pwd_context.hash("secret"))
    monkeypatch.setattr(cfg_module.settings, "secret_key", "testsecret")
    yield TestClient(fastapi_app)
    fastapi_app.dependency_overrides.clear()

def test_login_success(client):
    res = client.post("/auth/login", json={"email": "admin@test.fr", "password": "secret"})
    assert res.status_code == 200
    assert "access_token" in res.json()

def test_login_wrong_password(client):
    res = client.post("/auth/login", json={"email": "admin@test.fr", "password": "wrong"})
    assert res.status_code == 401

def test_login_wrong_email(client):
    res = client.post("/auth/login", json={"email": "other@test.fr", "password": "secret"})
    assert res.status_code == 401

def test_list_pmes(client):
    engine = create_engine(
        "sqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(engine)
    with Session(engine) as s:
        s.add(PME(nom="ACME SARL", email="acme@sarl.fr"))
        s.add(PME(nom="Dupont SAS", email="dupont@sas.fr"))
        s.commit()

    def override():
        with Session(engine) as sess:
            yield sess
    fastapi_app.dependency_overrides[get_db] = override
    fastapi_app.dependency_overrides[get_session] = override

    res = client.get("/pmes/")
    assert res.status_code == 200
    assert len(res.json()) == 2
    assert res.json()[0]["nom"] in ["ACME SARL", "Dupont SAS"]
