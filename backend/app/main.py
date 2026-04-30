# backend/app/main.py
from fastapi import FastAPI
from app.api.routes import factures, clients, relances, regles, auth, pmes
from app.database import engine, Base
import app.models  # noqa: F401 — registers all models before create_all

Base.metadata.create_all(bind=engine)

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
