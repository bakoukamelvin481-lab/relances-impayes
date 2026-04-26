from sqlalchemy import String, ForeignKey, Float
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.database import Base

class ClientDebiteur(Base):
    __tablename__ = "clients_debiteurs"

    id: Mapped[int] = mapped_column(primary_key=True)
    pme_id: Mapped[int] = mapped_column(ForeignKey("pmes.id"))
    nom: Mapped[str] = mapped_column(String(200))
    email: Mapped[str] = mapped_column(String(200))
    telephone: Mapped[str | None] = mapped_column(String(20), nullable=True)
    adresse: Mapped[str | None] = mapped_column(String(500), nullable=True)
    score_risque: Mapped[float] = mapped_column(Float, default=0.5)
    en_pause: Mapped[bool] = mapped_column(default=False)

    pme: Mapped["PME"] = relationship(back_populates="clients")
    factures: Mapped[list["Facture"]] = relationship(back_populates="client")
