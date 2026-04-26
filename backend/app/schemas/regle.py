from pydantic import BaseModel
from app.models.relance import CanalRelance

class RegleCreate(BaseModel):
    etape: int
    delai_jours: int
    canal: CanalRelance
    validation_requise: bool = False

class RegleOut(RegleCreate):
    id: int
    pme_id: int

    model_config = {"from_attributes": True}
