# Logiciel de relances impayées automatisées pour PME — Design Spec

**Date :** 2026-04-26  
**Statut :** Approuvé

---

## 1. Contexte et objectif

Logiciel SaaS proposé aux PME françaises pour automatiser le recouvrement des factures impayées via un système multi-agents IA. L'objectif est de réduire le délai de paiement moyen sans mobiliser de ressource humaine au quotidien.

---

## 2. Périmètre

### Canaux de relance
- Email (Brevo ou SendGrid)
- SMS (Twilio ou Brevo SMS)
- Courrier postal avec accusé de réception (AR24 ou Maileva)

### Intégration des données
- **Phase 1 (MVP) :** import CSV/Excel universel (export depuis n'importe quel logiciel comptable)
- **Phase 2 :** connecteurs API vers Sage, Pennylane, QuickBooks, Cegid

### Logique de relance
- La PME configure les grandes étapes (ex : J+7, J+15, J+30, J+45)
- L'IA génère le contenu des messages et adapte le ton selon le profil du débiteur
- Validation manuelle obligatoire uniquement pour le courrier AR (étape critique)
- La PME peut mettre en pause un client à tout moment (litige, accord amiable…)

---

## 3. Architecture

### Stack technique
- **Frontend :** React (TypeScript)
- **Backend :** Python, FastAPI
- **Base de données :** PostgreSQL
- **Queue de tâches :** Celery + Redis
- **Stockage fichiers :** S3 ou stockage local (PDFs courriers)
- **LLM :** Claude Sonnet (Anthropic API)

### Agent Orchestrateur
Agent principal (Claude Sonnet) qui :
1. Reçoit les factures impayées éligibles à une relance
2. Analyse le contexte : historique du client, montant, ancienneté, étape actuelle
3. Décide du canal, du ton et du timing
4. Délègue l'exécution aux sous-agents spécialisés
5. Enregistre le résultat et planifie la prochaine étape

### Sous-agents spécialisés

| Agent | Rôle | Outils |
|---|---|---|
| **Scheduler Agent** | Surveille les échéances, déclenche les relances éligibles | Celery beat, PostgreSQL |
| **Rédacteur Agent** | Génère les messages personnalisés selon contexte client | Claude API, templates |
| **Email Agent** | Envoie les emails de relance | Brevo / SendGrid API |
| **SMS Agent** | Envoie les SMS de relance | Twilio / Brevo SMS API |
| **Courrier Agent** | Génère le PDF de mise en demeure et déclenche l'envoi postal | WeasyPrint, AR24 / Maileva API |
| **Analyse Agent** | Score de risque client, résumé historique paiements | PostgreSQL, heuristiques |

---

## 4. Flux d'une relance type

```
1. Scheduler détecte facture impayée atteignant J+7
2. Orchestrateur analyse : premier impayé, client fidèle → ton cordial
3. Rédacteur génère un email personnalisé
4. Email Agent envoie → statut "relance_1_envoyée" en BDD
5. J+15 : toujours impayé → SMS de rappel ferme
6. J+30 : toujours impayé → email de mise en demeure formelle
7. J+45 : toujours impayé → Courrier Agent prépare PDF AR
   ⚠️ Mise en attente : notification PME pour validation
8. PME approuve → AR24/Maileva envoie le courrier
```

---

## 5. Interface PME (React)

- **Dashboard** : vue d'ensemble des factures impayées, montants en cours, taux de recouvrement
- **Import CSV** : upload et mapping des colonnes (client, montant, échéance, numéro facture)
- **Règles de relance** : configuration des étapes, délais, canaux par étape
- **Gestion des débiteurs** : pause/reprise par client, ajout de notes, historique des relances
- **Validation courriers** : file d'attente des courriers AR en attente d'approbation
- **Rapports** : taux de recouvrement par période, délai moyen de paiement, canal le plus efficace

---

## 6. Modèle de données (simplifié)

```
PME (id, nom, email, abonnement)
Client_debiteur (id, pme_id, nom, email, telephone, adresse, score_risque)
Facture (id, client_id, montant, date_emission, date_echeance, statut, devise)
Relance (id, facture_id, etape, canal, statut, date_envoi, contenu, reponse_externe)
Regle_relance (id, pme_id, etape, delai_jours, canal, validation_requise)
```

---

## 7. Gestion des erreurs

- Email bounce → notification PME + passage au SMS si configuré
- SMS non délivré → log + retry après 24h
- API courrier indisponible → mise en file d'attente + alerte PME
- Réponse du débiteur (email entrant) → détection et notification PME pour traitement manuel

---

## 8. Hors périmètre (MVP)

- Intégration comptable directe (Phase 2)
- Appel téléphonique IA
- Portail débiteur (espace de paiement en ligne)
- Multi-devises avancé
- Module juridique automatisé (injonction de payer)
