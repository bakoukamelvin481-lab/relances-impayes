from app.integrations.brevo import send_email

class EmailAgent:
    def envoyer(self, to_email: str, to_name: str, subject: str, body: str) -> dict:
        try:
            result = self._send_via_brevo(to_email, to_name, subject, body)
            return {"success": True, "message_id": result.get("messageId")}
        except Exception as e:
            return {"success": False, "error": str(e)}

    def _send_via_brevo(self, to_email: str, to_name: str, subject: str, body: str) -> dict:
        return send_email(to_email, to_name, subject, body)
