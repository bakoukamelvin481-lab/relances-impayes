import enum
from datetime import datetime
from sqlalchemy import String, ForeignKey, Integer, Enum, Text, DateTime
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.sql import func
from app.database import Base

class CanalRelance(str, enum.Enum):
    EMAIL = "email"
    SMS = "sms"
    COURRIER = "courrier"

class StatutRelance(str, enum.Enum):
    EN_ATTENTE = "en_attente"
    VALIDATION_REQUISE = "validation_requise"
    ENVOYE = "envoye"
    ECHEC = "echec"

class Relance(Base):
    __tablename__ = "relances"

    id: Mapped[int] = mapped_column(primary_key=True)
    facture_id: Mapped[int] = mapped_column(ForeignKey("factures.id"))
    etape: Mapped[int] = mapped_column(Integer)
    canal: Mapped[CanalRelance] = mapped_column(Enum(CanalRelance))
    statut: Mapped[StatutRelance] = mapped_column(Enum(StatutRelance, values_callable=lambda x: [e.value for e in x]), server_default=StatutRelance.EN_ATTENTE.value)
    contenu: Mapped[str | None] = mapped_column(Text, nullable=True)
    pdf_path: Mapped[str | None] = mapped_column(String(500), nullable=True)
    date_envoi: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())

    facture: Mapped["Facture"] = relationship(back_populates="relances")
