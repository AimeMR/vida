"""GET /salut: estado de la API, de cada modelo y de los puertos en fake."""

from typing import Literal

from fastapi import APIRouter, Request
from pydantic import BaseModel

EstatModel = Literal["ok", "degradat", "caigut"]


class Salut(BaseModel):
    estat: Literal["ok", "degradat"]
    versio: str
    fakes: list[str] = []
    models: dict[str, EstatModel]


class EstatSistema(BaseModel):
    """Lo que sabe la composición del arranque; `main.py` lo deja en `app.state.salut`."""

    versio: str
    fakes: list[str]
    models: dict[str, EstatModel]


router = APIRouter(tags=["sistema"])


@router.get("/salut", response_model=Salut, operation_id="getSalut")
async def get_salut(request: Request) -> Salut:
    sistema: EstatSistema = request.app.state.salut
    estat: Literal["ok", "degradat"] = (
        "ok" if all(e == "ok" for e in sistema.models.values()) else "degradat"
    )
    return Salut(estat=estat, versio=sistema.versio, fakes=sistema.fakes, models=sistema.models)
