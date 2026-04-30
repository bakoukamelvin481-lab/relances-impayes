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
