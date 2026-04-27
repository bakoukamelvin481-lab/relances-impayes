import httpx
from app.config import settings

AR24_BASE_URL = "https://app.ar24.fr/api"

def envoyer_lettre_ar(pdf_path: str, destinataire_email: str, destinataire_nom: str) -> dict:
    headers = {"Authorization": f"Bearer {settings.ar24_api_key}"}
    with open(pdf_path, "rb") as f:
        files = {"document": (pdf_path.split("/")[-1], f, "application/pdf")}
        data = {
            "to_email": destinataire_email,
            "to_name": destinataire_nom,
            "from_email": settings.ar24_sender_email,
        }
        response = httpx.post(f"{AR24_BASE_URL}/mail", headers=headers, files=files, data=data)
    response.raise_for_status()
    return response.json()
