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
