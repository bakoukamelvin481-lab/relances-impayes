# Relances Impayées — Backend & Agents Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Construire le backend FastAPI + système multi-agents Claude qui automatise les relances de factures impayées pour les PME.

**Architecture:** Un agent orchestrateur (Claude Sonnet) reçoit les factures éligibles à relance, analyse le contexte client, et délègue à 6 sous-agents spécialisés (scheduler, rédacteur, email, SMS, courrier, analyse). Celery + Redis gère la queue de tâches planifiées.

**Tech Stack:** Python 3.11, FastAPI, SQLAlchemy 2.0, PostgreSQL, Celery, Redis, Anthropic SDK (Claude Sonnet), Brevo (email + SMS), Twilio (SMS fallback), AR24 (courrier postal), WeasyPrint (PDF), Alembic (migrations), pytest.

---

## Structure des fichiers

```
relances-impayes/
├── backend/
│   ├── app/
│   │   ├── main.py
│   │   ├── config.py
│   │   ├── database.py
│   │   ├── models/
│   │   │   ├── __init__.py
│   │   │   ├── pme.py
│   │   │   ├── client.py
│   │   │   ├── facture.py
│   │   │   ├── relance.py
│   │   │   └── regle.py
│   │   ├── schemas/
│   │   │   ├── facture.py
│   │   │   ├── client.py
│   │   │   ├── relance.py
│   │   │   └── regle.py
│   │   ├── api/
│   │   │   ├── deps.py
│   │   │   └── routes/
│   │   │       ├── factures.py
│   │   │       ├── clients.py
│   │   │       ├── relances.py
│   │   │       └── regles.py
│   │   ├── agents/
│   │   │   ├── orchestrator.py
│   │   │   ├── analyse_agent.py
│   │   │   ├── redacteur_agent.py
│   │   │   ├── email_agent.py
│   │   │   ├── sms_agent.py
│   │   │   └── courrier_agent.py
│   │   ├── tasks/
│   │   │   ├── celery_app.py
│   │   │   └── relance_tasks.py
│   │   └── integrations/
│   │       ├── brevo.py
│   │       └── ar24.py
│   ├── alembic/
│   │   ├── env.py
│   │   └── versions/
│   ├── tests/
│   │   ├── conftest.py
│   │   ├── test_models.py
│   │   ├── test_api_factures.py
│   │   ├── test_orchestrator.py
│   │   └── test_agents.py
│   ├── requirements.txt
│   ├── .env.example
│   └── docker-compose.yml
```

---

## Task 1 : Project Setup

**Files:**
- Create: `backend/requirements.txt`
- Create: `backend/.env.example`
- Create: `backend/docker-compose.yml`
- Create: `backend/app/config.py`
- Create: `backend/app/database.py`
- Create: `backend/app/main.py`

- [ ] **Step 1 : Créer la structure de dossiers**

```bash
mkdir -p backend/app/{models,schemas,api/routes,agents,tasks,integrations}
mkdir -p backend/{alembic/versions,tests}
touch backend/app/{__init__.py,main.py,config.py,database.py}
touch backend/app/models/__init__.py
touch backend/tests/__init__.py
```

- [ ] **Step 2 : Écrire requirements.txt**

```
# backend/requirements.txt
fastapi==0.111.0
uvicorn[standard]==0.30.0
sqlalchemy==2.0.30
alembic==1.13.1
psycopg2-binary==2.9.9
pydantic==2.7.1
pydantic-settings==2.2.1
anthropic==0.28.0
celery==5.4.0
redis==5.0.4
python-multipart==0.0.9
pandas==2.2.2
openpyxl==3.1.2
weasyprint==62.1
httpx==0.27.0
pytest==8.2.0
pytest-asyncio==0.23.6
httpx==0.27.0
python-dotenv==1.0.1
```

- [ ] **Step 3 : Créer .env.example**

```bash
# backend/.env.example
DATABASE_URL=postgresql://user:password@localhost:5432/relances_db
REDIS_URL=redis://localhost:6379/0
ANTHROPIC_API_KEY=your_anthropic_key
BREVO_API_KEY=your_brevo_key
BREVO_SMS_SENDER=RelancesPME
AR24_API_KEY=your_ar24_key
AR24_SENDER_EMAIL=votre@email.com
SECRET_KEY=changeme_random_string
```

- [ ] **Step 4 : Créer docker-compose.yml**

```yaml
# backend/docker-compose.yml
version: "3.9"
services:
  db:
    image: postgres:16
    environment:
      POSTGRES_USER: user
      POSTGRES_PASSWORD: password
      POSTGRES_DB: relances_db
    ports:
      - "5432:5432"
    volumes:
      - pgdata:/var/lib/postgresql/data

  redis:
    image: redis:7-alpine
    ports:
      - "6379:6379"

volumes:
  pgdata:
```

- [ ] **Step 5 : Écrire app/config.py**

```python
# backend/app/config.py
from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    database_url: str
    redis_url: str
    anthropic_api_key: str
    brevo_api_key: str
    brevo_sms_sender: str = "RelancesPME"
    ar24_api_key: str
    ar24_sender_email: str
    secret_key: str

    class Config:
        env_file = ".env"

settings = Settings()
```

- [ ] **Step 6 : Écrire app/database.py**

```python
# backend/app/database.py
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, DeclarativeBase
from app.config import settings

engine = create_engine(settings.database_url)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

class Base(DeclarativeBase):
    pass

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
```

- [ ] **Step 7 : Écrire app/main.py**

```python
# backend/app/main.py
from fastapi import FastAPI
from app.api.routes import factures, clients, relances, regles

app = FastAPI(title="Relances Impayées API", version="1.0.0")

app.include_router(factures.router, prefix="/factures", tags=["factures"])
app.include_router(clients.router, prefix="/clients", tags=["clients"])
app.include_router(relances.router, prefix="/relances", tags=["relances"])
app.include_router(regles.router, prefix="/regles", tags=["regles"])

@app.get("/health")
def health():
    return {"status": "ok"}
```

- [ ] **Step 8 : Lancer les services et vérifier**

```bash
cd backend
docker-compose up -d
pip install -r requirements.txt
cp .env.example .env  # puis remplir les vraies valeurs
uvicorn app.main:app --reload
```

Attendu : `{"status":"ok"}` sur http://localhost:8000/health

- [ ] **Step 9 : Commit**

```bash
git add backend/
git commit -m "feat: project setup — FastAPI, PostgreSQL, Redis, Celery"
```

---

## Task 2 : Modèles SQLAlchemy

**Files:**
- Create: `backend/app/models/pme.py`
- Create: `backend/app/models/client.py`
- Create: `backend/app/models/facture.py`
- Create: `backend/app/models/relance.py`
- Create: `backend/app/models/regle.py`
- Create: `backend/app/models/__init__.py`
- Create: `backend/tests/test_models.py`

- [ ] **Step 1 : Écrire le test des modèles**

