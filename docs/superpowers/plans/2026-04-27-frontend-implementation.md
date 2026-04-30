# Relances Impayées — Frontend Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Construire le dashboard SaaS admin Next.js 14 qui permet de gérer les relances impayées pour plusieurs PME clientes.

**Architecture:** Next.js App Router avec proxy API route vers FastAPI :8000. Toutes les requêtes passent par `/api/proxy/*` qui injecte le JWT depuis un cookie httpOnly. TanStack Query gère le cache client, PmeContext maintient la PME active.

**Tech Stack:** Next.js 14, TypeScript, shadcn/ui, Tailwind CSS, TanStack Query v5, Axios, react-dropzone, Sonner, Vitest, MSW, Playwright.

---

## Structure des fichiers

```
frontend/
├── app/
│   ├── (auth)/login/page.tsx
│   ├── (dashboard)/
│   │   ├── layout.tsx
│   │   ├── page.tsx
│   │   ├── factures/page.tsx
│   │   ├── clients/page.tsx
│   │   ├── relances/page.tsx
│   │   └── regles/page.tsx
│   └── api/
│       ├── auth/login/route.ts
│       ├── auth/logout/route.ts
│       └── proxy/[...path]/route.ts
├── components/
│   ├── ui/                        (shadcn/ui — généré par CLI)
│   ├── layout/
│   │   ├── Sidebar.tsx
│   │   └── PmeSelector.tsx
│   └── features/
│       ├── factures/FacturesTable.tsx
│       ├── factures/CsvUpload.tsx
│       ├── relances/RelanceCard.tsx
│       ├── regles/ReglesTable.tsx
│       ├── regles/RegleForm.tsx
│       ├── clients/ClientsTable.tsx
│       └── clients/PauseToggle.tsx
├── lib/
│   ├── api.ts
│   ├── pme-context.tsx
│   ├── utils.ts                   (getRiskColor, formatMontant)
│   └── queries/
│       ├── useFactures.ts
│       ├── useRelances.ts
│       ├── useRegles.ts
│       ├── useClients.ts
│       └── usePmes.ts
├── middleware.ts
├── __tests__/
│   ├── utils.test.ts
│   └── useFactures.test.ts
├── e2e/
│   ├── login.spec.ts
│   ├── csv-import.spec.ts
│   └── validate-relance.spec.ts
└── .env.local
```

---

## Task 1 : Backend — POST /auth/login + GET /pmes

**Files:**
- Modify: `backend/requirements.txt`
- Modify: `backend/app/config.py`
- Create: `backend/app/api/routes/auth.py`
- Create: `backend/app/api/routes/pmes.py`
- Modify: `backend/app/main.py`
- Modify: `backend/tests/test_api_factures.py` (conftest mis à jour)

- [ ] **Step 1 : Ajouter les dépendances JWT**

Ajouter à `backend/requirements.txt` :
```
python-jose[cryptography]==3.3.0
passlib[bcrypt]==1.7.4
```

Installer :
```bash
cd backend
pip install "python-jose[cryptography]==3.3.0" "passlib[bcrypt]==1.7.4"
```

- [ ] **Step 2 : Mettre à jour config.py**

```python
# backend/app/config.py
from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8")

    database_url: str
    redis_url: str
    anthropic_api_key: str
    brevo_api_key: str
    brevo_sms_sender: str = "RelancesPME"
    ar24_api_key: str
    ar24_sender_email: str
    secret_key: str
    admin_email: str = "admin@relancespme.fr"
    admin_password_hash: str = "$2b$12$placeholder"  # remplacé dans .env

settings = Settings()
```

- [ ] **Step 3 : Générer le hash du mot de passe admin**

Dans un shell Python :
```python
from passlib.context import CryptContext
pwd = CryptContext(schemes=["bcrypt"])
print(pwd.hash("adminpassword"))
# Copier le hash dans .env comme ADMIN_PASSWORD_HASH
```

Ajouter dans `backend/.env` :
```bash
ADMIN_EMAIL=admin@relancespme.fr
ADMIN_PASSWORD_HASH=<hash_généré_ci-dessus>
```

- [ ] **Step 4 : Écrire le test de login**

Créer `backend/tests/test_auth.py` :
```python
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from passlib.context import CryptContext
from app.main import app
from app.database import Base, get_db
import app.config as cfg_module

pwd_context = CryptContext(schemes=["bcrypt"])

@pytest.fixture
def client(monkeypatch):
    engine = create_engine("sqlite:///:memory:")
    Base.metadata.create_all(engine)

    def override():
        with Session(engine) as s:
            yield s

    app.dependency_overrides[get_db] = override
    monkeypatch.setattr(cfg_module.settings, "admin_email", "admin@test.fr")
    monkeypatch.setattr(cfg_module.settings, "admin_password_hash", pwd_context.hash("secret"))
    monkeypatch.setattr(cfg_module.settings, "secret_key", "testsecret")
    yield TestClient(app)
    app.dependency_overrides.clear()

def test_login_success(client):
    res = client.post("/auth/login", json={"email": "admin@test.fr", "password": "secret"})
    assert res.status_code == 200
    assert "access_token" in res.json()

def test_login_wrong_password(client):
    res = client.post("/auth/login", json={"email": "admin@test.fr", "password": "wrong"})
    assert res.status_code == 401

def test_login_wrong_email(client):
    res = client.post("/auth/login", json={"email": "other@test.fr", "password": "secret"})
    assert res.status_code == 401
```

- [ ] **Step 5 : Vérifier que le test échoue**

```bash
cd backend && pytest tests/test_auth.py -v
```

Attendu : `ImportError` (module inexistant)

- [ ] **Step 6 : Créer backend/app/api/routes/auth.py**

```python
# backend/app/api/routes/auth.py
from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from jose import jwt
from passlib.context import CryptContext
from app.config import settings

router = APIRouter()
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

class LoginRequest(BaseModel):
    email: str
    password: str

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"

@router.post("/login", response_model=TokenResponse)
def login(body: LoginRequest):
    if body.email != settings.admin_email:
        raise HTTPException(status_code=401, detail="Identifiants invalides")
    if not pwd_context.verify(body.password, settings.admin_password_hash):
        raise HTTPException(status_code=401, detail="Identifiants invalides")
    payload = {
        "sub": body.email,
        "exp": datetime.now(timezone.utc) + timedelta(hours=8),
    }
    token = jwt.encode(payload, settings.secret_key, algorithm="HS256")
    return TokenResponse(access_token=token)
```

- [ ] **Step 7 : Écrire le test GET /pmes**

Ajouter à `backend/tests/test_auth.py` :
```python
from app.models.pme import PME

def test_list_pmes(client):
    # Créer 2 PMEs via la session
    engine = create_engine("sqlite:///:memory:")
    Base.metadata.create_all(engine)
    with Session(engine) as s:
        s.add(PME(nom="ACME SARL", email="acme@sarl.fr"))
        s.add(PME(nom="Dupont SAS", email="dupont@sas.fr"))
        s.commit()

    def override():
        with Session(engine) as sess:
            yield sess
    app.dependency_overrides[get_db] = override

    res = client.get("/pmes/")
    assert res.status_code == 200
    assert len(res.json()) == 2
    assert res.json()[0]["nom"] in ["ACME SARL", "Dupont SAS"]
```

- [ ] **Step 8 : Créer backend/app/api/routes/pmes.py**

```python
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
```

- [ ] **Step 9 : Enregistrer les routes dans main.py**

```python
# backend/app/main.py
from fastapi import FastAPI
from app.api.routes import factures, clients, relances, regles, auth, pmes

app = FastAPI(title="Relances Impayées API", version="1.0.0")

app.include_router(auth.router, prefix="/auth", tags=["auth"])
app.include_router(pmes.router, prefix="/pmes", tags=["pmes"])
app.include_router(factures.router, prefix="/factures", tags=["factures"])
app.include_router(clients.router, prefix="/clients", tags=["clients"])
app.include_router(relances.router, prefix="/relances", tags=["relances"])
app.include_router(regles.router, prefix="/regles", tags=["regles"])

@app.get("/health")
def health():
    return {"status": "ok"}
```

