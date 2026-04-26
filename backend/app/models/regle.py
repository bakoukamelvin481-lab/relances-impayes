from sqlalchemy import ForeignKey, Integer, Boolean, Enum, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.database import Base
from app.models.relance import CanalRelance

class RegleRelance(Base):
    __tablename__ = "regles_relance"
    __table_args__ = (UniqueConstraint("pme_id", "etape", name="uq_regle_pme_etape"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    pme_id: Mapped[int] = mapped_column(ForeignKey("pmes.id"))
    etape: Mapped[int] = mapped_column(Integer)
    delai_jours: Mapped[int] = mapped_column(Integer)
    canal: Mapped[CanalRelance] = mapped_column(Enum(CanalRelance))
    validation_requise: Mapped[bool] = mapped_column(Boolean, server_default="false")

    pme: Mapped["PME"] = relationship(back_populates="regles")
