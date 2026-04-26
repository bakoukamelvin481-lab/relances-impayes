# backend/app/main.py
from fastapi import FastAPI
from app.api.routes import factures, clients, relances, regles

app = FastAPI(title="Relances Impayées API", version="1.0.0")

app.include_router(factures.router, prefix="/factures", tags=["factures"])
app.include_router(clients.router, prefix="/clients", tags=["clients"])
app.include_router(relances.router, prefix="/relances", tags=["relances"])
app.include_router(regles.router, prefix="/regles", tags=["regles"])

@app.get("/health")
def health():
    return {"status": "ok"}