- [ ] **Step 10 : Lancer les tests**

```bash
cd backend && pytest tests/test_auth.py -v
```

Attendu : 4 tests PASSED

- [ ] **Step 11 : Commit**

```bash
git add backend/app/api/routes/auth.py backend/app/api/routes/pmes.py \
        backend/app/main.py backend/app/config.py \
        backend/requirements.txt backend/tests/test_auth.py
git commit -m "feat: backend — POST /auth/login JWT + GET /pmes"
```

---

## Task 2 : Setup Next.js 14 + shadcn/ui + dépendances

**Files:**
- Create: `frontend/` (projet complet)
- Create: `frontend/.env.local`

- [ ] **Step 1 : Créer le projet Next.js**

```bash
cd /c/Users/Bakou/relances-impayes/.worktrees/backend-agents
npx create-next-app@14 frontend \
  --typescript \
  --tailwind \
  --eslint \
  --app \
  --no-src-dir \
  --import-alias "@/*"
```

- [ ] **Step 2 : Installer les dépendances**

```bash
cd frontend
npm install \
  @tanstack/react-query@5 \
  axios \
  react-dropzone \
  sonner \
  @tanstack/react-query-devtools
```

- [ ] **Step 3 : Initialiser shadcn/ui**

```bash
npx shadcn@latest init
```

Répondre :
- Style: Default
- Base color: Slate
- CSS variables: Yes

- [ ] **Step 4 : Installer les composants shadcn nécessaires**

```bash
npx shadcn@latest add button table badge dialog form input label select switch card separator
```

- [ ] **Step 5 : Installer les dépendances de test**

```bash
npm install -D vitest @vitejs/plugin-react jsdom @testing-library/react \
  @testing-library/jest-dom msw@2 \
  @playwright/test
npx playwright install --with-deps chromium
```

- [ ] **Step 6 : Configurer Vitest**

Créer `frontend/vitest.config.ts` :
```typescript
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import path from 'path'

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./vitest.setup.ts'],
    globals: true,
  },
  resolve: {
    alias: { '@': path.resolve(__dirname, '.') },
  },
})
```

Créer `frontend/vitest.setup.ts` :
```typescript
import '@testing-library/jest-dom'
```

- [ ] **Step 7 : Créer .env.local**

```bash
# frontend/.env.local
NEXT_PUBLIC_APP_URL=http://localhost:3000
BACKEND_URL=http://localhost:8000
JWT_SECRET=changeme_same_as_backend_secret_key
```

- [ ] **Step 8 : Vérifier que le projet démarre**

```bash
npm run dev
```

Attendu : `http://localhost:3000` accessible (page Next.js par défaut)

- [ ] **Step 9 : Commit**

```bash
git add frontend/
git commit -m "feat: frontend setup — Next.js 14, shadcn/ui, TanStack Query, Vitest"
```

---

## Task 3 : Auth — middleware + login page + API routes

**Files:**
- Create: `frontend/middleware.ts`
- Create: `frontend/app/api/auth/login/route.ts`
- Create: `frontend/app/api/auth/logout/route.ts`
- Create: `frontend/app/(auth)/login/page.tsx`

- [ ] **Step 1 : Créer le middleware de protection**

```typescript
// frontend/middleware.ts
import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

export function middleware(request: NextRequest) {
  const token = request.cookies.get('token')?.value
  const isLoginPage = request.nextUrl.pathname.startsWith('/login')

  if (!token && !isLoginPage) {
    return NextResponse.redirect(new URL('/login', request.url))
  }
  if (token && isLoginPage) {
    return NextResponse.redirect(new URL('/', request.url))
  }
  return NextResponse.next()
}

export const config = {
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico).*)'],
}
```

- [ ] **Step 2 : Créer l'API route de login**

```typescript
// frontend/app/api/auth/login/route.ts
import { NextRequest, NextResponse } from 'next/server'

export async function POST(req: NextRequest) {
  const body = await req.json()

  let res: Response
  try {
    res = await fetch(`${process.env.BACKEND_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
  } catch {
    return NextResponse.json({ error: 'Backend inaccessible' }, { status: 503 })
  }

  if (!res.ok) {
    return NextResponse.json({ error: 'Identifiants invalides' }, { status: 401 })
  }

  const { access_token } = await res.json()
  const response = NextResponse.json({ success: true })
  response.cookies.set('token', access_token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 60 * 60 * 8,
    path: '/',
  })
  return response
}
```

- [ ] **Step 3 : Créer l'API route de logout**

```typescript
// frontend/app/api/auth/logout/route.ts
import { NextResponse } from 'next/server'

export async function POST() {
  const response = NextResponse.json({ success: true })
  response.cookies.delete('token')
  return response
}
```

- [ ] **Step 4 : Créer la page de login**

Créer `frontend/app/(auth)/login/page.tsx` :
```tsx
'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { toast } from 'sonner'

export default function LoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError('')

    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    })

    if (res.ok) {
      router.push('/')
    } else {
      setError('Email ou mot de passe incorrect.')
      toast.error('Connexion échouée')
    }
    setLoading(false)
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle className="text-2xl">Relances PME</CardTitle>
          <p className="text-sm text-muted-foreground">Connectez-vous à votre espace admin</p>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
                autoFocus
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="password">Mot de passe</Label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
              />
            </div>
            {error && <p className="text-sm text-destructive">{error}</p>}
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? 'Connexion…' : 'Se connecter'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
```

- [ ] **Step 5 : Créer le layout (auth)**

Créer `frontend/app/(auth)/layout.tsx` :
```tsx
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
```

- [ ] **Step 6 : Vérifier manuellement**

```bash
npm run dev
```

Ouvrir `http://localhost:3000` → doit rediriger vers `/login`.  
Tenter un login avec de mauvaises credentials → message d'erreur affiché.

- [ ] **Step 7 : Commit**

```bash
git add frontend/middleware.ts \
        frontend/app/api/auth/ \
        frontend/app/\(auth\)/
git commit -m "feat: auth — middleware JWT httpOnly + login page"
```

---

## Task 4 : Proxy API Route

**Files:**
- Create: `frontend/app/api/proxy/[...path]/route.ts`

- [ ] **Step 1 : Créer le proxy**

```typescript
// frontend/app/api/proxy/[...path]/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'

const BACKEND_URL = process.env.BACKEND_URL!

async function handler(
  req: NextRequest,
  { params }: { params: { path: string[] } }
) {
  const token = (await cookies()).get('token')?.value
  const path = params.path.join('/')
  const search = req.nextUrl.search
  const url = `${BACKEND_URL}/${path}${search}`

  const contentType = req.headers.get('content-type') ?? ''
  const headers: Record<string, string> = {}

  // Ne pas forcer Content-Type pour multipart (le boundary est dans l'header original)
  if (contentType && !contentType.startsWith('multipart/form-data')) {
    headers['Content-Type'] = contentType
  }
  if (token) {
    headers['Authorization'] = `Bearer ${token}`
  }

  const isBodyMethod = !['GET', 'HEAD'].includes(req.method)
  const body = isBodyMethod ? await req.blob() : undefined

  let backendRes: Response
  try {
    backendRes = await fetch(url, { method: req.method, headers, body })
  } catch {
    return NextResponse.json({ error: 'Backend inaccessible' }, { status: 503 })
  }

  const text = await backendRes.text()
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    data = text
  }
  return NextResponse.json(data, { status: backendRes.status })
}

export const GET = handler
export const POST = handler
export const PUT = handler
export const PATCH = handler
export const DELETE = handler
```

- [ ] **Step 2 : Vérifier le proxy manuellement**

Backend démarré (`uvicorn app.main:app --reload` dans `backend/`), puis :
```bash
curl -s http://localhost:3000/api/proxy/health
```

Attendu : `{"status":"ok"}`

- [ ] **Step 3 : Commit**

```bash
git add frontend/app/api/proxy/
git commit -m "feat: proxy API route — relaie vers FastAPI avec JWT httpOnly"
```

---

## Task 5 : Axios instance + TanStack Query hooks

