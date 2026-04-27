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
            model="claude-haiku-4-5-20251001",
            max_tokens=300,
            messages=[{"role": "user", "content": prompt}],
        )
        return response.content[0].text

    def rediger_courrier(self, contexte: dict) -> str:
        prompt = (
            f"Rédige une lettre de mise en demeure formelle en français pour {contexte['client_nom']}, "
            f"facture {contexte['numero_facture']} d'un montant de {contexte['montant']}€, "
            f"en retard de {contexte['jours_retard']} jours. "
            f"Expéditeur : {contexte['pme_nom']}. "
            "Format lettre officielle. 200 mots maximum."
        )
        response = self.client.messages.create(
            model="claude-haiku-4-5-20251001",
            max_tokens=500,
            messages=[{"role": "user", "content": prompt}],
        )
        return response.content[0].text
