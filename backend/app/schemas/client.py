from pydantic import BaseModel

class ClientOut(BaseModel):
    id: int
    nom: str
    email: str
    telephone: str | None
    score_risque: float
    en_pause: bool

    model_config = {"from_attributes": True}