**Files:**
- Create: `frontend/lib/api.ts`
- Create: `frontend/lib/queries/useFactures.ts`
- Create: `frontend/lib/queries/useRelances.ts`
- Create: `frontend/lib/queries/useRegles.ts`
- Create: `frontend/lib/queries/useClients.ts`
- Create: `frontend/lib/queries/usePmes.ts`
- Create: `frontend/lib/utils.ts`

- [ ] **Step 1 : Écrire le test des utils**

Créer `frontend/__tests__/utils.test.ts` :
```typescript
import { describe, it, expect } from 'vitest'
import { getRiskColor, formatMontant } from '@/lib/utils'

describe('getRiskColor', () => {
  it('retourne green pour score < 0.3', () => {
    expect(getRiskColor(0.1)).toBe('green')
    expect(getRiskColor(0.29)).toBe('green')
  })
  it('retourne orange pour 0.3 <= score < 0.6', () => {
    expect(getRiskColor(0.3)).toBe('orange')
    expect(getRiskColor(0.59)).toBe('orange')
  })
  it('retourne red pour score >= 0.6', () => {
    expect(getRiskColor(0.6)).toBe('red')
    expect(getRiskColor(1.0)).toBe('red')
  })
})

describe('formatMontant', () => {
  it('formate en euros', () => {
    expect(formatMontant(1500)).toBe('1 500,00 €')
  })
})
```

- [ ] **Step 2 : Vérifier que le test échoue**

```bash
cd frontend && npx vitest run __tests__/utils.test.ts
```

Attendu : FAIL (module inexistant)

- [ ] **Step 3 : Créer lib/utils.ts**

```typescript
// frontend/lib/utils.ts
import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function getRiskColor(score: number): 'green' | 'orange' | 'red' {
  if (score < 0.3) return 'green'
  if (score < 0.6) return 'orange'
  return 'red'
}

export function formatMontant(montant: number): string {
  return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(montant)
}
```

- [ ] **Step 4 : Vérifier que le test passe**

```bash
npx vitest run __tests__/utils.test.ts
```

Attendu : 5 tests PASSED

- [ ] **Step 5 : Créer lib/api.ts**

```typescript
// frontend/lib/api.ts
import axios from 'axios'

const api = axios.create({ baseURL: '/api/proxy' })

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && typeof window !== 'undefined') {
      window.location.href = '/login'
    }
    return Promise.reject(error)
  }
)

export default api
```

- [ ] **Step 6 : Créer lib/queries/usePmes.ts**

```typescript
// frontend/lib/queries/usePmes.ts
import { useQuery } from '@tanstack/react-query'
import api from '@/lib/api'

export interface Pme {
  id: number
  nom: string
  email: string
}

export function usePmes() {
  return useQuery<Pme[]>({
    queryKey: ['pmes'],
    queryFn: async () => {
      const { data } = await api.get('/pmes/')
      return data
    },
  })
}
```

- [ ] **Step 7 : Créer lib/queries/useFactures.ts**

```typescript
// frontend/lib/queries/useFactures.ts
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '@/lib/api'

export interface Facture {
  id: number
  numero: string
  montant: number
  date_emission: string
  date_echeance: string
  statut: 'impayee' | 'partiellement_payee' | 'payee' | 'en_litige'
  client_id: number
  jours_retard: number
}

export interface ImportResult {
  imported: number
  errors: string[]
}

export function useFacturesImpayes(pmeId: number | null) {
  return useQuery<Facture[]>({
    queryKey: ['factures', 'impayes', pmeId],
    queryFn: async () => {
      const { data } = await api.get(`/factures/impayes?pme_id=${pmeId}`)
      return data
    },
    enabled: !!pmeId,
    refetchInterval: 60_000,
  })
}

export function useImportCsv(pmeId: number | null) {
  const queryClient = useQueryClient()
  return useMutation<ImportResult, Error, File>({
    mutationFn: async (file: File) => {
      const form = new FormData()
      form.append('file', file)
      form.append('pme_id', String(pmeId))
      const { data } = await api.post('/factures/import-csv', form)
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['factures', 'impayes', pmeId] })
    },
  })
}
```

- [ ] **Step 8 : Créer lib/queries/useRelances.ts**

```typescript
// frontend/lib/queries/useRelances.ts
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '@/lib/api'

export interface Relance {
  id: number
  facture_id: number
  etape: number
  canal: 'email' | 'sms' | 'courrier'
  statut: 'en_attente' | 'validation_requise' | 'envoye' | 'echec'
  contenu: string | null
  date_envoi: string | null
}

export function useRelancesEnAttente(pmeId: number | null) {
  return useQuery<Relance[]>({
    queryKey: ['relances', 'validation', pmeId],
    queryFn: async () => {
      const { data } = await api.get(`/relances/en-attente-validation?pme_id=${pmeId}`)
      return data
    },
    enabled: !!pmeId,
    refetchInterval: 30_000,
  })
}

export function useValiderRelance(pmeId: number | null) {
  const queryClient = useQueryClient()
  return useMutation<void, Error, number>({
    mutationFn: async (relanceId: number) => {
      await api.post(`/relances/${relanceId}/valider`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['relances', 'validation', pmeId] })
    },
  })
}

export function useRefuserRelance(pmeId: number | null) {
  const queryClient = useQueryClient()
  return useMutation<void, Error, number>({
    mutationFn: async (relanceId: number) => {
      await api.post(`/relances/${relanceId}/refuser`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['relances', 'validation', pmeId] })
    },
  })
}
```

- [ ] **Step 9 : Créer lib/queries/useRegles.ts**

```typescript
// frontend/lib/queries/useRegles.ts
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '@/lib/api'

export interface Regle {
  id: number
  pme_id: number
  etape: number
  delai_jours: number
  canal: 'email' | 'sms' | 'courrier'
  validation_requise: boolean
}

export interface RegleCreate {
  etape: number
  delai_jours: number
  canal: 'email' | 'sms' | 'courrier'
  validation_requise: boolean
}

export function useRegles(pmeId: number | null) {
  return useQuery<Regle[]>({
    queryKey: ['regles', pmeId],
    queryFn: async () => {
      const { data } = await api.get(`/regles/?pme_id=${pmeId}`)
      return data
    },
    enabled: !!pmeId,
  })
}

export function useCreateRegle(pmeId: number | null) {
  const queryClient = useQueryClient()
  return useMutation<Regle, Error, RegleCreate>({
    mutationFn: async (regle: RegleCreate) => {
      const { data } = await api.post(`/regles/?pme_id=${pmeId}`, regle)
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['regles', pmeId] })
    },
  })
}

export function useDeleteRegle(pmeId: number | null) {
  const queryClient = useQueryClient()
  return useMutation<void, Error, number>({
    mutationFn: async (regleId: number) => {
      await api.delete(`/regles/${regleId}`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['regles', pmeId] })
    },
  })
}
```

- [ ] **Step 10 : Créer lib/queries/useClients.ts**

```typescript
// frontend/lib/queries/useClients.ts
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '@/lib/api'

export interface Client {
  id: number
  nom: string
  email: string
  telephone: string | null
  score_risque: number
  en_pause: boolean
}

export function useClients(pmeId: number | null) {
  return useQuery<Client[]>({
    queryKey: ['clients', pmeId],
    queryFn: async () => {
      const { data } = await api.get(`/clients/?pme_id=${pmeId}`)
      return data
    },
    enabled: !!pmeId,
  })
}

export function useTogglePause(pmeId: number | null) {
  const queryClient = useQueryClient()
  return useMutation<{ client_id: number; en_pause: boolean }, Error, number>({
    mutationFn: async (clientId: number) => {
      const { data } = await api.post(`/clients/${clientId}/pause`)
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['clients', pmeId] })
    },
  })
}
```

- [ ] **Step 11 : Commit**

```bash
git add frontend/lib/ frontend/__tests__/utils.test.ts
git commit -m "feat: Axios instance + TanStack Query hooks + utils"
```

---

## Task 6 : PmeContext + Layout dashboard

**Files:**
- Create: `frontend/lib/pme-context.tsx`
- Create: `frontend/components/layout/Sidebar.tsx`
- Create: `frontend/components/layout/PmeSelector.tsx`
- Create: `frontend/app/(dashboard)/layout.tsx`
- Create: `frontend/app/layout.tsx`