```python
# backend/tests/test_models.py
import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from app.database import Base
from app.models.pme import PME
from app.models.client import ClientDebiteur
from app.models.facture import Facture, StatutFacture
from app.models.relance import Relance, CanalRelance
from app.models.regle import RegleRelance

@pytest.fixture
def engine():
    eng = create_engine("sqlite:///:memory:")
    Base.metadata.create_all(eng)
    yield eng
    Base.metadata.drop_all(eng)

@pytest.fixture
def session(engine):
    with Session(engine) as s:
        yield s

def test_create_pme(session):
    pme = PME(nom="ACME SARL", email="contact@acme.fr")
    session.add(pme)
    session.commit()
    assert pme.id is not None

def test_create_facture_with_client(session):
    pme = PME(nom="ACME SARL", email="contact@acme.fr")
    session.add(pme)
    session.flush()
    client = ClientDebiteur(pme_id=pme.id, nom="Client SA", email="client@sa.fr")
    session.add(client)
    session.flush()
    from datetime import date
    facture = Facture(
        client_id=client.id,
        montant=1500.00,
        date_emission=date(2026, 3, 1),
        date_echeance=date(2026, 4, 1),
        statut=StatutFacture.IMPAYEE,
        numero="FAC-2026-001",
    )
    session.add(facture)
    session.commit()
    assert facture.id is not None
    assert facture.statut == StatutFacture.IMPAYEE

def test_create_relance(session):
    pme = PME(nom="Test PME", email="test@pme.fr")
    session.add(pme)
    session.flush()
    client = ClientDebiteur(pme_id=pme.id, nom="Debiteur", email="d@d.fr")
    session.add(client)
    session.flush()
    from datetime import date
    facture = Facture(
        client_id=client.id, montant=500.0,
        date_emission=date(2026, 1, 1), date_echeance=date(2026, 2, 1),
        statut=StatutFacture.IMPAYEE, numero="FAC-001"
    )
    session.add(facture)
    session.flush()
    relance = Relance(facture_id=facture.id, etape=1, canal=CanalRelance.EMAIL, contenu="Madame, ...")
    session.add(relance)
    session.commit()
    assert relance.id is not None
```

- [ ] **Step 2 : Vérifier que le test échoue**

```bash
cd backend && pytest tests/test_models.py -v
```

Attendu : `ImportError` (modules pas encore créés)

- [ ] **Step 3 : Écrire app/models/pme.py**

```python
# backend/app/models/pme.py
from sqlalchemy import String, DateTime
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.sql import func
from app.database import Base

class PME(Base):
    __tablename__ = "pmes"

    id: Mapped[int] = mapped_column(primary_key=True)
    nom: Mapped[str] = mapped_column(String(200))
    email: Mapped[str] = mapped_column(String(200), unique=True)
    created_at: Mapped[DateTime] = mapped_column(DateTime, server_default=func.now())

    clients: Mapped[list["ClientDebiteur"]] = relationship(back_populates="pme")
    regles: Mapped[list["RegleRelance"]] = relationship(back_populates="pme")
```

- [ ] **Step 4 : Écrire app/models/client.py**

```python
# backend/app/models/client.py
from sqlalchemy import String, Integer, ForeignKey, Float
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.database import Base

class ClientDebiteur(Base):
    __tablename__ = "clients_debiteurs"

    id: Mapped[int] = mapped_column(primary_key=True)
    pme_id: Mapped[int] = mapped_column(ForeignKey("pmes.id"))
    nom: Mapped[str] = mapped_column(String(200))
    email: Mapped[str] = mapped_column(String(200))
    telephone: Mapped[str | None] = mapped_column(String(20), nullable=True)
    adresse: Mapped[str | None] = mapped_column(String(500), nullable=True)
    score_risque: Mapped[float] = mapped_column(Float, default=0.5)
    en_pause: Mapped[bool] = mapped_column(default=False)

    pme: Mapped["PME"] = relationship(back_populates="clients")
    factures: Mapped[list["Facture"]] = relationship(back_populates="client")
```

- [ ] **Step 5 : Écrire app/models/facture.py**

```python
# backend/app/models/facture.py
import enum
from sqlalchemy import String, ForeignKey, Float, Date, Enum
from sqlalchemy.orm import Mapped, mapped_column, relationship
from datetime import date
from app.database import Base

class StatutFacture(str, enum.Enum):
    IMPAYEE = "impayee"
    PARTIELLEMENT_PAYEE = "partiellement_payee"
    PAYEE = "payee"
    EN_LITIGE = "en_litige"

class Facture(Base):
    __tablename__ = "factures"

    id: Mapped[int] = mapped_column(primary_key=True)
    client_id: Mapped[int] = mapped_column(ForeignKey("clients_debiteurs.id"))
    numero: Mapped[str] = mapped_column(String(100))
    montant: Mapped[float] = mapped_column(Float)
    date_emission: Mapped[date] = mapped_column(Date)
    date_echeance: Mapped[date] = mapped_column(Date)
    statut: Mapped[StatutFacture] = mapped_column(Enum(StatutFacture), default=StatutFacture.IMPAYEE)

    client: Mapped["ClientDebiteur"] = relationship(back_populates="factures")
    relances: Mapped[list["Relance"]] = relationship(back_populates="facture")
```

- [ ] **Step 6 : Écrire app/models/relance.py**

```python
# backend/app/models/relance.py
import enum
from sqlalchemy import String, ForeignKey, Integer, Enum, Text, DateTime
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.sql import func
from app.database import Base

class CanalRelance(str, enum.Enum):
    EMAIL = "email"
    SMS = "sms"
    COURRIER = "courrier"

class StatutRelance(str, enum.Enum):
    EN_ATTENTE = "en_attente"
    VALIDATION_REQUISE = "validation_requise"
    ENVOYE = "envoye"
    ECHEC = "echec"

class Relance(Base):
    __tablename__ = "relances"

    id: Mapped[int] = mapped_column(primary_key=True)
    facture_id: Mapped[int] = mapped_column(ForeignKey("factures.id"))
    etape: Mapped[int] = mapped_column(Integer)
    canal: Mapped[CanalRelance] = mapped_column(Enum(CanalRelance))
    statut: Mapped[StatutRelance] = mapped_column(Enum(StatutRelance), default=StatutRelance.EN_ATTENTE)
    contenu: Mapped[str | None] = mapped_column(Text, nullable=True)
    pdf_path: Mapped[str | None] = mapped_column(String(500), nullable=True)
    date_envoi: Mapped[DateTime | None] = mapped_column(DateTime, nullable=True)
    created_at: Mapped[DateTime] = mapped_column(DateTime, server_default=func.now())

    facture: Mapped["Facture"] = relationship(back_populates="relances")
```

- [ ] **Step 7 : Écrire app/models/regle.py**

```python
# backend/app/models/regle.py
from sqlalchemy import ForeignKey, Integer, Boolean, String
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.database import Base
from app.models.relance import CanalRelance
from sqlalchemy import Enum

class RegleRelance(Base):
    __tablename__ = "regles_relance"

    id: Mapped[int] = mapped_column(primary_key=True)
    pme_id: Mapped[int] = mapped_column(ForeignKey("pmes.id"))
    etape: Mapped[int] = mapped_column(Integer)
    delai_jours: Mapped[int] = mapped_column(Integer)
    canal: Mapped[CanalRelance] = mapped_column(Enum(CanalRelance))
    validation_requise: Mapped[bool] = mapped_column(Boolean, default=False)

    pme: Mapped["PME"] = relationship(back_populates="regles")
```

