from pydantic import BaseModel
from datetime import datetime
from app.models.relance import CanalRelance, StatutRelance

class RelanceOut(BaseModel):
    id: int
    facture_id: int
    etape: int
    canal: CanalRelance
    statut: StatutRelance
    contenu: str | None
    date_envoi: datetime | None
    client_nom: str = ""
    montant: float = 0.0

    model_config = {"from_attributes": True}
