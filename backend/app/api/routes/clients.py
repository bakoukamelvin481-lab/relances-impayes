from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel
from app.api.deps import get_session
from app.models.client import ClientDebiteur
from app.schemas.client import ClientOut

router = APIRouter()


class PauseResponse(BaseModel):
    client_id: int
    en_pause: bool


@router.get("/", response_model=list[ClientOut])
def list_clients(pme_id: int, db: Session = Depends(get_session)):
    return db.query(ClientDebiteur).filter_by(pme_id=pme_id).all()


@router.post("/{client_id}/pause", response_model=PauseResponse)
def toggle_pause(client_id: int, db: Session = Depends(get_session)):
    client = db.get(ClientDebiteur, client_id)
    if not client:
        raise HTTPException(status_code=404, detail="Client introuvable")
    client.en_pause = not client.en_pause
    db.commit()
    return PauseResponse(client_id=client_id, en_pause=client.en_pause)