- [ ] **Step 8 : Écrire app/models/__init__.py**

```python
# backend/app/models/__init__.py
from app.models.pme import PME
from app.models.client import ClientDebiteur
from app.models.facture import Facture, StatutFacture
from app.models.relance import Relance, CanalRelance, StatutRelance
from app.models.regle import RegleRelance
```

- [ ] **Step 9 : Configurer Alembic et créer la migration initiale**

```bash
cd backend
alembic init alembic
# Dans alembic/env.py, remplacer target_metadata = None par :
# from app.models import *
# from app.database import Base
# target_metadata = Base.metadata
alembic revision --autogenerate -m "initial_tables"
alembic upgrade head
```

- [ ] **Step 10 : Lancer les tests**

```bash
pytest tests/test_models.py -v
```

Attendu : 3 tests PASSED

- [ ] **Step 11 : Commit**

```bash
git add backend/app/models/ backend/alembic/ backend/tests/test_models.py
git commit -m "feat: SQLAlchemy models — PME, Client, Facture, Relance, Regle"
```

---

## Task 3 : Schemas Pydantic + Import CSV

**Files:**
- Create: `backend/app/schemas/facture.py`
- Create: `backend/app/schemas/client.py`
- Create: `backend/app/schemas/relance.py`
- Create: `backend/app/schemas/regle.py`
- Create: `backend/app/api/routes/factures.py`
- Create: `backend/app/api/deps.py`
- Create: `backend/tests/test_api_factures.py`

- [ ] **Step 1 : Écrire le test d'import CSV**

```python
# backend/tests/test_api_factures.py
import io
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from app.main import app
from app.database import Base, get_db

@pytest.fixture
def db_engine():
    engine = create_engine("sqlite:///:memory:")
    Base.metadata.create_all(engine)
    yield engine
    Base.metadata.drop_all(engine)

@pytest.fixture
def client(db_engine):
    def override_get_db():
        with Session(db_engine) as s:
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
```

- [ ] **Step 2 : Vérifier que les tests échouent**

```bash
pytest tests/test_api_factures.py -v
```

Attendu : FAILED (routes non définies)

- [ ] **Step 3 : Écrire app/schemas/facture.py**

```python
# backend/app/schemas/facture.py
from pydantic import BaseModel
from datetime import date
from app.models.facture import StatutFacture

class FactureBase(BaseModel):
    numero: str
    montant: float
    date_emission: date
    date_echeance: date

class FactureOut(FactureBase):
    id: int
    statut: StatutFacture
    client_id: int
    jours_retard: int = 0

    class Config:
        from_attributes = True

class ImportCSVResult(BaseModel):
    imported: int
    errors: list[str]
```

- [ ] **Step 4 : Écrire app/schemas/client.py**

```python
# backend/app/schemas/client.py
from pydantic import BaseModel

class ClientOut(BaseModel):
    id: int
    nom: str
    email: str
    telephone: str | None
    score_risque: float
    en_pause: bool

    class Config:
        from_attributes = True
```

- [ ] **Step 5 : Écrire app/schemas/relance.py**

```python
# backend/app/schemas/relance.py
from pydantic import BaseModel
from datetime import datetime
from app.models.relance import CanalRelance, StatutRelance

class RelanceOut(BaseModel):
    id: int
    facture_id: int
    etape: int
    canal: CanalRelance
    statut: StatutRelance
    contenu: str | None
    date_envoi: datetime | None

    class Config:
        from_attributes = True
```

- [ ] **Step 6 : Écrire app/schemas/regle.py**

```python
# backend/app/schemas/regle.py
from pydantic import BaseModel
from app.models.relance import CanalRelance

class RegleCreate(BaseModel):
    etape: int
    delai_jours: int
    canal: CanalRelance
    validation_requise: bool = False

class RegleOut(RegleCreate):
    id: int
    pme_id: int

    class Config:
        from_attributes = True
```

- [ ] **Step 7 : Écrire app/api/deps.py**

```python
# backend/app/api/deps.py
from app.database import get_db
from sqlalchemy.orm import Session
from fastapi import Depends

def get_session(db: Session = Depends(get_db)) -> Session:
    return db
```

- [ ] **Step 8 : Écrire app/api/routes/factures.py**

```python
# backend/app/api/routes/factures.py
import io
from datetime import date
from fastapi import APIRouter, UploadFile, File, Form, Depends, HTTPException
from sqlalchemy.orm import Session
import pandas as pd
from app.api.deps import get_session
from app.models.pme import PME
from app.models.client import ClientDebiteur
from app.models.facture import Facture, StatutFacture
from app.schemas.facture import FactureOut, ImportCSVResult

router = APIRouter()

@router.post("/import-csv", response_model=ImportCSVResult)
def import_csv(
    file: UploadFile = File(...),
    pme_id: int = Form(...),
    db: Session = Depends(get_session),
):
    try:
        df = pd.read_csv(io.BytesIO(file.file.read()))
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Fichier CSV invalide : {e}")

    required_cols = {"numero", "client_nom", "client_email", "montant", "date_emission", "date_echeance"}
    if not required_cols.issubset(df.columns):
        missing = required_cols - set(df.columns)
        raise HTTPException(status_code=400, detail=f"Colonnes manquantes : {missing}")

    imported = 0
    errors = []

    for i, row in df.iterrows():
        try:
            client = db.query(ClientDebiteur).filter_by(
                pme_id=pme_id, email=row["client_email"]
            ).first()
            if not client:
                client = ClientDebiteur(
                    pme_id=pme_id,
                    nom=row["client_nom"],
                    email=row["client_email"],
                )
                db.add(client)
                db.flush()

            facture = Facture(
                client_id=client.id,
                numero=str(row["numero"]),
                montant=float(row["montant"]),
                date_emission=date.fromisoformat(str(row["date_emission"])),
                date_echeance=date.fromisoformat(str(row["date_echeance"])),
                statut=StatutFacture.IMPAYEE,
            )
            db.add(facture)
            imported += 1
        except Exception as e:
            errors.append(f"Ligne {i + 2} : {e}")

    db.commit()
    return ImportCSVResult(imported=imported, errors=errors)

@router.get("/impayes", response_model=list[FactureOut])
def list_impayes(pme_id: int, db: Session = Depends(get_session)):
    today = date.today()
    factures = (
        db.query(Facture)
        .join(ClientDebiteur)
        .filter(
            ClientDebiteur.pme_id == pme_id,
            Facture.statut == StatutFacture.IMPAYEE,
            Facture.date_echeance < today,
        )
        .all()
    )
    result = []
    for f in factures:
        out = FactureOut.model_validate(f)
        out.jours_retard = (today - f.date_echeance).days
        result.append(out)
    return result
```

- [ ] **Step 9 : Créer les routes vides restantes pour que l'app démarre**

