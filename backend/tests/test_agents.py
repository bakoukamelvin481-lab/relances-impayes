import pytest
from unittest.mock import MagicMock, patch
from app.agents.analyse_agent import AnalyseAgent
from app.models.client import ClientDebiteur
from app.models.facture import Facture, StatutFacture

def make_client(nb_factures_payees=5, nb_impayes=1) -> ClientDebiteur:
    c = MagicMock(spec=ClientDebiteur)
    c.id = 1
    c.nom = "Dupont SA"
    c.email = "dupont@sa.fr"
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
    assert score == 0.0

def test_score_risque_mauvais_payeur():
    agent = AnalyseAgent()
    client = make_client(nb_factures_payees=1, nb_impayes=5)
    score = agent.calculer_score_risque(client)
    assert score == 0.83

def test_ton_adapte_bon_payeur():
    agent = AnalyseAgent()
    client = make_client(nb_factures_payees=10, nb_impayes=0)
    ton = agent.recommander_ton(score_risque=0.1, etape=1)
    assert ton == "cordial"

def test_ton_adapte_mauvais_payeur():
    agent = AnalyseAgent()
    ton = agent.recommander_ton(score_risque=0.8, etape=3)
    assert ton == "ferme"

def test_resumer_contexte():
    agent = AnalyseAgent()
    client = make_client(nb_factures_payees=3, nb_impayes=1)
    ctx = agent.resumer_contexte(client, montant=1500.0, jours_retard=10)
    assert ctx["client_nom"] == "Dupont SA"
    assert ctx["montant"] == 1500.0
    assert ctx["jours_retard"] == 10
    assert "score_risque" in ctx
    assert ctx["historique_impayes"] == 1

def test_ton_neutre():
    agent = AnalyseAgent()
    ton = agent.recommander_ton(score_risque=0.5, etape=2)
    assert ton == "neutre"

from app.agents.redacteur_agent import RedacteurAgent
from app.agents.email_agent import EmailAgent
from app.agents.sms_agent import SMSAgent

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

def test_email_agent_envoie():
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

def test_sms_agent_envoie():
    agent = SMSAgent()
    with patch.object(agent, "_send_via_brevo_sms", return_value={"messageId": "sms123"}) as mock_send:
        result = agent.envoyer(
            to_phone="+33612345678",
            message="Rappel facture FAC-001...",
        )
    mock_send.assert_called_once()
    assert result["success"] is True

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
    mock_pdf.assert_called_once_with(contexte)
    assert path.endswith(".pdf")
