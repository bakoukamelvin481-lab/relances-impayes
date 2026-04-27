import os

os.environ.setdefault("DATABASE_URL", "sqlite:///:memory:")
os.environ.setdefault("ANTHROPIC_API_KEY", "test")
os.environ.setdefault("REDIS_URL", "redis://localhost:6379")
os.environ.setdefault("BREVO_API_KEY", "test")
os.environ.setdefault("BREVO_SMS_SENDER", "TestSender")
os.environ.setdefault("AR24_API_KEY", "test")
os.environ.setdefault("AR24_SENDER_EMAIL", "test@test.fr")
os.environ.setdefault("SECRET_KEY", "test")
