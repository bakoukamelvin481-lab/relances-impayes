import httpx
from app.config import settings

BREVO_BASE_URL = "https://api.brevo.com/v3"

def send_email(to_email: str, to_name: str, subject: str, html_content: str) -> dict:
    headers = {
        "api-key": settings.brevo_api_key,
        "Content-Type": "application/json",
    }
    payload = {
        "sender": {"name": "Relances PME", "email": "no-reply@relancespme.fr"},
        "to": [{"email": to_email, "name": to_name}],
        "subject": subject,
        "htmlContent": f"<p>{html_content.replace(chr(10), '<br>')}</p>",
    }
    response = httpx.post(f"{BREVO_BASE_URL}/smtp/email", json=payload, headers=headers)
    response.raise_for_status()
    return response.json()

def send_sms(to_phone: str, message: str, sender: str) -> dict:
    headers = {
        "api-key": settings.brevo_api_key,
        "Content-Type": "application/json",
    }
    payload = {
        "sender": sender,
        "recipient": to_phone,
        "content": message,
    }
    response = httpx.post(f"{BREVO_BASE_URL}/transactionalSMS/sms", json=payload, headers=headers)
    response.raise_for_status()
    return response.json()