- [ ] **Step 1 : Créer le root layout**

```tsx
// frontend/app/layout.tsx
import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'
import { Toaster } from 'sonner'

const inter = Inter({ subsets: ['latin'] })

export const metadata: Metadata = {
  title: 'Relances PME',
  description: 'Gestion des relances impayées',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body className={inter.className}>
        {children}
        <Toaster richColors position="top-right" />
      </body>
    </html>
  )
}
```

- [ ] **Step 2 : Créer lib/pme-context.tsx**

```tsx
// frontend/lib/pme-context.tsx
'use client'
import { createContext, useContext, useState, useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { usePmes, type Pme } from '@/lib/queries/usePmes'

interface PmeContextType {
  pmeId: number | null
  pme: Pme | null
  pmes: Pme[]
  setPmeId: (id: number) => void
}

const PmeContext = createContext<PmeContextType | null>(null)

export function PmeProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient()
  const [pmeId, setPmeIdState] = useState<number | null>(null)
  const { data: pmes = [] } = usePmes()

  useEffect(() => {
    if (pmes.length > 0 && pmeId === null) {
      setPmeIdState(pmes[0].id)
    }
  }, [pmes, pmeId])

  function setPmeId(id: number) {
    setPmeIdState(id)
    queryClient.invalidateQueries()
  }

  const pme = pmes.find(p => p.id === pmeId) ?? null

  return (
    <PmeContext.Provider value={{ pmeId, pme, pmes, setPmeId }}>
      {children}
    </PmeContext.Provider>
  )
}

export function usePme() {
  const ctx = useContext(PmeContext)
  if (!ctx) throw new Error('usePme must be used inside PmeProvider')
  return ctx
}
```

- [ ] **Step 3 : Créer PmeSelector.tsx**

```tsx
// frontend/components/layout/PmeSelector.tsx
'use client'
import { usePme } from '@/lib/pme-context'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

export function PmeSelector() {
  const { pmeId, pmes, setPmeId } = usePme()

  if (pmes.length === 0) return null

  return (
    <Select
      value={pmeId?.toString() ?? ''}
      onValueChange={(v) => setPmeId(Number(v))}
    >
      <SelectTrigger className="w-full">
        <SelectValue placeholder="Sélectionner une PME" />
      </SelectTrigger>
      <SelectContent>
        {pmes.map(p => (
          <SelectItem key={p.id} value={p.id.toString()}>
            {p.nom}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
```

- [ ] **Step 4 : Créer Sidebar.tsx**

```tsx
// frontend/components/layout/Sidebar.tsx
'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useRelancesEnAttente } from '@/lib/queries/useRelances'
import { usePme } from '@/lib/pme-context'
import { PmeSelector } from './PmeSelector'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'

const navItems = [
  { href: '/', label: 'Dashboard', icon: '📊' },
  { href: '/factures', label: 'Factures impayées', icon: '📄' },
  { href: '/clients', label: 'Clients', icon: '👤' },
  { href: '/relances', label: 'File de validation', icon: '📬' },
  { href: '/regles', label: 'Règles de relance', icon: '⚙️' },
]

export function Sidebar() {
  const pathname = usePathname()
  const { pmeId } = usePme()
  const { data: relances = [] } = useRelancesEnAttente(pmeId)
  const nbEnAttente = relances.length

  async function handleLogout() {
    await fetch('/api/auth/logout', { method: 'POST' })
    window.location.href = '/login'
  }

  return (
    <aside className="w-64 bg-slate-900 text-slate-100 flex flex-col h-screen">
      <div className="p-4 border-b border-slate-700">
        <h1 className="text-lg font-bold">Relances PME</h1>
      </div>
      <div className="p-4 border-b border-slate-700">
        <PmeSelector />
      </div>
      <nav className="flex-1 p-4 space-y-1">
        {navItems.map(item => (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              'flex items-center gap-2 px-3 py-2 rounded-md text-sm transition-colors',
              pathname === item.href
                ? 'bg-slate-700 text-white'
                : 'text-slate-300 hover:bg-slate-800 hover:text-white'
            )}
          >
            <span>{item.icon}</span>
            <span>{item.label}</span>
            {item.href === '/relances' && nbEnAttente > 0 && (
              <Badge variant="destructive" className="ml-auto text-xs">
                {nbEnAttente}
              </Badge>
            )}
          </Link>
        ))}
      </nav>
      <div className="p-4 border-t border-slate-700">
        <button
          onClick={handleLogout}
          className="text-sm text-slate-400 hover:text-white w-full text-left"
        >
          Se déconnecter
        </button>
      </div>
    </aside>
  )
}
```

- [ ] **Step 5 : Créer le dashboard layout**

```tsx
// frontend/app/(dashboard)/layout.tsx
'use client'
import { useState } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { PmeProvider } from '@/lib/pme-context'
import { Sidebar } from '@/components/layout/Sidebar'

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(() => new QueryClient({
    defaultOptions: {
      queries: { staleTime: 30_000, retry: 1 },
    },
  }))

  return (
    <QueryClientProvider client={queryClient}>
      <PmeProvider>
        <div className="flex h-screen bg-slate-50">
          <Sidebar />
          <main className="flex-1 overflow-auto p-6">
            {children}
          </main>
        </div>
      </PmeProvider>
    </QueryClientProvider>
  )
}
```

- [ ] **Step 6 : Vérifier visuellement**

```bash
npm run dev
```

Se connecter sur `http://localhost:3000` → sidebar visible, sélecteur PME en haut.

- [ ] **Step 7 : Commit**

```bash
git add frontend/lib/pme-context.tsx \
        frontend/components/layout/ \
        frontend/app/\(dashboard\)/layout.tsx \
        frontend/app/layout.tsx
git commit -m "feat: PmeContext + Sidebar + layout dashboard"
```

---

## Task 7 : Page Dashboard (KPIs)

**Files:**
- Create: `frontend/app/(dashboard)/page.tsx`

- [ ] **Step 1 : Créer la page dashboard**

```tsx
// frontend/app/(dashboard)/page.tsx
'use client'
import { usePme } from '@/lib/pme-context'
import { useFacturesImpayes } from '@/lib/queries/useFactures'
import { useRelancesEnAttente } from '@/lib/queries/useRelances'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { formatMontant } from '@/lib/utils'

export default function DashboardPage() {
  const { pmeId, pme } = usePme()
  const { data: factures = [], isLoading: loadFact } = useFacturesImpayes(pmeId)
  const { data: relances = [], isLoading: loadRel } = useRelancesEnAttente(pmeId)

  const montantTotal = factures.reduce((s, f) => s + f.montant, 0)
  const top5 = [...factures].sort((a, b) => b.jours_retard - a.jours_retard).slice(0, 5)

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Dashboard</h2>
        {pme && <p className="text-muted-foreground">{pme.nom}</p>}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Factures impayées
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">{loadFact ? '…' : factures.length}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Montant total en retard
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold text-destructive">
              {loadFact ? '…' : formatMontant(montantTotal)}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Courriers en attente de validation
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold text-orange-500">
              {loadRel ? '…' : relances.length}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Top 5 factures les plus en retard</CardTitle>
        </CardHeader>
        <CardContent>
          {loadFact ? (
            <p className="text-muted-foreground">Chargement…</p>
          ) : top5.length === 0 ? (
            <p className="text-muted-foreground">Aucune facture impayée.</p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b">
                  <th className="text-left py-2">Numéro</th>
                  <th className="text-right py-2">Montant</th>
                  <th className="text-right py-2">Retard (jours)</th>
                </tr>
              </thead>
              <tbody>
                {top5.map(f => (
                  <tr key={f.id} className="border-b last:border-0">
                    <td className="py-2">{f.numero}</td>
                    <td className="text-right">{formatMontant(f.montant)}</td>
                    <td className="text-right font-medium text-destructive">
                      {f.jours_retard}j
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
```

- [ ] **Step 2 : Vérifier visuellement**

```bash
npm run dev
```

