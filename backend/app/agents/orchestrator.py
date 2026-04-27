from datetime import date, datetime, timezone
from sqlalchemy.orm import Session
from app.agents.analyse_agent import AnalyseAgent
from app.agents.redacteur_agent import RedacteurAgent
from app.agents.email_agent import EmailAgent
from app.agents.sms_agent import SMSAgent
from app.agents.courrier_agent import CourrierAgent
from app.models.facture import Facture
from app.models.relance import Relance, CanalRelance, StatutRelance


class Orchestrator:
    def __init__(self):
        self.analyse = AnalyseAgent()
        self.redacteur = RedacteurAgent()
        self.email_agent = EmailAgent()
        self.sms_agent = SMSAgent()
        self.courrier_agent = CourrierAgent()

    def traiter_facture(self, facture: Facture, etape: int, db: Session) -> dict:
        client = facture.client
        pme = client.pme
        jours_retard = (date.today() - facture.date_echeance).days

        regle = next((r for r in pme.regles if r.etape == etape), None)
        if not regle:
            return {"statut": "no_regle", "etape": etape}

        contexte = self.analyse.resumer_contexte(client, facture.montant, jours_retard)
        contexte.update({
            "numero_facture": facture.numero,
            "pme_nom": pme.nom,
            "client_adresse": client.adresse or "",
        })
        ton = self.analyse.recommander_ton(contexte["score_risque"], etape)

        if regle.canal == CanalRelance.EMAIL:
            contenu = self.redacteur.rediger("email", ton, etape, contexte)
            subject = f"Relance — Facture {facture.numero} ({facture.montant}€)"
            result = self.email_agent.envoyer(client.email, client.nom, subject, contenu)
            statut = StatutRelance.ENVOYE if result["success"] else StatutRelance.ECHEC
            self._sauvegarder_relance(db, facture.id, etape, CanalRelance.EMAIL, statut, contenu)
            return {"statut": statut.value}

        if regle.canal == CanalRelance.SMS:
            contenu = self.redacteur.rediger("sms", ton, etape, contexte)
            result = self.sms_agent.envoyer(client.telephone, contenu)
            statut = StatutRelance.ENVOYE if result["success"] else StatutRelance.ECHEC
            self._sauvegarder_relance(db, facture.id, etape, CanalRelance.SMS, statut, contenu)
            return {"statut": statut.value}

        if regle.canal == CanalRelance.COURRIER:
            corps = self.redacteur.rediger_courrier(contexte)
            contexte["corps_lettre"] = corps
            pdf_path = self.courrier_agent.generer_pdf(contexte)
            if regle.validation_requise:
                self._sauvegarder_relance(
                    db, facture.id, etape, CanalRelance.COURRIER,
                    StatutRelance.VALIDATION_REQUISE, corps, pdf_path
                )
                return {"statut": "validation_requise", "pdf_path": pdf_path}
            result = self.courrier_agent.envoyer_ar(pdf_path, client.email, client.nom)
            statut = StatutRelance.ENVOYE if result["success"] else StatutRelance.ECHEC
            self._sauvegarder_relance(db, facture.id, etape, CanalRelance.COURRIER, statut, corps, pdf_path)
            return {"statut": statut.value}

        return {"statut": "canal_inconnu"}

    def _sauvegarder_relance(
        self, db: Session, facture_id: int, etape: int,
        canal: CanalRelance, statut: StatutRelance,
        contenu: str, pdf_path: str | None = None
    ):
        relance = Relance(
            facture_id=facture_id,
            etape=etape,
            canal=canal,
            statut=statut,
            contenu=contenu,
            pdf_path=pdf_path,
            date_envoi=datetime.now(timezone.utc) if statut == StatutRelance.ENVOYE else None,
        )
        db.add(relance)
        db.commit()
