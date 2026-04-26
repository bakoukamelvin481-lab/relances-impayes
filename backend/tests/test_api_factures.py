import io
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool
from app.main import app
from app.database import Base, get_db

@pytest.fixture
def db_engine():
    engine = create_engine(
        "sqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(engine)
    yield engine
    Base.metadata.drop_all(engine)

@pytest.fixture
def client(db_engine):
    TestingSession = sessionmaker(bind=db_engine)

    def override_get_db():
        with TestingSession() as s:
            yield s

    app.dependency_overrides[get_db] = override_get_db
    yield TestClient(app)
    app.dependency_overrides.clear()

def test_import_csv(client):
    csv_content = (
        "numero,client_nom,client_email,montant,date_emission,date_echeance\n"
        "FAC-001,Client SA,client@sa.fr,1500.00,2026-01-01,2026-02-01\n"
        "FAC-002,Dupont SAS,dupont@sas.fr,800.00,2026-01-15,2026-02-15\n"
    )
    response = client.post(
        "/factures/import-csv",
        files={"file": ("factures.csv", io.BytesIO(csv_content.encode()), "text/csv")},
        data={"pme_id": 1},
    )
    assert response.status_code == 200
    data = response.json()
    assert data["imported"] == 2
    assert data["errors"] == []

def test_list_factures_impayes(client):
    response = client.get("/factures/impayes?pme_id=1")
    assert response.status_code == 200
    assert isinstance(response.json(), list)