Naviguer vers `http://localhost:3000` → 3 KPI cards + tableau visible.

- [ ] **Step 3 : Commit**

```bash
git add frontend/app/\(dashboard\)/page.tsx
git commit -m "feat: dashboard page — KPI cards + top 5 factures en retard"
```

---

## Task 8 : Page Factures (tableau + import CSV)

**Files:**
- Create: `frontend/components/features/factures/FacturesTable.tsx`
- Create: `frontend/components/features/factures/CsvUpload.tsx`
- Create: `frontend/app/(dashboard)/factures/page.tsx`

- [ ] **Step 1 : Créer FacturesTable.tsx**

```tsx
// frontend/components/features/factures/FacturesTable.tsx
'use client'
import { useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { formatMontant } from '@/lib/utils'
import type { Facture } from '@/lib/queries/useFactures'

const STATUT_LABELS: Record<string, string> = {
  impayee: 'Impayée',
  partiellement_payee: 'Partiel',
  payee: 'Payée',
  en_litige: 'En litige',
}

const STATUT_VARIANTS: Record<string, 'destructive' | 'secondary' | 'outline' | 'default'> = {
  impayee: 'destructive',
  partiellement_payee: 'secondary',
  payee: 'default',
  en_litige: 'outline',
}

type SortKey = 'jours_retard' | 'montant' | 'numero'

interface Props {
  factures: Facture[]
}

export function FacturesTable({ factures }: Props) {
  const [sortKey, setSortKey] = useState<SortKey>('jours_retard')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc')
  const [filterStatut, setFilterStatut] = useState<string>('all')

  function toggleSort(key: SortKey) {
    if (sortKey === key) {
      setSortDir(d => d === 'asc' ? 'desc' : 'asc')
    } else {
      setSortKey(key)
      setSortDir('desc')
    }
  }

  const filtered = factures.filter(f => filterStatut === 'all' || f.statut === filterStatut)
  const sorted = [...filtered].sort((a, b) => {
    const mul = sortDir === 'asc' ? 1 : -1
    if (sortKey === 'numero') return mul * a.numero.localeCompare(b.numero)
    return mul * (a[sortKey] - b[sortKey])
  })

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        {['all', 'impayee', 'partiellement_payee', 'en_litige'].map(s => (
          <button
            key={s}
            onClick={() => setFilterStatut(s)}
            className={`px-3 py-1 rounded-full text-xs border transition-colors ${
              filterStatut === s ? 'bg-slate-900 text-white' : 'hover:bg-slate-100'
            }`}
          >
            {s === 'all' ? 'Tous' : STATUT_LABELS[s]}
          </button>
        ))}
      </div>

      <table className="w-full text-sm border rounded-lg overflow-hidden">
        <thead className="bg-slate-100">
          <tr>
            <th
              className="text-left px-4 py-3 cursor-pointer select-none"
              onClick={() => toggleSort('numero')}
            >
              Numéro {sortKey === 'numero' ? (sortDir === 'asc' ? '↑' : '↓') : ''}
            </th>
            <th className="text-left px-4 py-3">Client</th>
            <th
              className="text-right px-4 py-3 cursor-pointer select-none"
              onClick={() => toggleSort('montant')}
            >
              Montant {sortKey === 'montant' ? (sortDir === 'asc' ? '↑' : '↓') : ''}
            </th>
            <th
              className="text-right px-4 py-3 cursor-pointer select-none"
              onClick={() => toggleSort('jours_retard')}
            >
              Retard {sortKey === 'jours_retard' ? (sortDir === 'asc' ? '↑' : '↓') : ''}
            </th>
            <th className="text-left px-4 py-3">Statut</th>
          </tr>
        </thead>
        <tbody>
          {sorted.length === 0 ? (
            <tr>
              <td colSpan={5} className="text-center py-8 text-muted-foreground">
                Aucune facture.
              </td>
            </tr>
          ) : sorted.map(f => (
            <tr key={f.id} className="border-t hover:bg-slate-50">
              <td className="px-4 py-3 font-mono text-xs">{f.numero}</td>
              <td className="px-4 py-3">{f.client_id}</td>
              <td className="px-4 py-3 text-right">{formatMontant(f.montant)}</td>
              <td className="px-4 py-3 text-right font-medium text-destructive">
                {f.jours_retard}j
              </td>
              <td className="px-4 py-3">
                <Badge variant={STATUT_VARIANTS[f.statut]}>
                  {STATUT_LABELS[f.statut]}
                </Badge>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
```

- [ ] **Step 2 : Créer CsvUpload.tsx**

```tsx
// frontend/components/features/factures/CsvUpload.tsx
'use client'
import { useState, useCallback } from 'react'
import { useDropzone } from 'react-dropzone'
import { Button } from '@/components/ui/button'
import { toast } from 'sonner'
import type { ImportResult } from '@/lib/queries/useFactures'

interface Props {
  onImport: (file: File) => Promise<ImportResult>
  loading: boolean
}

export function CsvUpload({ onImport, loading }: Props) {
  const [preview, setPreview] = useState<{ file: File; lines: number } | null>(null)
  const [result, setResult] = useState<ImportResult | null>(null)

  const onDrop = useCallback((acceptedFiles: File[]) => {
    const file = acceptedFiles[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = (e) => {
      const text = e.target?.result as string
      const lines = text.split('\n').filter(l => l.trim()).length - 1 // -1 for header
      setPreview({ file, lines })
      setResult(null)
    }
    reader.readAsText(file)
  }, [])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'text/csv': ['.csv'] },
    maxFiles: 1,
  })

  async function handleConfirm() {
    if (!preview) return
    try {
      const res = await onImport(preview.file)
      setResult(res)
      setPreview(null)
      if (res.errors.length === 0) {
        toast.success(`${res.imported} factures importées avec succès.`)
      } else {
        toast.warning(`${res.imported} importées, ${res.errors.length} erreurs.`)
      }
    } catch {
      toast.error('Erreur lors de l\'import CSV.')
    }
  }

  return (
    <div className="space-y-3">
      <div
        {...getRootProps()}
        className={`border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition-colors ${
          isDragActive ? 'border-blue-500 bg-blue-50' : 'border-slate-300 hover:border-slate-400'
        }`}
      >
        <input {...getInputProps()} />
        <p className="text-sm text-muted-foreground">
          {isDragActive
            ? 'Déposez le fichier ici…'
            : 'Glissez un fichier CSV ou cliquez pour sélectionner'}
        </p>
        <p className="text-xs text-muted-foreground mt-1">
          Colonnes requises : numero, client_nom, client_email, montant, date_emission, date_echeance
        </p>
      </div>

      {preview && (
        <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-lg border text-sm">
          <span className="font-medium">{preview.file.name}</span>
          <span className="text-muted-foreground">{preview.lines} lignes détectées</span>
          <Button size="sm" onClick={handleConfirm} disabled={loading}>
            {loading ? 'Import…' : 'Confirmer l\'import'}
          </Button>
          <Button size="sm" variant="outline" onClick={() => setPreview(null)}>
            Annuler
          </Button>
        </div>
      )}

      {result && result.errors.length > 0 && (
        <div className="space-y-1">
          <p className="text-sm font-medium text-destructive">Erreurs d'import :</p>
          {result.errors.map((err, i) => (
            <p key={i} className="text-xs text-destructive bg-red-50 px-3 py-1 rounded">
              {err}
            </p>
          ))}
        </div>
      )}
    </div>
  )
}
```

- [ ] **Step 3 : Créer la page factures**

```tsx
// frontend/app/(dashboard)/factures/page.tsx
'use client'
import { usePme } from '@/lib/pme-context'
import { useFacturesImpayes, useImportCsv } from '@/lib/queries/useFactures'
import { FacturesTable } from '@/components/features/factures/FacturesTable'
import { CsvUpload } from '@/components/features/factures/CsvUpload'

export default function FacturesPage() {
  const { pmeId } = usePme()
  const { data: factures = [], isLoading } = useFacturesImpayes(pmeId)
  const importMutation = useImportCsv(pmeId)

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold">Factures impayées</h2>
      <CsvUpload
        onImport={(file) => importMutation.mutateAsync(file)}
        loading={importMutation.isPending}
      />
      {isLoading ? (
        <p className="text-muted-foreground">Chargement…</p>
      ) : (
        <FacturesTable factures={factures} />
      )}
    </div>
  )
}
```

