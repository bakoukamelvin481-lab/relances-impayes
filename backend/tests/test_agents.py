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
