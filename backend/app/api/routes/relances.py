from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.api.deps import get_session
from app.models.relance import Relance, StatutRelance
from app.models.facture import Facture
from app.models.client import ClientDebiteur
from app.schemas.relance import RelanceOut
from app.tasks.relance_tasks import envoyer_relance_validee

router = APIRouter()


@router.get("/en-attente-validation", response_model=list[RelanceOut])
def relances_en_attente(pme_id: int, db: Session = Depends(get_session)):
    relances = (
        db.query(Relance)
        .join(Facture)
        .join(ClientDebiteur)
        .filter(
            ClientDebiteur.pme_id == pme_id,
            Relance.statut == StatutRelance.VALIDATION_REQUISE,
        )
        .all()
    )
    result = []
    for r in relances:
        out = RelanceOut.model_validate(r)
        out.client_nom = r.facture.client.nom
        out.montant = r.facture.montant
        result.append(out)
    return result


@router.post("/{relance_id}/valider")
def valider_relance(relance_id: int, db: Session = Depends(get_session)):
    relance = db.get(Relance, relance_id)
    if not relance:
        raise HTTPException(status_code=404, detail="Relance introuvable")
    if relance.statut != StatutRelance.VALIDATION_REQUISE:
        raise HTTPException(status_code=400, detail="Cette relance n'est pas en attente de validation")
    relance.statut = StatutRelance.EN_ATTENTE  # prevent double-dispatch
    db.commit()
    envoyer_relance_validee.delay(relance_id)
    return {"message": "Courrier AR envoyé en traitement"}


@router.post("/{relance_id}/refuser")
def refuser_relance(relance_id: int, db: Session = Depends(get_session)):
    relance = db.get(Relance, relance_id)
    if not relance:
        raise HTTPException(status_code=404, detail="Relance introuvable")
    relance.statut = StatutRelance.ECHEC
    db.commit()
    return {"message": "Relance annulée"}