- [ ] **Step 4 : Vérifier visuellement**

```bash
npm run dev
```

Naviguer vers `/factures` → zone drag-and-drop visible + tableau.

- [ ] **Step 5 : Commit**

```bash
git add frontend/components/features/factures/ \
        frontend/app/\(dashboard\)/factures/
git commit -m "feat: page Factures — tableau triable + import CSV drag-and-drop"
```

---

## Task 9 : Page Clients

**Files:**
- Create: `frontend/components/features/clients/ClientsTable.tsx`
- Create: `frontend/app/(dashboard)/clients/page.tsx`

- [ ] **Step 1 : Créer ClientsTable.tsx**

```tsx
// frontend/components/features/clients/ClientsTable.tsx
'use client'
import { useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { toast } from 'sonner'
import { getRiskColor } from '@/lib/utils'
import type { Client } from '@/lib/queries/useClients'

interface Props {
  clients: Client[]
  onTogglePause: (clientId: number) => Promise<unknown>
}

export function ClientsTable({ clients, onTogglePause }: Props) {
  const [confirmClient, setConfirmClient] = useState<Client | null>(null)
  const [loading, setLoading] = useState(false)

  const riskBadgeClass: Record<string, string> = {
    green: 'bg-green-100 text-green-800',
    orange: 'bg-orange-100 text-orange-800',
    red: 'bg-red-100 text-red-800',
  }

  async function handleConfirmPause() {
    if (!confirmClient) return
    setLoading(true)
    try {
      await onTogglePause(confirmClient.id)
      toast.success(
        confirmClient.en_pause
          ? `${confirmClient.nom} réactivé.`
          : `${confirmClient.nom} mis en pause.`
      )
    } catch {
      toast.error('Erreur lors de la mise en pause.')
    }
    setLoading(false)
    setConfirmClient(null)
  }

  return (
    <>
      <table className="w-full text-sm border rounded-lg overflow-hidden">
        <thead className="bg-slate-100">
          <tr>
            <th className="text-left px-4 py-3">Nom</th>
            <th className="text-left px-4 py-3">Email</th>
            <th className="text-center px-4 py-3">Score risque</th>
            <th className="text-center px-4 py-3">Pause</th>
          </tr>
        </thead>
        <tbody>
          {clients.length === 0 ? (
            <tr>
              <td colSpan={4} className="text-center py-8 text-muted-foreground">
                Aucun client.
              </td>
            </tr>
          ) : clients.map(c => {
            const color = getRiskColor(c.score_risque)
            return (
              <tr key={c.id} className="border-t hover:bg-slate-50">
                <td className="px-4 py-3 font-medium">{c.nom}</td>
                <td className="px-4 py-3 text-muted-foreground">{c.email}</td>
                <td className="px-4 py-3 text-center">
                  <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${riskBadgeClass[color]}`}>
                    {c.score_risque.toFixed(2)}
                  </span>
                </td>
                <td className="px-4 py-3 text-center">
                  <Switch
                    checked={c.en_pause}
                    onCheckedChange={() => setConfirmClient(c)}
                  />
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>

      <Dialog open={!!confirmClient} onOpenChange={() => setConfirmClient(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {confirmClient?.en_pause ? 'Réactiver' : 'Mettre en pause'} {confirmClient?.nom}
            </DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            {confirmClient?.en_pause
              ? 'Les relances reprendront automatiquement pour ce client.'
              : 'Les relances seront suspendues pour ce client jusqu\'à réactivation.'}
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmClient(null)}>
              Annuler
            </Button>
            <Button onClick={handleConfirmPause} disabled={loading}>
              Confirmer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
```

- [ ] **Step 2 : Créer la page clients**

```tsx
// frontend/app/(dashboard)/clients/page.tsx
'use client'
import { usePme } from '@/lib/pme-context'
import { useClients, useTogglePause } from '@/lib/queries/useClients'
import { ClientsTable } from '@/components/features/clients/ClientsTable'

export default function ClientsPage() {
  const { pmeId } = usePme()
  const { data: clients = [], isLoading } = useClients(pmeId)
  const toggleMutation = useTogglePause(pmeId)

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold">Clients</h2>
      {isLoading ? (
        <p className="text-muted-foreground">Chargement…</p>
      ) : (
        <ClientsTable
          clients={clients}
          onTogglePause={(id) => toggleMutation.mutateAsync(id)}
        />
      )}
    </div>
  )
}
```

- [ ] **Step 3 : Vérifier visuellement**

```bash
npm run dev
```

Naviguer vers `/clients` → tableau avec badge de risque coloré + switch de pause.

- [ ] **Step 4 : Commit**

```bash
git add frontend/components/features/clients/ \
        frontend/app/\(dashboard\)/clients/
git commit -m "feat: page Clients — tableau + badge risque + toggle pause"
```

---

## Task 10 : Page File de validation (relances)

**Files:**
- Create: `frontend/components/features/relances/RelanceCard.tsx`
- Create: `frontend/app/(dashboard)/relances/page.tsx`

- [ ] **Step 1 : Créer RelanceCard.tsx**

```tsx
// frontend/components/features/relances/RelanceCard.tsx
'use client'
import { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { toast } from 'sonner'
import type { Relance } from '@/lib/queries/useRelances'

const CANAL_LABELS: Record<string, string> = {
  email: 'Email',
  sms: 'SMS',
  courrier: 'Courrier AR',
}

interface Props {
  relance: Relance
  onValider: (id: number) => Promise<unknown>
  onRefuser: (id: number) => Promise<unknown>
}

export function RelanceCard({ relance, onValider, onRefuser }: Props) {
  const [action, setAction] = useState<'valider' | 'refuser' | null>(null)
  const [loading, setLoading] = useState(false)

  async function handleConfirm() {
    if (!action) return
    setLoading(true)
    try {
      if (action === 'valider') {
        await onValider(relance.id)
        toast.success('Courrier AR envoyé.')
      } else {
        await onRefuser(relance.id)
        toast.info('Relance refusée.')
      }
    } catch {
      toast.error('Erreur lors de l\'action.')
    }
    setLoading(false)
    setAction(null)
  }

  return (
    <>
      <Card>
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base">
              Facture #{relance.facture_id} — Étape {relance.etape}
            </CardTitle>
            <Badge variant="outline">{CANAL_LABELS[relance.canal]}</Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {relance.contenu && (
            <p className="text-sm text-muted-foreground line-clamp-3 bg-slate-50 p-3 rounded">
              {relance.contenu}
            </p>
          )}
          <div className="flex gap-2">
            <Button
              size="sm"
              onClick={() => setAction('valider')}
            >
              ✅ Valider et envoyer
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setAction('refuser')}
            >
              ❌ Refuser
            </Button>
          </div>
        </CardContent>
      </Card>

      <Dialog open={!!action} onOpenChange={() => setAction(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {action === 'valider' ? 'Confirmer l\'envoi' : 'Refuser la relance'}
            </DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            {action === 'valider'
              ? 'Le courrier AR sera envoyé au client. Cette action est irréversible.'
              : 'La relance sera annulée. Elle ne sera pas envoyée.'}
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAction(null)}>
              Annuler
            </Button>
            <Button
              variant={action === 'refuser' ? 'destructive' : 'default'}
              onClick={handleConfirm}
              disabled={loading}
            >
              Confirmer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
```

- [ ] **Step 2 : Créer la page relances**

```tsx
// frontend/app/(dashboard)/relances/page.tsx
'use client'
import { usePme } from '@/lib/pme-context'
import { useRelancesEnAttente, useValiderRelance, useRefuserRelance } from '@/lib/queries/useRelances'
import { RelanceCard } from '@/components/features/relances/RelanceCard'

export default function RelancesPage() {
  const { pmeId } = usePme()
  const { data: relances = [], isLoading } = useRelancesEnAttente(pmeId)
  const validerMutation = useValiderRelance(pmeId)
  const refuserMutation = useRefuserRelance(pmeId)

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold">File de validation</h2>
        {relances.length > 0 && (
          <span className="text-sm text-muted-foreground">
            {relances.length} courrier{relances.length > 1 ? 's' : ''} en attente
          </span>
        )}
      </div>

      {isLoading ? (
        <p className="text-muted-foreground">Chargement…</p>
      ) : relances.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <p className="text-4xl mb-3">📬</p>
          <p>Aucun courrier en attente de validation.</p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {relances.map(r => (
            <RelanceCard
              key={r.id}
              relance={r}
              onValider={(id) => validerMutation.mutateAsync(id)}
              onRefuser={(id) => refuserMutation.mutateAsync(id)}
            />
          ))}
        </div>
      )}
    </div>
  )
}
```

- [ ] **Step 3 : Vérifier visuellement**

```bash
npm run dev
```

Naviguer vers `/relances` → cards avec boutons Valider/Refuser.

- [ ] **Step 4 : Commit**

```bash
git add frontend/components/features/relances/ \
        frontend/app/\(dashboard\)/relances/
git commit -m "feat: page Relances — file de validation courriers AR"
```

---

## Task 11 : Page Règles de relance

**Files:**
- Create: `frontend/components/features/regles/ReglesTable.tsx`
- Create: `frontend/components/features/regles/RegleForm.tsx`
- Create: `frontend/app/(dashboard)/regles/page.tsx`

- [ ] **Step 1 : Créer ReglesTable.tsx**

```tsx
// frontend/components/features/regles/ReglesTable.tsx
'use client'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter
} from '@/components/ui/dialog'
import { toast } from 'sonner'
import type { Regle } from '@/lib/queries/useRegles'

