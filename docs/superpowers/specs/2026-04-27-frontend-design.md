# Relances Impayées — Frontend Design

**Date:** 2026-04-27  
**Scope:** Dashboard SaaS admin multi-tenant — interface de gestion des relances impayées pour PME clientes.

---

## Contexte

Le backend FastAPI (port 8000) expose les routes suivantes :
- `GET /factures/impayes?pme_id=` — factures impayées avec `jours_retard`
- `POST /factures/import-csv` — import CSV multipart (numero, client_nom, client_email, montant, date_emission, date_echeance)
- `GET /clients?pme_id=` + `POST /clients/{id}/pause`
- `GET /relances/en-attente-validation?pme_id=` + `POST /relances/{id}/valider` + `POST /relances/{id}/refuser`
- `GET /regles?pme_id=` + `POST /regles` + `DELETE /regles/{id}`

L'utilisateur cible est un **admin SaaS** qui gère plusieurs PME clientes depuis une interface unique.

---

## Stack technique

| Couche | Choix |
|--------|-------|
| Framework | Next.js 14 (App Router) |
| UI | shadcn/ui + Tailwind CSS |
| Data fetching | TanStack Query v5 |
| HTTP client | Axios |
| Auth | JWT via httpOnly cookie (Next.js middleware) |
| Upload CSV | react-dropzone |
| Notifications | shadcn/ui Sonner (toasts) |
| Tests unitaires | Vitest + MSW |
| Tests E2E | Playwright |

---

## Architecture

```
Browser
  └── Next.js 14 (App Router)
        ├── Server Components (rendu initial SSR)
        ├── Client Components + TanStack Query
        └── /api/proxy/[...path] (proxy httpOnly → FastAPI :8000)
```

Toutes les requêtes API passent par `/api/proxy/*` qui relaie vers FastAPI en ajoutant le JWT depuis le cookie httpOnly. Le browser ne connaît jamais l'URL du backend.

---

## Structure des fichiers

```
frontend/
├── app/
│   ├── (auth)/
│   │   └── login/page.tsx
│   ├── (dashboard)/
│   │   ├── layout.tsx               # Sidebar + Header + PmeContext
│   │   ├── page.tsx                 # Dashboard home (KPIs)
│   │   ├── factures/page.tsx        # Factures impayées + import CSV
│   │   ├── clients/page.tsx         # Clients + toggle pause
│   │   ├── relances/page.tsx        # File de validation courriers AR
│   │   └── regles/page.tsx          # Configuration règles de relance
│   └── api/
│       ├── auth/login/route.ts      # Login → JWT httpOnly cookie
│       ├── auth/logout/route.ts     # Supprime le cookie
│       └── proxy/[...path]/route.ts # Proxy → FastAPI :8000
├── components/
│   ├── ui/                          # shadcn/ui (Button, Table, Dialog, Badge...)
│   ├── layout/
│   │   ├── Sidebar.tsx
│   │   ├── Header.tsx
│   │   └── PmeSelector.tsx          # Sélecteur PME active (dropdown)
│   └── features/
│       ├── factures/
│       │   ├── FacturesTable.tsx
│       │   └── CsvUpload.tsx        # Drag-and-drop + aperçu + erreurs
│       ├── relances/
│       │   ├── ValidationQueue.tsx
│       │   └── RelanceCard.tsx      # Card avec boutons Valider/Refuser
│       ├── regles/
│       │   ├── ReglesTable.tsx
│       │   └── RegleForm.tsx        # Formulaire ajout de règle
│       └── clients/
│           ├── ClientsTable.tsx
│           └── PauseToggle.tsx      # Switch + modale confirmation
├── lib/
│   ├── api.ts                       # Instance Axios → /api/proxy
│   ├── pme-context.tsx              # PmeContext (pme_id actif)
│   └── queries/
│       ├── useFactures.ts
│       ├── useRelances.ts
│       ├── useRegles.ts
│       └── useClients.ts
├── middleware.ts                    # Redirect /login si cookie absent
└── .env.local                       # BACKEND_URL, JWT_SECRET
```

---

## Pages

### Dashboard (`/`)
- 3 KPI cards : factures impayées (nb + montant total), relances en attente de validation, taux de recouvrement
- Tableau des 5 factures les plus en retard
- Rafraîchissement auto toutes les 60s (TanStack Query `refetchInterval`)

### Factures (`/factures`)
- Tableau triable : numéro, client, montant, jours de retard, statut
- Zone drag-and-drop CSV en haut : aperçu du nombre de lignes avant confirmation, erreurs par ligne après import
- Filtre par statut (impayée / en litige / partiellement payée)

### Clients (`/clients`)
- Tableau : nom, email, score de risque (badge coloré), statut pause
- Score de risque : vert < 0.3 / orange < 0.6 / rouge ≥ 0.6
- Toggle pause avec modale de confirmation

### File de validation (`/relances`)
- Cards par courrier AR en attente : client, facture, montant, étape, extrait du contenu
- Boutons Valider (✅) et Refuser (❌) avec modale de confirmation
- Badge compteur dans la sidebar si relances en attente

### Règles (`/regles`)
- Tableau : étape, délai (jours), canal, validation requise
- Formulaire inline d'ajout : étape, délai, canal (select), toggle validation
- Suppression avec confirmation

### Auth (`/login`)
- Formulaire email + mot de passe
- JWT stocké en httpOnly cookie
- Redirect automatique si déjà connecté

---

## Flux de données

```
Component
  → TanStack Query hook
    → Axios (lib/api.ts) → /api/proxy/[...path]
      → Next.js API Route (ajoute JWT depuis cookie httpOnly)
        → FastAPI :8000
```

**Changement de PME :** le `pme_id` actif est dans `PmeContext`. Changer de PME appelle `queryClient.invalidateQueries()` pour vider le cache.

---

## Gestion des erreurs

| Cas | Comportement |
|-----|-------------|
| 401 token expiré | Redirect automatique `/login` |
| 404 | Toast "Ressource introuvable" |
| 400 erreur métier | Message inline sous le formulaire |
| 500 | Toast "Erreur serveur" |
| Import CSV partiel | Tableau des lignes en erreur avec numéro de ligne |

Toasts via shadcn/ui Sonner — disparaissent après 4s.

---

## Variables d'environnement

```bash
# frontend/.env.local
NEXT_PUBLIC_APP_URL=http://localhost:3000
BACKEND_URL=http://localhost:8000        # côté serveur uniquement
JWT_SECRET=same_secret_as_fastapi
```

---

## Tests

- **Vitest + MSW** : hooks TanStack Query (mock API), logique de calcul (couleur score, tri)
- **Playwright** : 3 parcours critiques — login, import CSV, valider un courrier AR
- Pas de tests snapshot, pas de tests de composants visuels purs

---

## Endpoints backend à ajouter

Ces deux routes sont absentes du backend actuel et devront être créées dans le plan d'implémentation :

| Route | Description |
|-------|-------------|
| `POST /auth/login` | Accepte `{email, password}`, retourne `{access_token}` (JWT signé avec `JWT_SECRET`) |
| `GET /pmes` | Retourne la liste de toutes les PMEs `[{id, nom}]` pour alimenter le `PmeSelector` |

---

## Ce qui est hors scope

- Authentification OAuth (à ajouter plus tard)
- Gestion des comptes PME (création, suppression) — UI admin séparée
- Notifications temps réel (WebSocket) — polling suffisant pour MVP
- Internationalisation (i18n)
