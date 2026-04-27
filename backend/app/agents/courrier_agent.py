import os
from datetime import date
from jinja2 import Environment, FileSystemLoader
from app.integrations.ar24 import envoyer_lettre_ar

TEMPLATE_DIR = os.path.join(os.path.dirname(__file__), "..", "templates")

class CourrierAgent:
    def __init__(self):
        self.env = Environment(loader=FileSystemLoader(TEMPLATE_DIR))

    def generer_pdf(self, contexte: dict) -> str:
        return self._generer_pdf(contexte)

    def _generer_pdf(self, contexte: dict) -> str:
        from weasyprint import HTML
        contexte = {**contexte, "date_envoi": date.today().strftime("%d/%m/%Y")}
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