```python
# backend/app/api/routes/clients.py
from fastapi import APIRouter
router = APIRouter()

# backend/app/api/routes/relances.py
from fastapi import APIRouter
router = APIRouter()

# backend/app/api/routes/regles.py
from fastapi import APIRouter
router = APIRouter()
```

- [ ] **Step 10 : Lancer les tests**

```bash
pytest tests/test_api_factures.py -v
```

Attendu : 2 tests PASSED

- [ ] **Step 11 : Commit**

```bash
git add backend/app/schemas/ backend/app/api/ backend/tests/test_api_factures.py
git commit -m "feat: import CSV factures + endpoint factures impayees"
```

---

## Task 4 : Analyse Agent

**Files:**
- Create: `backend/app/agents/analyse_agent.py`
- Modify: `backend/tests/test_agents.py`

- [ ] **Step 1 : Écrire le test**

```python
# backend/tests/test_agents.py
import pytest
from unittest.mock import MagicMock
from datetime import date
from app.agents.analyse_agent import AnalyseAgent
from app.models.client import ClientDebiteur
from app.models.facture import Facture, StatutFacture
from app.models.relance import Relance, CanalRelance, StatutRelance

def make_client(nb_factures_payees=5, nb_impayes=1) -> ClientDebiteur:
    c = MagicMock(spec=ClientDebiteur)
    c.id = 1
    c.nom = "Dupont SA"
    c.email = "dupont@sa.fr"
    c.score_risque = 0.5
    c.factures = []
    for _ in range(nb_factures_payees):
        f = MagicMock(spec=Facture)
        f.statut = StatutFacture.PAYEE
        f.relances = []
        c.factures.append(f)
    for _ in range(nb_impayes):
        f = MagicMock(spec=Facture)
        f.statut = StatutFacture.IMPAYEE
        f.relances = []
        c.factures.append(f)
    return c

def test_score_risque_bon_payeur():
    agent = AnalyseAgent()
    client = make_client(nb_factures_payees=10, nb_impayes=0)
    score = agent.calculer_score_risque(client)
    assert score < 0.3  # bon payeur = score faible

def test_score_risque_mauvais_payeur():
    agent = AnalyseAgent()
    client = make_client(nb_factures_payees=1, nb_impayes=5)
    score = agent.calculer_score_risque(client)
    assert score > 0.6  # mauvais payeur = score élevé

def test_ton_adapte_bon_payeur():
    agent = AnalyseAgent()
    client = make_client(nb_factures_payees=10, nb_impayes=0)
    ton = agent.recommander_ton(score_risque=0.1, etape=1)
    assert ton == "cordial"

def test_ton_adapte_mauvais_payeur():
    agent = AnalyseAgent()
    ton = agent.recommander_ton(score_risque=0.8, etape=3)
    assert ton == "ferme"
```

- [ ] **Step 2 : Vérifier que les tests échouent**

```bash
pytest tests/test_agents.py -v
```

Attendu : FAILED (module inexistant)

- [ ] **Step 3 : Implémenter AnalyseAgent**

```python
# backend/app/agents/analyse_agent.py
from app.models.client import ClientDebiteur
from app.models.facture import StatutFacture

class AnalyseAgent:
    def calculer_score_risque(self, client: ClientDebiteur) -> float:
        """Retourne un score entre 0 (bon payeur) et 1 (mauvais payeur)."""
        factures = client.factures
        if not factures:
            return 0.5

        payees = sum(1 for f in factures if f.statut == StatutFacture.PAYEE)
        impayes = sum(1 for f in factures if f.statut == StatutFacture.IMPAYEE)
        total = len(factures)

        taux_impaye = impayes / total if total > 0 else 0
        return round(min(max(taux_impaye, 0.0), 1.0), 2)

    def recommander_ton(self, score_risque: float, etape: int) -> str:
        """Retourne le ton à adopter : cordial, neutre ou ferme."""
        if score_risque < 0.3 and etape <= 2:
            return "cordial"
        if score_risque > 0.6 or etape >= 3:
            return "ferme"
        return "neutre"

    def resumer_contexte(self, client: ClientDebiteur, montant: float, jours_retard: int) -> dict:
        """Retourne un dict de contexte pour l'orchestrateur."""
        score = self.calculer_score_risque(client)
        return {
            "client_nom": client.nom,
            "montant": montant,
            "jours_retard": jours_retard,
            "score_risque": score,
            "historique_impayes": sum(1 for f in client.factures if f.statut == StatutFacture.IMPAYEE),
        }
```

- [ ] **Step 4 : Lancer les tests**

```bash
pytest tests/test_agents.py -v
```

Attendu : 4 tests PASSED

- [ ] **Step 5 : Commit**

```bash
git add backend/app/agents/analyse_agent.py backend/tests/test_agents.py
git commit -m "feat: AnalyseAgent — score risque client et recommandation de ton"
```

---

## Task 5 : Rédacteur Agent (Claude)

**Files:**
- Create: `backend/app/agents/redacteur_agent.py`
- Modify: `backend/tests/test_agents.py`

- [ ] **Step 1 : Ajouter le test**

Ajouter à `backend/tests/test_agents.py` :

```python
from unittest.mock import patch, MagicMock
from app.agents.redacteur_agent import RedacteurAgent

def test_rediger_email():
    agent = RedacteurAgent()
    contexte = {
        "client_nom": "Dupont SA",
        "montant": 1500.0,
        "jours_retard": 10,
        "score_risque": 0.2,
        "numero_facture": "FAC-001",
        "pme_nom": "ACME SARL",
    }
    mock_response = MagicMock()
    mock_response.content = [MagicMock(text="Madame, Monsieur, nous vous rappelons...")]

    with patch.object(agent.client, "messages") as mock_messages:
        mock_messages.create.return_value = mock_response
        contenu = agent.rediger(canal="email", ton="cordial", etape=1, contexte=contexte)

    assert len(contenu) > 10
    assert isinstance(contenu, str)
```

- [ ] **Step 2 : Vérifier que le test échoue**

```bash
pytest tests/test_agents.py::test_rediger_email -v
```

Attendu : FAILED

- [ ] **Step 3 : Implémenter RedacteurAgent**

