import io
import re
from datetime import date
from fastapi import APIRouter, UploadFile, File, Form, Depends, HTTPException
from sqlalchemy.orm import Session
import pandas as pd
from app.api.deps import get_session
from app.models.client import ClientDebiteur
from app.models.facture import Facture, StatutFacture
from app.schemas.facture import FactureOut, ImportCSVResult, FactureStats

router = APIRouter()

_COLUMN_ALIASES: dict[str, list[str]] = {
    "numero":        ["numero_facture", "n_facture", "num_facture", "invoice_number", "numéro", "numero"],
    "client_nom":    ["client", "nom_client", "société", "societe", "company", "nom", "client_nom"],
    "client_email":  ["email", "mail", "email_client", "courriel", "client_email"],
    "montant":       ["montant_ttc", "montant_ht", "total", "prix", "amount", "montant"],
    "date_emission": ["date", "date_facture", "emission", "created_at", "date_emission"],
    "date_echeance": ["echeance", "date_limite", "due_date", "deadline", "date_echeance"],
}

def _normalize(s: str) -> str:
    s = s.lower().strip()
    s = s.replace("é", "e").replace("è", "e").replace("ê", "e")
    s = s.replace("à", "a").replace("â", "a")
    s = s.replace("ô", "o").replace("ù", "u").replace("û", "u").replace("ç", "c")
    return re.sub(r"[^a-z0-9]", "", s)

_ALIAS_LOOKUP: dict[str, str] = {
    _normalize(alias): canonical
    for canonical, aliases in _COLUMN_ALIASES.items()
    for alias in aliases
}

def _map_columns(df: pd.DataFrame) -> pd.DataFrame:
    rename: dict[str, str] = {}
    for col in df.columns:
        canonical = _ALIAS_LOOKUP.get(_normalize(col))
        if canonical and canonical not in rename.values():
            rename[col] = canonical
    return df.rename(columns=rename)


@router.get("/stats", response_model=FactureStats)
def get_stats(pme_id: int, db: Session = Depends(get_session)):
    from sqlalchemy import func
    today = date.today()
    total = (
        db.query(func.count(Facture.id))
        .join(ClientDebiteur)
        .filter(ClientDebiteur.pme_id == pme_id)
        .scalar()
    ) or 0
    impayes_q = (
        db.query(Facture)
        .join(ClientDebiteur)
        .filter(
            ClientDebiteur.pme_id == pme_id,
            Facture.statut == StatutFacture.IMPAYEE,
            Facture.date_echeance < today,
        )
        .all()
    )
    impayes = len(impayes_q)
    montant_total_impaye = sum(f.montant for f in impayes_q)
    taux = (total - impayes) / total if total > 0 else 0.0
    return FactureStats(
        total=total,
        impayes=impayes,
        montant_total_impaye=montant_total_impaye,
        taux_recouvrement=round(taux, 4),
    )

@router.post("/import-csv", response_model=ImportCSVResult)
def import_csv(
    file: UploadFile = File(...),
    pme_id: int = Form(...),
    db: Session = Depends(get_session),
):
    try:
        df = pd.read_csv(io.BytesIO(file.file.read()))
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Fichier CSV invalide : {e}")

    df = _map_columns(df)

    required_cols = {"numero", "client_nom", "client_email", "montant", "date_emission", "date_echeance"}
    if not required_cols.issubset(df.columns):
        missing = required_cols - set(df.columns)
        raise HTTPException(status_code=400, detail=f"Colonnes manquantes : {missing}")

    imported = 0
    errors = []

    for i, row in df.iterrows():
        try:
            with db.begin_nested():
                client = db.query(ClientDebiteur).filter_by(
                    pme_id=pme_id, email=row["client_email"]
                ).first()
                if not client:
                    client = ClientDebiteur(
                        pme_id=pme_id,
                        nom=row["client_nom"],
                        email=row["client_email"],
                    )
                    db.add(client)
                    db.flush()

                facture = Facture(
                    client_id=client.id,
                    numero=str(row["numero"]),
                    montant=float(row["montant"]),
                    date_emission=date.fromisoformat(str(row["date_emission"])),
                    date_echeance=date.fromisoformat(str(row["date_echeance"])),
                    statut=StatutFacture.IMPAYEE,
                )
                db.add(facture)
            imported += 1
        except Exception as e:
            errors.append(f"Ligne {i + 2} : {e}")

    db.commit()
    return ImportCSVResult(imported=imported, errors=errors)

@router.get("/impayes", response_model=list[FactureOut])
def list_impayes(pme_id: int, db: Session = Depends(get_session)):
    today = date.today()
    factures = (
        db.query(Facture)
        .join(ClientDebiteur)
        .filter(
            ClientDebiteur.pme_id == pme_id,
            Facture.statut == StatutFacture.IMPAYEE,
            Facture.date_echeance < today,
        )
        .all()
    )
    result = []
    for f in factures:
        out = FactureOut.model_validate(f)
        out.jours_retard = (today - f.date_echeance).days
        out.client_nom = f.client.nom
        result.append(out)
    return result
