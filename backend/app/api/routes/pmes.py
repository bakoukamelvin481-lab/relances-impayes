# backend/app/api/routes/pmes.py
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from pydantic import BaseModel
from app.api.deps import get_session
from app.models.pme import PME

router = APIRouter()

class PmeOut(BaseModel):
    id: int
    nom: str
    email: str
    model_config = {"from_attributes": True}

@router.get("/", response_model=list[PmeOut])
def list_pmes(db: Session = Depends(get_session)):
    return db.query(PME).order_by(PME.nom).all()
