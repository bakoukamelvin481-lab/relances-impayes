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
