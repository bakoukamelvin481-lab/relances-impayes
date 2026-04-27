from datetime import date
from app.tasks.celery_app import celery_app
from app.database import SessionLocal
from app.models.facture import Facture, StatutFacture
from app.models.client import ClientDebiteur
from app.models.relance import Relance, StatutRelance
from app.agents.orchestrator import Orchestrator


@celery_app.task
def verifier_et_declencher_relances():
    db = SessionLocal()
    try:
        today = date.today()
        factures_impayes = (
            db.query(Facture)
            .join(ClientDebiteur)
            .filter(
                Facture.statut == StatutFacture.IMPAYEE,
                Facture.date_echeance < today,
                ClientDebiteur.en_pause == False,
            )
            .all()
        )

        orchestrator = Orchestrator()
        for facture in factures_impayes:
            jours_retard = (today - facture.date_echeance).days
            pme = facture.client.pme
            prochaine_etape = len(facture.relances) + 1

            regle = next((r for r in pme.regles if r.etape == prochaine_etape), None)
            if not regle:
                continue

            if jours_retard >= regle.delai_jours:
                derniere_relance = max(
                    facture.relances, key=lambda r: r.created_at, default=None
                )
                if derniere_relance and derniere_relance.statut == StatutRelance.VALIDATION_REQUISE:
                    continue
                orchestrator.traiter_facture(facture, prochaine_etape, db)
    finally:
        db.close()


@celery_app.task
def envoyer_relance_validee(relance_id: int):
    db = SessionLocal()
    try:
        relance = db.get(Relance, relance_id)
        if not relance or relance.statut != StatutRelance.VALIDATION_REQUISE:
            return
        from app.agents.courrier_agent import CourrierAgent
        agent = CourrierAgent()
        client = relance.facture.client
        result = agent.envoyer_ar(relance.pdf_path, client.email, client.nom)
        relance.statut = StatutRelance.ENVOYE if result["success"] else StatutRelance.ECHEC
        db.commit()
    finally:
        db.close()
