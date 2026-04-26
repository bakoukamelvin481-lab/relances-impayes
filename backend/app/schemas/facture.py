from pydantic import BaseModel
from datetime import date
from app.models.facture import StatutFacture

class FactureBase(BaseModel):
    numero: str
    montant: float
    date_emission: date
    date_echeance: date

class FactureOut(FactureBase):
    id: int
    statut: StatutFacture
    client_id: int
    jours_retard: int = 0

    model_config = {"from_attributes": True}

class ImportCSVResult(BaseModel):
    imported: int
    errors: list[str]
