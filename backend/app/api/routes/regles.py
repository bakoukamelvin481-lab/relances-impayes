from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.api.deps import get_session
from app.models.regle import RegleRelance
from app.schemas.regle import RegleCreate, RegleOut

router = APIRouter()


@router.get("/", response_model=list[RegleOut])
def list_regles(pme_id: int, db: Session = Depends(get_session)):
    return db.query(RegleRelance).filter_by(pme_id=pme_id).order_by(RegleRelance.etape).all()


@router.post("/", response_model=RegleOut)
def create_regle(pme_id: int, regle: RegleCreate, db: Session = Depends(get_session)):
    obj = RegleRelance(pme_id=pme_id, **regle.model_dump(exclude={"pme_id"}))
    db.add(obj)
    db.commit()
    db.refresh(obj)
    return obj


@router.delete("/{regle_id}")
def delete_regle(regle_id: int, db: Session = Depends(get_session)):
    obj = db.get(RegleRelance, regle_id)
    if obj:
        db.delete(obj)
        db.commit()
    return {"deleted": regle_id}
