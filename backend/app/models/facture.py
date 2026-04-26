import enum
from sqlalchemy import String, ForeignKey, Float, Date, Enum
from sqlalchemy.orm import Mapped, mapped_column, relationship
from datetime import date
from app.database import Base

class StatutFacture(str, enum.Enum):
    IMPAYEE = "impayee"
    PARTIELLEMENT_PAYEE = "partiellement_payee"
    PAYEE = "payee"
    EN_LITIGE = "en_litige"

class Facture(Base):
    __tablename__ = "factures"

    id: Mapped[int] = mapped_column(primary_key=True)
    client_id: Mapped[int] = mapped_column(ForeignKey("clients_debiteurs.id"))
    numero: Mapped[str] = mapped_column(String(100))
    montant: Mapped[float] = mapped_column(Float)
    date_emission: Mapped[date] = mapped_column(Date)
    date_echeance: Mapped[date] = mapped_column(Date)
    statut: Mapped[StatutFacture] = mapped_column(Enum(StatutFacture), default=StatutFacture.IMPAYEE)

    client: Mapped["ClientDebiteur"] = relationship(back_populates="factures")
    relances: Mapped[list["Relance"]] = relationship(back_populates="facture")
