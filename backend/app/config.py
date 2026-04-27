# backend/app/config.py
from pydantic_settings import BaseSettings, SettingsConfigDict
from pydantic import ConfigDict

class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", frozen=False)

    database_url: str
    redis_url: str
    anthropic_api_key: str
    brevo_api_key: str
    brevo_sms_sender: str = "RelancesPME"
    ar24_api_key: str
    ar24_sender_email: str
    secret_key: str
    admin_email: str = "admin@relancespme.fr"
    admin_password_hash: str = "$2b$12$placeholder"  # remplacé dans .env

settings = Settings()
