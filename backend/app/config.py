# backend/app/config.py
from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8")

    database_url: str
    redis_url: str
    anthropic_api_key: str
    brevo_api_key: str
    brevo_sms_sender: str = "RelancesPME"
    ar24_api_key: str
    ar24_sender_email: str
    secret_key: str

settings = Settings()
