import pytest
import uuid
from datetime import date
from app.models.pme import PME
from app.models.client import ClientDebiteur
from app.models.facture import Facture, StatutFacture
from app.models.relance import Relance, CanalRelance, StatutRelance
from app.models.regle import RegleRelance


def test_regles_crud(api_client, db):
    pme = PME(nom="Test PME", email=f"regles-{uuid.uuid4()}@test.fr")
    db.add(pme)
    db.commit()

    r = api_client.post(f"/regles/?pme_id={pme.id}", json={
        "etape": 1, "delai_jours": 7, "canal": "email", "validation_requise": False
    })
    assert r.status_code == 200
    regle_id = r.json()["id"]

    r = api_client.get(f"/regles/?pme_id={pme.id}")
    assert r.status_code == 200
    assert len(r.json()) == 1

    r = api_client.delete(f"/regles/{regle_id}")
    assert r.status_code == 200
    assert r.json()["deleted"] == regle_id

    # Verify deletion
    r = api_client.get(f"/regles/?pme_id={pme.id}")
    assert r.status_code == 200
    assert len(r.json()) == 0


def test_clients_list_and_pause(api_client, db):
    pme = PME(nom="PME2", email=f"clients-{uuid.uuid4()}@test.fr")
    db.add(pme)
    db.commit()

    client = ClientDebiteur(pme_id=pme.id, nom="Client Test", email=f"client-{uuid.uuid4()}@test.fr", en_pause=False)
    db.add(client)
    db.commit()

    r = api_client.get(f"/clients/?pme_id={pme.id}")
    assert r.status_code == 200
    assert len(r.json()) >= 1

    r = api_client.post(f"/clients/{client.id}/pause")
    assert r.status_code == 200
    assert r.json()["en_pause"] is True

    r = api_client.post(f"/clients/{client.id}/pause")
    assert r.status_code == 200
    assert r.json()["en_pause"] is False


def test_relance_validation_workflow(api_client, db):
    pme = PME(nom="PME3", email=f"relance-{uuid.uuid4()}@test.fr")
    db.add(pme)
    db.commit()

    client_obj = ClientDebiteur(pme_id=pme.id, nom="Débiteur Test", email=f"debiteur-{uuid.uuid4()}@test.fr")
    db.add(client_obj)
    db.commit()

    facture = Facture(
        client_id=client_obj.id,
        numero="FAC-INT-001",
        montant=2000.0,
        date_emission=date(2026, 1, 1),
        date_echeance=date(2026, 2, 1),
        statut=StatutFacture.IMPAYEE,
    )
    db.add(facture)
    db.commit()

    relance = Relance(
        facture_id=facture.id,
        etape=3,
        canal=CanalRelance.COURRIER,
        statut=StatutRelance.VALIDATION_REQUISE,
        contenu="Corps de la lettre",
        pdf_path="/tmp/test.pdf",
    )
    db.add(relance)
    db.commit()

    r = api_client.get(f"/relances/en-attente-validation?pme_id={pme.id}")
    assert r.status_code == 200
    pending = r.json()
    assert any(p["id"] == relance.id for p in pending)

    r = api_client.post(f"/relances/{relance.id}/refuser")
    assert r.status_code == 200
    db.refresh(relance)
    assert relance.statut == StatutRelance.ECHEC


def test_relance_404_on_missing(api_client):
    r = api_client.post("/relances/99999/refuser")
    assert r.status_code == 404

    r = api_client.post("/relances/99999/valider")
    assert r.status_code == 404

    r = api_client.post("/clients/99999/pause")
    assert r.status_code == 404


def test_en_attente_validation_client_nom_et_montant(api_client, db):
    pme = PME(nom="PME Validation", email=f"valnom-{uuid.uuid4()}@test.fr")
    db.add(pme)
    db.commit()

    client_obj = ClientDebiteur(pme_id=pme.id, nom="Société Gamma", email=f"gamma-{uuid.uuid4()}@test.fr")
    db.add(client_obj)
    db.commit()

    facture = Facture(
        client_id=client_obj.id,
        numero="FAC-VAL-NOM-001",
        montant=4500.0,
        date_emission=date(2026, 1, 1),
        date_echeance=date(2026, 2, 1),
        statut=StatutFacture.IMPAYEE,
    )
    db.add(facture)
    db.commit()

    relance = Relance(
        facture_id=facture.id,
        etape=2,
        canal=CanalRelance.EMAIL,
        statut=StatutRelance.VALIDATION_REQUISE,
        contenu="Relance test",
    )
    db.add(relance)
    db.commit()

    r = api_client.get(f"/relances/en-attente-validation?pme_id={pme.id}")
    assert r.status_code == 200
    pending = r.json()
    matching = [p for p in pending if p["id"] == relance.id]
    assert len(matching) == 1
    item = matching[0]
    assert item["client_nom"] == "Société Gamma"
    assert item["montant"] == 4500.0
