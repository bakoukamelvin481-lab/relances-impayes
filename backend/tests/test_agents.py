import pytest
from unittest.mock import MagicMock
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