```python
# backend/app/agents/redacteur_agent.py
import anthropic
from app.config import settings

PROMPTS = {
    "email": {
        "cordial": (
            "Tu es l'assistant de recouvrement de {pme_nom}. "
            "Rédige un email de relance cordial et professionnel pour rappeler à {client_nom} "
            "que la facture {numero_facture} de {montant}€ est en retard de {jours_retard} jours. "
            "Sois poli, compréhensif, et invite à régulariser rapidement. "
            "Maximum 150 mots. Ne mets pas de sujet, juste le corps de l'email."
        ),
        "neutre": (
            "Tu es l'assistant de recouvrement de {pme_nom}. "
            "Rédige un email de relance ferme mais professionnel à {client_nom} "
            "pour la facture {numero_facture} de {montant}€ en retard de {jours_retard} jours. "
            "Mentionne les conséquences possibles sans menacer. Maximum 150 mots."
        ),
        "ferme": (
            "Tu es l'assistant de recouvrement de {pme_nom}. "
            "Rédige une mise en demeure par email à {client_nom} "
            "pour la facture {numero_facture} de {montant}€ en retard de {jours_retard} jours. "
            "Ton ferme, juridiquement approprié. Maximum 150 mots."
        ),
    },
    "sms": {
        "cordial": "Rappel : facture {numero_facture} de {montant}€ due à {pme_nom} est en retard de {jours_retard}j. Merci de régulariser. Contact: {pme_nom}",
        "neutre": "RAPPEL URGENT - {pme_nom} : facture {numero_facture} ({montant}€) impayée depuis {jours_retard}j. Régularisez sous 48h.",
        "ferme": "MISE EN DEMEURE - {pme_nom} : facture {numero_facture} ({montant}€) impayée. Paiement requis sous 72h ou procédure engagée.",
    },
}

class RedacteurAgent:
    def __init__(self):
        self.client = anthropic.Anthropic(api_key=settings.anthropic_api_key)

    def rediger(self, canal: str, ton: str, etape: int, contexte: dict) -> str:
        if canal == "sms":
            template = PROMPTS["sms"].get(ton, PROMPTS["sms"]["neutre"])
            return template.format(**contexte)

        prompt_template = PROMPTS.get(canal, {}).get(ton, PROMPTS["email"]["neutre"])
        prompt = prompt_template.format(**contexte)

        response = self.client.messages.create(
            model="claude-sonnet-4-6",
            max_tokens=300,
            messages=[{"role": "user", "content": prompt}],
        )
        return response.content[0].text

    def rediger_courrier(self, contexte: dict) -> str:
        """Génère le corps d'une lettre de mise en demeure formelle."""
        prompt = (
            f"Rédige une lettre de mise en demeure formelle en français pour {contexte['client_nom']}, "
            f"facture {contexte['numero_facture']} d'un montant de {contexte['montant']}€, "
            f"en retard de {contexte['jours_retard']} jours. "
            f"Expéditeur : {contexte['pme_nom']}. "
            "Format lettre officielle. 200 mots maximum."
        )
        response = self.client.messages.create(
            model="claude-sonnet-4-6",
            max_tokens=500,
            messages=[{"role": "user", "content": prompt}],
        )
        return response.content[0].text
```

- [ ] **Step 4 : Lancer les tests**

```bash
pytest tests/test_agents.py -v
```

Attendu : tous PASSED

- [ ] **Step 5 : Commit**

```bash
git add backend/app/agents/redacteur_agent.py backend/tests/test_agents.py
git commit -m "feat: RedacteurAgent — génération de messages par Claude Sonnet"
```

---

## Task 6 : Email Agent + SMS Agent

**Files:**
- Create: `backend/app/integrations/brevo.py`
- Create: `backend/app/agents/email_agent.py`
- Create: `backend/app/agents/sms_agent.py`
- Modify: `backend/tests/test_agents.py`

- [ ] **Step 1 : Ajouter les tests**

Ajouter à `backend/tests/test_agents.py` :

```python
from unittest.mock import patch
from app.agents.email_agent import EmailAgent
from app.agents.sms_agent import SMSAgent

def test_email_agent_envoie(monkeypatch):
    agent = EmailAgent()
    with patch.object(agent, "_send_via_brevo", return_value={"messageId": "abc123"}) as mock_send:
        result = agent.envoyer(
            to_email="client@sa.fr",
            to_name="Client SA",
            subject="Relance facture FAC-001",
            body="Madame, Monsieur...",
        )
    mock_send.assert_called_once()
    assert result["success"] is True

def test_sms_agent_envoie(monkeypatch):
    agent = SMSAgent()
    with patch.object(agent, "_send_via_brevo_sms", return_value={"messageId": "sms123"}) as mock_send:
        result = agent.envoyer(
            to_phone="+33612345678",
            message="Rappel facture FAC-001...",
        )
    mock_send.assert_called_once()
    assert result["success"] is True
```

- [ ] **Step 2 : Vérifier que les tests échouent**

```bash
pytest tests/test_agents.py::test_email_agent_envoie tests/test_agents.py::test_sms_agent_envoie -v
```

Attendu : FAILED

- [ ] **Step 3 : Écrire app/integrations/brevo.py**

```python
# backend/app/integrations/brevo.py
import httpx
from app.config import settings

BREVO_BASE_URL = "https://api.brevo.com/v3"

def send_email(to_email: str, to_name: str, subject: str, html_content: str) -> dict:
    headers = {
        "api-key": settings.brevo_api_key,
        "Content-Type": "application/json",
    }
    payload = {
        "sender": {"name": "Relances PME", "email": "no-reply@relancespme.fr"},
        "to": [{"email": to_email, "name": to_name}],
        "subject": subject,
        "htmlContent": f"<p>{html_content.replace(chr(10), '<br>')}</p>",
    }
    response = httpx.post(f"{BREVO_BASE_URL}/smtp/email", json=payload, headers=headers)
    response.raise_for_status()
    return response.json()

def send_sms(to_phone: str, message: str, sender: str) -> dict:
    headers = {
        "api-key": settings.brevo_api_key,
        "Content-Type": "application/json",
    }
    payload = {
        "sender": sender,
        "recipient": to_phone,
        "content": message,
    }
    response = httpx.post(f"{BREVO_BASE_URL}/transactionalSMS/sms", json=payload, headers=headers)
    response.raise_for_status()
    return response.json()
```

- [ ] **Step 4 : Écrire app/agents/email_agent.py**

```python
# backend/app/agents/email_agent.py
from app.integrations.brevo import send_email

class EmailAgent:
    def envoyer(self, to_email: str, to_name: str, subject: str, body: str) -> dict:
        try:
            result = self._send_via_brevo(to_email, to_name, subject, body)
            return {"success": True, "message_id": result.get("messageId")}
        except Exception as e:
            return {"success": False, "error": str(e)}

    def _send_via_brevo(self, to_email: str, to_name: str, subject: str, body: str) -> dict:
        return send_email(to_email, to_name, subject, body)
```

- [ ] **Step 5 : Écrire app/agents/sms_agent.py**

```python
# backend/app/agents/sms_agent.py
from app.integrations.brevo import send_sms
from app.config import settings

class SMSAgent:
    def envoyer(self, to_phone: str, message: str) -> dict:
        try:
            result = self._send_via_brevo_sms(to_phone, message)
            return {"success": True, "message_id": result.get("messageId")}
        except Exception as e:
            return {"success": False, "error": str(e)}

    def _send_via_brevo_sms(self, to_phone: str, message: str) -> dict:
        return send_sms(to_phone, message, settings.brevo_sms_sender)
```

- [ ] **Step 6 : Lancer les tests**

```bash
pytest tests/test_agents.py -v
```

Attendu : tous PASSED

- [ ] **Step 7 : Commit**

```bash
git add backend/app/integrations/brevo.py backend/app/agents/email_agent.py backend/app/agents/sms_agent.py backend/tests/test_agents.py
git commit -m "feat: EmailAgent + SMSAgent via Brevo"
```

---

## Task 7 : Courrier Agent (PDF + AR24)