const CANAL_LABELS: Record<string, string> = {
  email: 'Email',
  sms: 'SMS',
  courrier: 'Courrier AR',
}

interface Props {
  regles: Regle[]
  onDelete: (id: number) => Promise<unknown>
}

export function ReglesTable({ regles, onDelete }: Props) {
  const [confirmId, setConfirmId] = useState<number | null>(null)
  const [loading, setLoading] = useState(false)

  async function handleDelete() {
    if (!confirmId) return
    setLoading(true)
    try {
      await onDelete(confirmId)
      toast.success('Règle supprimée.')
    } catch {
      toast.error('Erreur lors de la suppression.')
    }
    setLoading(false)
    setConfirmId(null)
  }

  const sorted = [...regles].sort((a, b) => a.etape - b.etape)

  return (
    <>
      <table className="w-full text-sm border rounded-lg overflow-hidden">
        <thead className="bg-slate-100">
          <tr>
            <th className="text-left px-4 py-3">Étape</th>
            <th className="text-left px-4 py-3">Délai (jours)</th>
            <th className="text-left px-4 py-3">Canal</th>
            <th className="text-center px-4 py-3">Validation requise</th>
            <th className="px-4 py-3"></th>
          </tr>
        </thead>
        <tbody>
          {sorted.length === 0 ? (
            <tr>
              <td colSpan={5} className="text-center py-8 text-muted-foreground">
                Aucune règle configurée.
              </td>
            </tr>
          ) : sorted.map(r => (
            <tr key={r.id} className="border-t hover:bg-slate-50">
              <td className="px-4 py-3 font-medium">Étape {r.etape}</td>
              <td className="px-4 py-3">J+{r.delai_jours}</td>
              <td className="px-4 py-3">
                <Badge variant="secondary">{CANAL_LABELS[r.canal]}</Badge>
              </td>
              <td className="px-4 py-3 text-center">
                {r.validation_requise ? '✅' : '—'}
              </td>
              <td className="px-4 py-3 text-right">
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-destructive hover:text-destructive"
                  onClick={() => setConfirmId(r.id)}
                >
                  Supprimer
                </Button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <Dialog open={!!confirmId} onOpenChange={() => setConfirmId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Supprimer la règle</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Cette règle sera définitivement supprimée.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmId(null)}>
              Annuler
            </Button>
            <Button variant="destructive" onClick={handleDelete} disabled={loading}>
              Supprimer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
```

- [ ] **Step 2 : Créer RegleForm.tsx**

```tsx
// frontend/components/features/regles/RegleForm.tsx
'use client'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue
} from '@/components/ui/select'
import { toast } from 'sonner'
import type { RegleCreate } from '@/lib/queries/useRegles'

interface Props {
  onSubmit: (regle: RegleCreate) => Promise<unknown>
  loading: boolean
}

export function RegleForm({ onSubmit, loading }: Props) {
  const [etape, setEtape] = useState('')
  const [delai, setDelai] = useState('')
  const [canal, setCanal] = useState<'email' | 'sms' | 'courrier'>('email')
  const [validation, setValidation] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    if (!etape || !delai) {
      setError('Tous les champs sont requis.')
      return
    }
    try {
      await onSubmit({
        etape: Number(etape),
        delai_jours: Number(delai),
        canal,
        validation_requise: validation,
      })
      setEtape('')
      setDelai('')
      setCanal('email')
      setValidation(false)
      toast.success('Règle ajoutée.')
    } catch {
      toast.error('Erreur lors de l\'ajout.')
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-wrap gap-4 items-end p-4 border rounded-lg bg-slate-50">
      <div className="space-y-1">
        <Label htmlFor="etape">Étape</Label>
        <Input
          id="etape"
          type="number"
          min={1}
          value={etape}
          onChange={e => setEtape(e.target.value)}
          className="w-24"
          placeholder="1"
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor="delai">Délai (jours)</Label>
        <Input
          id="delai"
          type="number"
          min={1}
          value={delai}
          onChange={e => setDelai(e.target.value)}
          className="w-28"
          placeholder="7"
        />
      </div>
      <div className="space-y-1">
        <Label>Canal</Label>
        <Select value={canal} onValueChange={(v: 'email' | 'sms' | 'courrier') => setCanal(v)}>
          <SelectTrigger className="w-36">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="email">Email</SelectItem>
            <SelectItem value="sms">SMS</SelectItem>
            <SelectItem value="courrier">Courrier AR</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1">
        <Label htmlFor="validation">Validation requise</Label>
        <div className="flex items-center h-10">
          <Switch
            id="validation"
            checked={validation}
            onCheckedChange={setValidation}
          />
        </div>
      </div>
      {error && <p className="w-full text-sm text-destructive">{error}</p>}
      <Button type="submit" disabled={loading}>
        {loading ? 'Ajout…' : 'Ajouter la règle'}
      </Button>
    </form>
  )
}
```

- [ ] **Step 3 : Créer la page règles**

```tsx
// frontend/app/(dashboard)/regles/page.tsx
'use client'
import { usePme } from '@/lib/pme-context'
import { useRegles, useCreateRegle, useDeleteRegle } from '@/lib/queries/useRegles'
import { ReglesTable } from '@/components/features/regles/ReglesTable'
import { RegleForm } from '@/components/features/regles/RegleForm'

export default function ReglesPage() {
  const { pmeId } = usePme()
  const { data: regles = [], isLoading } = useRegles(pmeId)
  const createMutation = useCreateRegle(pmeId)
  const deleteMutation = useDeleteRegle(pmeId)

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold">Règles de relance</h2>
      <RegleForm
        onSubmit={(r) => createMutation.mutateAsync(r)}
        loading={createMutation.isPending}
      />
      {isLoading ? (
        <p className="text-muted-foreground">Chargement…</p>
      ) : (
        <ReglesTable
          regles={regles}
          onDelete={(id) => deleteMutation.mutateAsync(id)}
        />
      )}
    </div>
  )
}
```

- [ ] **Step 4 : Vérifier visuellement**

```bash
npm run dev
```

Naviguer vers `/regles` → formulaire d'ajout + tableau avec suppression.

- [ ] **Step 5 : Commit**

```bash
git add frontend/components/features/regles/ \
        frontend/app/\(dashboard\)/regles/
git commit -m "feat: page Règles — formulaire ajout + tableau suppression"
```

---

## Task 12 : Tests Vitest

**Files:**
- Create: `frontend/__tests__/useFactures.test.ts`

- [ ] **Step 1 : Configurer MSW**

Créer `frontend/__tests__/msw-handlers.ts` :
```typescript
import { http, HttpResponse } from 'msw'
import type { Facture } from '@/lib/queries/useFactures'

const mockFactures: Facture[] = [
  {
    id: 1,
    numero: 'FAC-001',
    montant: 1500,
    date_emission: '2026-01-01',
    date_echeance: '2026-02-01',
    statut: 'impayee',
    client_id: 1,
    jours_retard: 85,
  },
  {
    id: 2,
    numero: 'FAC-002',
    montant: 800,
    date_emission: '2026-01-15',
    date_echeance: '2026-02-15',
    statut: 'impayee',
    client_id: 2,
    jours_retard: 71,
  },
]

export const handlers = [
  http.get('/api/proxy/factures/impayes', () => {
    return HttpResponse.json(mockFactures)
  }),
]
```

Créer `frontend/__tests__/msw-server.ts` :
```typescript
import { setupServer } from 'msw/node'
import { handlers } from './msw-handlers'

export const server = setupServer(...handlers)
```

Mettre à jour `frontend/vitest.setup.ts` :
```typescript
import '@testing-library/jest-dom'
import { server } from './__tests__/msw-server'
import { beforeAll, afterAll, afterEach } from 'vitest'

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterEach(() => server.resetHandlers())
afterAll(() => server.close())
```

- [ ] **Step 2 : Écrire le test du hook useFacturesImpayes**

Créer `frontend/__tests__/useFactures.test.ts` :
```typescript
import { describe, it, expect } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createElement } from 'react'
import { useFacturesImpayes } from '@/lib/queries/useFactures'

function wrapper({ children }: { children: React.ReactNode }) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return createElement(QueryClientProvider, { client: queryClient }, children)
}

describe('useFacturesImpayes', () => {
  it('retourne les factures impayées', async () => {
    const { result } = renderHook(() => useFacturesImpayes(1), { wrapper })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    expect(result.current.data).toHaveLength(2)
    expect(result.current.data![0].numero).toBe('FAC-001')
    expect(result.current.data![0].jours_retard).toBe(85)
  })

  it('ne lance pas de requête si pmeId est null', () => {
    const { result } = renderHook(() => useFacturesImpayes(null), { wrapper })
    expect(result.current.fetchStatus).toBe('idle')
  })
})
```

- [ ] **Step 3 : Lancer les tests**

```bash
cd frontend && npx vitest run
```

Attendu : 7 tests PASSED (5 utils + 2 hooks)

- [ ] **Step 4 : Commit**

```bash
git add frontend/__tests__/ frontend/vitest.setup.ts
git commit -m "test: Vitest — utils + useFacturesImpayes avec MSW"
```

---

## Task 13 : Tests Playwright E2E

**Files:**
- Create: `frontend/e2e/login.spec.ts`
- Create: `frontend/e2e/csv-import.spec.ts`
- Create: `frontend/e2e/validate-relance.spec.ts`
- Create: `frontend/playwright.config.ts`

- [ ] **Step 1 : Créer playwright.config.ts**

```typescript
// frontend/playwright.config.ts
import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  retries: 0,
  use: {
    baseURL: 'http://localhost:3000',
    trace: 'on-first-retry',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
  ],
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:3000',
    reuseExistingServer: true,
  },
})
```

- [ ] **Step 2 : Écrire le test de login**

Créer `frontend/e2e/login.spec.ts` :
```typescript
import { test, expect } from '@playwright/test'

