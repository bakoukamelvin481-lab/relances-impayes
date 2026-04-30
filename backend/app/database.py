# backend/app/database.py
from pathlib import Path
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, DeclarativeBase
from app.config import settings

# Resolve relative sqlite:/// paths against the backend directory so uvicorn
# workers use the correct path regardless of their working directory.
_db_url = settings.database_url
if _db_url.startswith("sqlite:///./") or _db_url.startswith("sqlite:///./"):
    _rel = _db_url[len("sqlite:///"):]
    _abs = (Path(__file__).parent.parent / _rel).resolve()
    _db_url = f"sqlite:///{_abs}"

engine = create_engine(
    _db_url,
    pool_pre_ping=True,
    connect_args={"check_same_thread": False} if "sqlite" in _db_url else {},
)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

class Base(DeclarativeBase):
    pass

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