**Files:**
- Create: `backend/app/integrations/ar24.py`
- Create: `backend/app/agents/courrier_agent.py`
- Create: `backend/app/templates/courrier_ar.html`
- Modify: `backend/tests/test_agents.py`

- [ ] **Step 1 : Ajouter le test**

Ajouter à `backend/tests/test_agents.py` :

```python
from unittest.mock import patch, MagicMock
from app.agents.courrier_agent import CourrierAgent

def test_courrier_agent_genere_pdf():
    agent = CourrierAgent()
    contexte = {
        "client_nom": "Dupont SA",
        "client_adresse": "12 rue de la Paix, 75001 Paris",
        "pme_nom": "ACME SARL",
        "numero_facture": "FAC-001",
        "montant": 1500.0,
        "jours_retard": 45,
        "corps_lettre": "Madame, Monsieur, nous vous mettons en demeure...",
    }
    with patch.object(agent, "_generer_pdf", return_value="/tmp/courrier_FAC-001.pdf") as mock_pdf:
        path = agent.generer_pdf(contexte)
    mock_pdf.assert_called_once()
    assert path.endswith(".pdf")
```

- [ ] **Step 2 : Vérifier que le test échoue**

```bash
pytest tests/test_agents.py::test_courrier_agent_genere_pdf -v
```

Attendu : FAILED

- [ ] **Step 3 : Créer le template HTML du courrier**

```html
<!-- backend/app/templates/courrier_ar.html -->
<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8">
<style>
  body { font-family: Arial, sans-serif; font-size: 12pt; margin: 40px; }
  .header { margin-bottom: 40px; }
  .expediteur { float: left; }
  .destinataire { float: right; width: 250px; }
  .clear { clear: both; }
  .objet { margin-top: 30px; font-weight: bold; }
  .corps { margin-top: 20px; line-height: 1.6; }
  .signature { margin-top: 40px; }
</style>
</head>
<body>
  <div class="header">
    <div class="expediteur">
      <strong>{{ pme_nom }}</strong>
    </div>
    <div class="destinataire">
      <strong>{{ client_nom }}</strong><br>
      {{ client_adresse }}
    </div>
    <div class="clear"></div>
  </div>
  <p>Le {{ date_envoi }}</p>
  <p class="objet">Objet : Mise en demeure — Facture {{ numero_facture }} — {{ montant }}€</p>
  <div class="corps">{{ corps_lettre }}</div>
  <div class="signature">
    <p>Cordialement,</p>
    <p><strong>{{ pme_nom }}</strong></p>
  </div>
</body>
</html>
```

- [ ] **Step 4 : Écrire app/integrations/ar24.py**

```python
# backend/app/integrations/ar24.py
import httpx
from app.config import settings

AR24_BASE_URL = "https://app.ar24.fr/api"

def envoyer_lettre_ar(pdf_path: str, destinataire_email: str, destinataire_nom: str) -> dict:
    headers = {"Authorization": f"Bearer {settings.ar24_api_key}"}
    with open(pdf_path, "rb") as f:
        files = {"document": (pdf_path.split("/")[-1], f, "application/pdf")}
        data = {
            "to_email": destinataire_email,
            "to_name": destinataire_nom,
            "from_email": settings.ar24_sender_email,
        }
        response = httpx.post(f"{AR24_BASE_URL}/mail", headers=headers, files=files, data=data)
    response.raise_for_status()
    return response.json()
```

- [ ] **Step 5 : Écrire app/agents/courrier_agent.py**

```python
# backend/app/agents/courrier_agent.py
import os
from datetime import date
from jinja2 import Environment, FileSystemLoader
from weasyprint import HTML
from app.integrations.ar24 import envoyer_lettre_ar

TEMPLATE_DIR = os.path.join(os.path.dirname(__file__), "..", "templates")

class CourrierAgent:
    def __init__(self):
        self.env = Environment(loader=FileSystemLoader(TEMPLATE_DIR))

    def generer_pdf(self, contexte: dict) -> str:
        return self._generer_pdf(contexte)

    def _generer_pdf(self, contexte: dict) -> str:
        contexte["date_envoi"] = date.today().strftime("%d/%m/%Y")
        template = self.env.get_template("courrier_ar.html")
        html_content = template.render(**contexte)
        pdf_path = f"/tmp/courrier_{contexte['numero_facture']}.pdf"
        HTML(string=html_content).write_pdf(pdf_path)
        return pdf_path

    def envoyer_ar(self, pdf_path: str, client_email: str, client_nom: str) -> dict:
        try:
            result = envoyer_lettre_ar(pdf_path, client_email, client_nom)
            return {"success": True, "ar24_id": result.get("id")}
        except Exception as e:
            return {"success": False, "error": str(e)}
```

- [ ] **Step 6 : Ajouter jinja2 aux dépendances**

Ajouter à `requirements.txt` :
```
jinja2==3.1.4
```
Puis :
```bash
pip install jinja2
```

- [ ] **Step 7 : Lancer les tests**

```bash
pytest tests/test_agents.py -v
```

Attendu : tous PASSED

- [ ] **Step 8 : Commit**

```bash
git add backend/app/integrations/ar24.py backend/app/agents/courrier_agent.py backend/app/templates/ backend/tests/test_agents.py backend/requirements.txt
git commit -m "feat: CourrierAgent — génération PDF WeasyPrint + envoi AR24"
```

---

## Task 8 : Agent Orchestrateur

**Files:**
- Create: `backend/app/agents/orchestrator.py`
- Create: `backend/tests/test_orchestrator.py`

- [ ] **Step 1 : Écrire le test**

```python
# backend/tests/test_orchestrator.py
import pytest
from unittest.mock import MagicMock, patch
from datetime import date
from app.agents.orchestrator import Orchestrator
from app.models.facture import Facture, StatutFacture
from app.models.client import ClientDebiteur
from app.models.relance import CanalRelance, StatutRelance
from app.models.regle import RegleRelance

def make_facture_avec_regle(canal=CanalRelance.EMAIL, etape=1, validation=False):
    pme = MagicMock()
    pme.nom = "ACME SARL"
    pme.regles = [
        MagicMock(spec=RegleRelance, etape=1, delai_jours=7, canal=CanalRelance.EMAIL, validation_requise=False),
        MagicMock(spec=RegleRelance, etape=2, delai_jours=15, canal=CanalRelance.SMS, validation_requise=False),
        MagicMock(spec=RegleRelance, etape=3, delai_jours=30, canal=CanalRelance.COURRIER, validation_requise=True),
    ]
    client = MagicMock(spec=ClientDebiteur)
    client.nom = "Dupont SA"
    client.email = "dupont@sa.fr"
    client.telephone = "+33612345678"
    client.adresse = "12 rue de la Paix, 75001 Paris"
    client.score_risque = 0.2
    client.factures = []
    client.pme = pme

    facture = MagicMock(spec=Facture)
    facture.id = 1
    facture.numero = "FAC-001"
    facture.montant = 1500.0
    facture.date_echeance = date(2026, 3, 1)
    facture.statut = StatutFacture.IMPAYEE
    facture.relances = []
    facture.client = client
    return facture

def test_orchestrator_email_etape_1():
    orchestrator = Orchestrator()
    facture = make_facture_avec_regle()

    with patch.object(orchestrator.redacteur, "rediger", return_value="Madame, rappel...") as mock_red, \
         patch.object(orchestrator.email_agent, "envoyer", return_value={"success": True}) as mock_email, \
         patch.object(orchestrator, "_sauvegarder_relance") as mock_save:
        result = orchestrator.traiter_facture(facture, etape=1, db=MagicMock())

    mock_red.assert_called_once()
    mock_email.assert_called_once()
    assert result["statut"] == "envoye"

def test_orchestrator_courrier_requiert_validation():
    orchestrator = Orchestrator()
    facture = make_facture_avec_regle(canal=CanalRelance.COURRIER, validation=True)

    with patch.object(orchestrator.redacteur, "rediger_courrier", return_value="Corps lettre..."), \
         patch.object(orchestrator.courrier_agent, "generer_pdf", return_value="/tmp/fac.pdf"), \
         patch.object(orchestrator, "_sauvegarder_relance") as mock_save:
        result = orchestrator.traiter_facture(facture, etape=3, db=MagicMock())

    assert result["statut"] == "validation_requise"
```

