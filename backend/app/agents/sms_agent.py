from app.integrations.brevo import send_sms
from app.config import settings

class SMSAgent:
    def envoyer(self, to_phone: str, message: str) -> dict:
        try:
            result = self._send_via_brevo_sms(to_phone, message)
            return {"success": True, "message_id": result.get("messageId")}
        except Exception as e:
            return {"success": False, "error": str(e)}

    def _send_via_brevo_sms(self, to_phone: str, message: str) -> dict:
        return send_sms(to_phone, message, settings.brevo_sms_sender)