test.describe('Login', () => {
  test('redirige vers /login si non connecté', async ({ page }) => {
    await page.goto('/')
    await expect(page).toHaveURL(/\/login/)
  })

  test('affiche une erreur avec de mauvais credentials', async ({ page }) => {
    await page.goto('/login')
    await page.fill('#email', 'wrong@test.fr')
    await page.fill('#password', 'badpass')
    await page.click('button[type="submit"]')
    await expect(page.locator('.text-destructive')).toBeVisible()
  })

  test('redirige vers / après login réussi', async ({ page }) => {
    await page.goto('/login')
    await page.fill('#email', process.env.TEST_ADMIN_EMAIL ?? 'admin@relancespme.fr')
    await page.fill('#password', process.env.TEST_ADMIN_PASSWORD ?? 'adminpassword')
    await page.click('button[type="submit"]')
    await expect(page).toHaveURL('/')
    await expect(page.locator('text=Dashboard')).toBeVisible()
  })
})
```

- [ ] **Step 3 : Écrire le test d'import CSV**

Créer `frontend/e2e/csv-import.spec.ts` :
```typescript
import { test, expect } from '@playwright/test'
import path from 'path'
import fs from 'fs'
import os from 'os'

test.describe('Import CSV', () => {
  test.beforeEach(async ({ page }) => {
    // Login
    await page.goto('/login')
    await page.fill('#email', process.env.TEST_ADMIN_EMAIL ?? 'admin@relancespme.fr')
    await page.fill('#password', process.env.TEST_ADMIN_PASSWORD ?? 'adminpassword')
    await page.click('button[type="submit"]')
    await page.waitForURL('/')
  })

  test('importe un CSV valide et affiche le résultat', async ({ page }) => {
    // Créer un fichier CSV temporaire
    const csvContent = [
      'numero,client_nom,client_email,montant,date_emission,date_echeance',
      'FAC-E2E-001,Test Client,test@client.fr,999.00,2026-01-01,2026-02-01',
    ].join('\n')
    const tmpPath = path.join(os.tmpdir(), 'test-import.csv')
    fs.writeFileSync(tmpPath, csvContent)

    await page.goto('/factures')

    // Upload via input file (react-dropzone expose un input caché)
    const fileInput = page.locator('input[type="file"]')
    await fileInput.setInputFiles(tmpPath)

    // Vérifier l'aperçu
    await expect(page.locator('text=1 lignes détectées')).toBeVisible()

    // Confirmer
    await page.click('text=Confirmer l\'import')

    // Toast de succès
    await expect(page.locator('[data-sonner-toast]')).toContainText('importées')

    fs.unlinkSync(tmpPath)
  })
})
```

- [ ] **Step 4 : Écrire le test de validation de relance**

Créer `frontend/e2e/validate-relance.spec.ts` :
```typescript
import { test, expect } from '@playwright/test'

test.describe('Validation relance', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login')
    await page.fill('#email', process.env.TEST_ADMIN_EMAIL ?? 'admin@relancespme.fr')
    await page.fill('#password', process.env.TEST_ADMIN_PASSWORD ?? 'adminpassword')
    await page.click('button[type="submit"]')
    await page.waitForURL('/')
  })

  test('affiche la file vide quand aucune relance en attente', async ({ page }) => {
    await page.goto('/relances')
    // Si la file est vide (pas de données de test en attente)
    const emptyMsg = page.locator('text=Aucun courrier en attente')
    const cards = page.locator('[data-testid="relance-card"]')
    const count = await cards.count()
    if (count === 0) {
      await expect(emptyMsg).toBeVisible()
    } else {
      await expect(cards.first()).toBeVisible()
    }
  })
})
```

- [ ] **Step 5 : Lancer les tests E2E**

S'assurer que backend (port 8000) et frontend (port 3000) tournent, puis :
```bash
cd frontend && npx playwright test --reporter=list
```

Attendu : tests login PASSED, CSV et relances PASSED (ou skipped si pas de données)

- [ ] **Step 6 : Commit final**

```bash
git add frontend/e2e/ frontend/playwright.config.ts
git commit -m "test: Playwright E2E — login, import CSV, file de validation"
```

---

## Vérification finale

```bash
# Backend
cd backend && pytest tests/ -v --tb=short

# Frontend
cd frontend
npm run build         # Doit compiler sans erreur TypeScript
npx vitest run        # Tous les tests unitaires PASSED
npx playwright test   # Tous les tests E2E PASSED
```

## Prochaine étape

**Déploiement :** Dockerfile multi-stage pour Next.js + nginx reverse proxy vers FastAPI, ou déploiement séparé (Vercel pour frontend, VPS pour backend).