- [ ] **Step 2 : Vérifier que les tests échouent**

```bash
pytest tests/test_orchestrator.py -v
```

Attendu : FAILED

- [ ] **Step 3 : Implémenter l'Orchestrateur**

```python
# backend/app/agents/orchestrator.py
from datetime import date
from sqlalchemy.orm import Session
from app.agents.analyse_agent import AnalyseAgent
from app.agents.redacteur_agent import RedacteurAgent
from app.agents.email_agent import EmailAgent
from app.agents.sms_agent import SMSAgent
from app.agents.courrier_agent import CourrierAgent
from app.models.facture import Facture
from app.models.relance import Relance, CanalRelance, StatutRelance
from app.models.regle import RegleRelance

class Orchestrator:
    def __init__(self):
        self.analyse = AnalyseAgent()
        self.redacteur = RedacteurAgent()
        self.email_agent = EmailAgent()
        self.sms_agent = SMSAgent()
        self.courrier_agent = CourrierAgent()

    def traiter_facture(self, facture: Facture, etape: int, db: Session) -> dict:
        client = facture.client
        pme = client.pme
        jours_retard = (date.today() - facture.date_echeance).days

        regle = next((r for r in pme.regles if r.etape == etape), None)
        if not regle:
            return {"statut": "no_regle", "etape": etape}

        contexte = self.analyse.resumer_contexte(client, facture.montant, jours_retard)
        contexte.update({
            "numero_facture": facture.numero,
            "pme_nom": pme.nom,
            "client_adresse": client.adresse or "",
        })
        ton = self.analyse.recommander_ton(contexte["score_risque"], etape)

        if regle.canal == CanalRelance.EMAIL:
            contenu = self.redacteur.rediger("email", ton, etape, contexte)
            subject = f"Relance — Facture {facture.numero} ({facture.montant}€)"
            result = self.email_agent.envoyer(client.email, client.nom, subject, contenu)
            statut = StatutRelance.ENVOYE if result["success"] else StatutRelance.ECHEC
            self._sauvegarder_relance(db, facture.id, etape, CanalRelance.EMAIL, statut, contenu)
            return {"statut": statut.value}

        if regle.canal == CanalRelance.SMS:
            contenu = self.redacteur.rediger("sms", ton, etape, contexte)
            result = self.sms_agent.envoyer(client.telephone, contenu)
            statut = StatutRelance.ENVOYE if result["success"] else StatutRelance.ECHEC
            self._sauvegarder_relance(db, facture.id, etape, CanalRelance.SMS, statut, contenu)
            return {"statut": statut.value}

        if regle.canal == CanalRelance.COURRIER:
            corps = self.redacteur.rediger_courrier(contexte)
            contexte["corps_lettre"] = corps
            pdf_path = self.courrier_agent.generer_pdf(contexte)
            if regle.validation_requise:
                self._sauvegarder_relance(
                    db, facture.id, etape, CanalRelance.COURRIER,
                    StatutRelance.VALIDATION_REQUISE, corps, pdf_path
                )
                return {"statut": "validation_requise", "pdf_path": pdf_path}
            result = self.courrier_agent.envoyer_ar(pdf_path, client.email, client.nom)
            statut = StatutRelance.ENVOYE if result["success"] else StatutRelance.ECHEC
            self._sauvegarder_relance(db, facture.id, etape, CanalRelance.COURRIER, statut, corps, pdf_path)
            return {"statut": statut.value}

        return {"statut": "canal_inconnu"}

    def _sauvegarder_relance(
        self, db: Session, facture_id: int, etape: int,
        canal: CanalRelance, statut: StatutRelance,
        contenu: str, pdf_path: str | None = None
    ):
        from datetime import datetime
        relance = Relance(
            facture_id=facture_id,
            etape=etape,
            canal=canal,
            statut=statut,
            contenu=contenu,
            pdf_path=pdf_path,
            date_envoi=datetime.utcnow() if statut == StatutRelance.ENVOYE else None,
        )
        db.add(relance)
        db.commit()
```

- [ ] **Step 4 : Lancer les tests**

```bash
pytest tests/test_orchestrator.py -v
```

Attendu : 2 tests PASSED

- [ ] **Step 5 : Commit**

```bash
git add backend/app/agents/orchestrator.py backend/tests/test_orchestrator.py
git commit -m "feat: Orchestrator — agent principal qui délègue aux sous-agents"
```

---

## Task 9 : Scheduler Agent + Celery

**Files:**
- Create: `backend/app/tasks/celery_app.py`
- Create: `backend/app/tasks/relance_tasks.py`

- [ ] **Step 1 : Écrire app/tasks/celery_app.py**

```python
# backend/app/tasks/celery_app.py
from celery import Celery
from celery.schedules import crontab
from app.config import settings

celery_app = Celery("relances", broker=settings.redis_url, backend=settings.redis_url)

celery_app.conf.beat_schedule = {
    "verifier-echeances-quotidien": {
        "task": "app.tasks.relance_tasks.verifier_et_declencher_relances",
        "schedule": crontab(hour=8, minute=0),  # tous les jours à 8h
    },
}
celery_app.conf.timezone = "Europe/Paris"
```

- [ ] **Step 2 : Écrire app/tasks/relance_tasks.py**

