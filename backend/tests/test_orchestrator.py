import pytest
from unittest.mock import MagicMock, patch
from datetime import date
from app.agents.orchestrator import Orchestrator
from app.models.facture import Facture, StatutFacture
from app.models.client import ClientDebiteur
from app.models.relance import CanalRelance, StatutRelance
from app.models.regle import RegleRelance


def make_facture(canal=CanalRelance.EMAIL, etape=1, validation_requise=False):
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
    facture.date_echeance = date(2026, 1, 1)  # far in the past → many days overdue
    facture.statut = StatutFacture.IMPAYEE
    facture.relances = []
    facture.client = client
    return facture


def test_orchestrator_email_etape_1():
    orchestrator = Orchestrator()
    facture = make_facture()

    with patch.object(orchestrator.redacteur, "rediger", return_value="Madame, rappel...") as mock_red, \
         patch.object(orchestrator.email_agent, "envoyer", return_value={"success": True}) as mock_email, \
         patch.object(orchestrator, "_sauvegarder_relance") as mock_save:
        result = orchestrator.traiter_facture(facture, etape=1, db=MagicMock())

    mock_red.assert_called_once()
    mock_email.assert_called_once()
    assert result["statut"] == "envoye"


def test_orchestrator_sms_etape_2():
    orchestrator = Orchestrator()
    facture = make_facture()

    with patch.object(orchestrator.redacteur, "rediger", return_value="RAPPEL URGENT...") as mock_red, \
         patch.object(orchestrator.sms_agent, "envoyer", return_value={"success": True}) as mock_sms, \
         patch.object(orchestrator, "_sauvegarder_relance") as mock_save:
        result = orchestrator.traiter_facture(facture, etape=2, db=MagicMock())

    mock_red.assert_called_once()
    mock_sms.assert_called_once()
    assert result["statut"] == "envoye"


def test_orchestrator_courrier_requiert_validation():
    orchestrator = Orchestrator()
    facture = make_facture()

    with patch.object(orchestrator.redacteur, "rediger_courrier", return_value="Corps lettre..."), \
         patch.object(orchestrator.courrier_agent, "generer_pdf", return_value="/tmp/fac.pdf"), \
         patch.object(orchestrator, "_sauvegarder_relance") as mock_save:
        result = orchestrator.traiter_facture(facture, etape=3, db=MagicMock())

    assert result["statut"] == "validation_requise"
    mock_save.assert_called_once()
    args = mock_save.call_args[0]  # positional args
    assert StatutRelance.VALIDATION_REQUISE in args


def test_orchestrator_no_regle():
    orchestrator = Orchestrator()
    facture = make_facture()

    result = orchestrator.traiter_facture(facture, etape=99, db=MagicMock())
    assert result["statut"] == "no_regle"
