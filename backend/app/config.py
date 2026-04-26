# backend/app/config.py
from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    database_url: str
    redis_url: str
    anthropic_api_key: str
    brevo_api_key: str
    brevo_sms_sender: str = "RelancesPME"
    ar24_api_key: str
    ar24_sender_email: str
    secret_key: str

    class Config:
        env_file = ".env"

settings = Settings()