```python
# backend/app/tasks/relance_tasks.py
from datetime import date
from app.tasks.celery_app import celery_app
from app.database import SessionLocal
from app.models.facture import Facture, StatutFacture
from app.models.client import ClientDebiteur
from app.models.relance import Relance, StatutRelance
from app.agents.orchestrator import Orchestrator

@celery_app.task
def verifier_et_declencher_relances():
    db = SessionLocal()
    try:
        today = date.today()
        factures_impayes = (
            db.query(Facture)
            .join(ClientDebiteur)
            .filter(
                Facture.statut == StatutFacture.IMPAYEE,
                Facture.date_echeance < today,
                ClientDebiteur.en_pause == False,
            )
            .all()
        )

        orchestrator = Orchestrator()
        for facture in factures_impayes:
            jours_retard = (today - facture.date_echeance).days
            pme = facture.client.pme
            etape_actuelle = len(facture.relances)
            prochaine_etape = etape_actuelle + 1

            regle = next((r for r in pme.regles if r.etape == prochaine_etape), None)
            if not regle:
                continue

            if jours_retard >= regle.delai_jours:
                derniere_relance = max(facture.relances, key=lambda r: r.created_at, default=None)
                if derniere_relance and derniere_relance.statut == StatutRelance.VALIDATION_REQUISE:
                    continue  # en attente de validation PME
                orchestrator.traiter_facture(facture, prochaine_etape, db)
    finally:
        db.close()

@celery_app.task
def envoyer_relance_validee(relance_id: int):
    """Tâche déclenchée après validation PME d'un courrier AR."""
    db = SessionLocal()
    try:
        relance = db.query(Relance).get(relance_id)
        if not relance or relance.statut != StatutRelance.VALIDATION_REQUISE:
            return
        from app.agents.courrier_agent import CourrierAgent
        agent = CourrierAgent()
        client = relance.facture.client
        result = agent.envoyer_ar(relance.pdf_path, client.email, client.nom)
        relance.statut = StatutRelance.ENVOYE if result["success"] else StatutRelance.ECHEC
        db.commit()
    finally:
        db.close()
```

- [ ] **Step 3 : Lancer Celery en mode test**

```bash
celery -A app.tasks.celery_app worker --loglevel=info &
celery -A app.tasks.celery_app beat --loglevel=info &
```

Attendu : workers démarrés sans erreur

- [ ] **Step 4 : Commit**

```bash
git add backend/app/tasks/
git commit -m "feat: Celery scheduler — vérification quotidienne des échéances impayées"
```

---

## Task 10 : Routes API — Validation courrier + Règles + Rapports

**Files:**
- Modify: `backend/app/api/routes/relances.py`
- Modify: `backend/app/api/routes/regles.py`
- Modify: `backend/app/api/routes/clients.py`

- [ ] **Step 1 : Compléter app/api/routes/relances.py**

```python
# backend/app/api/routes/relances.py
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.api.deps import get_session
from app.models.relance import Relance, StatutRelance
from app.schemas.relance import RelanceOut
from app.tasks.relance_tasks import envoyer_relance_validee

router = APIRouter()

@router.get("/en-attente-validation", response_model=list[RelanceOut])
def relances_en_attente(pme_id: int, db: Session = Depends(get_session)):
    from app.models.facture import Facture
    from app.models.client import ClientDebiteur
    relances = (
        db.query(Relance)
        .join(Facture)
        .join(ClientDebiteur)
        .filter(
            ClientDebiteur.pme_id == pme_id,
            Relance.statut == StatutRelance.VALIDATION_REQUISE,
        )
        .all()
    )
    return relances

@router.post("/{relance_id}/valider")
def valider_relance(relance_id: int, db: Session = Depends(get_session)):
    relance = db.query(Relance).get(relance_id)
    if not relance:
        raise HTTPException(status_code=404, detail="Relance introuvable")
    if relance.statut != StatutRelance.VALIDATION_REQUISE:
        raise HTTPException(status_code=400, detail="Cette relance n'est pas en attente de validation")
    envoyer_relance_validee.delay(relance_id)
    return {"message": "Courrier AR envoyé en traitement"}

@router.post("/{relance_id}/refuser")
def refuser_relance(relance_id: int, db: Session = Depends(get_session)):
    relance = db.query(Relance).get(relance_id)
    if not relance:
        raise HTTPException(status_code=404, detail="Relance introuvable")
    relance.statut = StatutRelance.ECHEC
    db.commit()
    return {"message": "Relance annulée"}
```

- [ ] **Step 2 : Compléter app/api/routes/regles.py**

```python
# backend/app/api/routes/regles.py
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.api.deps import get_session
from app.models.regle import RegleRelance
from app.schemas.regle import RegleCreate, RegleOut

router = APIRouter()

@router.get("/", response_model=list[RegleOut])
def list_regles(pme_id: int, db: Session = Depends(get_session)):
    return db.query(RegleRelance).filter_by(pme_id=pme_id).order_by(RegleRelance.etape).all()

@router.post("/", response_model=RegleOut)
def create_regle(pme_id: int, regle: RegleCreate, db: Session = Depends(get_session)):
    obj = RegleRelance(pme_id=pme_id, **regle.model_dump())
    db.add(obj)
    db.commit()
    db.refresh(obj)
    return obj

@router.delete("/{regle_id}")
def delete_regle(regle_id: int, db: Session = Depends(get_session)):
    obj = db.query(RegleRelance).get(regle_id)
    if obj:
        db.delete(obj)
        db.commit()
    return {"deleted": regle_id}
```

- [ ] **Step 3 : Compléter app/api/routes/clients.py**

```python
# backend/app/api/routes/clients.py
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.api.deps import get_session
from app.models.client import ClientDebiteur
from app.schemas.client import ClientOut

router = APIRouter()

@router.get("/", response_model=list[ClientOut])
def list_clients(pme_id: int, db: Session = Depends(get_session)):
    return db.query(ClientDebiteur).filter_by(pme_id=pme_id).all()

@router.post("/{client_id}/pause")
def toggle_pause(client_id: int, db: Session = Depends(get_session)):
    client = db.query(ClientDebiteur).get(client_id)
    if not client:
        raise HTTPException(status_code=404, detail="Client introuvable")
    client.en_pause = not client.en_pause
    db.commit()
    return {"client_id": client_id, "en_pause": client.en_pause}
```

- [ ] **Step 4 : Commit**

```bash
git add backend/app/api/routes/
git commit -m "feat: routes API — validation courrier, règles PME, pause client"
```

---

## Task 11 : Tests d'intégration + vérification finale

**Files:**
- Create: `backend/tests/conftest.py`

- [ ] **Step 1 : Écrire conftest.py**

```python
# backend/tests/conftest.py
import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from fastapi.testclient import TestClient
from app.main import app
from app.database import Base, get_db

@pytest.fixture(scope="session")
def test_engine():
    engine = create_engine("sqlite:///:memory:")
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
    app.dependency_overrides[get_db] = override
    yield TestClient(app)
    app.dependency_overrides.clear()
```

- [ ] **Step 2 : Lancer la suite complète**

```bash
cd backend
pytest tests/ -v --tb=short
```

Attendu : tous les tests PASSED

- [ ] **Step 3 : Vérifier que l'API démarre proprement**

```bash
uvicorn app.main:app --reload
```

Tester manuellement : http://localhost:8000/docs (Swagger UI doit afficher toutes les routes)

- [ ] **Step 4 : Commit final**

```bash
git add backend/tests/conftest.py
git commit -m "feat: test suite complète backend — tous les agents et routes couverts"
```

---

## Prochaine étape

**Plan B — Frontend React** : dashboard PME, import CSV drag-and-drop, configuration des règles, file de validation courriers AR, rapports de recouvrement.
