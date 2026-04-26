from sqlalchemy import String, ForeignKey, Float, Boolean, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.database import Base

class ClientDebiteur(Base):
    __tablename__ = "clients_debiteurs"
    __table_args__ = (UniqueConstraint("pme_id", "email", name="uq_client_pme_email"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    pme_id: Mapped[int] = mapped_column(ForeignKey("pmes.id"))
    nom: Mapped[str] = mapped_column(String(200))
    email: Mapped[str] = mapped_column(String(200))
    telephone: Mapped[str | None] = mapped_column(String(20), nullable=True)
    adresse: Mapped[str | None] = mapped_column(String(500), nullable=True)
    score_risque: Mapped[float] = mapped_column(Float, server_default="0.5")
    en_pause: Mapped[bool] = mapped_column(Boolean, server_default="false")

    pme: Mapped["PME"] = relationship(back_populates="clients")
    factures: Mapped[list["Facture"]] = relationship(back_populates="client")
