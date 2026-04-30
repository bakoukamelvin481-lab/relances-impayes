from app.models.client import ClientDebiteur
from app.models.facture import StatutFacture

class AnalyseAgent:
    def calculer_score_risque(self, client: ClientDebiteur) -> float:
        factures = client.factures
        if not factures:
            return 0.5
        total = len(factures)
        # EN_LITIGE and IMPAYEE are fully risky; PARTIELLEMENT_PAYEE is half risky
        score = sum(
            1.0 if f.statut in (StatutFacture.IMPAYEE, StatutFacture.EN_LITIGE)
            else 0.5 if f.statut == StatutFacture.PARTIELLEMENT_PAYEE
            else 0.0
            for f in factures
        ) / total
        return round(min(max(score, 0.0), 1.0), 2)

    def recommander_ton(self, score_risque: float, etape: int) -> str:
        if score_risque < 0.3 and etape <= 2:
            return "cordial"
        if score_risque > 0.6 or etape >= 3:
            return "ferme"
        return "neutre"

    def resumer_contexte(self, client: ClientDebiteur, montant: float, jours_retard: int) -> dict:
        score = self.calculer_score_risque(client)
        return {
            "client_nom": client.nom,
            "montant": montant,
            "jours_retard": jours_retard,
            "score_risque": score,
            "historique_impayes": sum(1 for f in client.factures if f.statut == StatutFacture.IMPAYEE),
        }
