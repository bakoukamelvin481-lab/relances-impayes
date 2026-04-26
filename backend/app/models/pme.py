from datetime import datetime
from sqlalchemy import String, DateTime
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.sql import func
from app.database import Base

class PME(Base):
    __tablename__ = "pmes"

    id: Mapped[int] = mapped_column(primary_key=True)
    nom: Mapped[str] = mapped_column(String(200))
    email: Mapped[str] = mapped_column(String(200), unique=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())

    clients: Mapped[list["ClientDebiteur"]] = relationship(back_populates="pme")
    regles: Mapped[list["RegleRelance"]] = relationship(back_populates="pme")
