"""Routers HTTP. Todos se registran aquí bajo `/api/v1`, con el rate limit de los POST.

Cada fichero tiene un dueño (docs/12): nadie más que Aimé toca este registro.
"""

from fastapi import APIRouter, Depends

from vida.adapters.inbound.http import (
    audio,
    consultes,
    converses,
    export,
    fonts,
    informes,
    salut,
    seguretat,
    veu,
)
from vida.adapters.inbound.http.limit import limitar_peticions

api_router = APIRouter(prefix="/api/v1", dependencies=[Depends(limitar_peticions)])
# veu antes que consultes: `/consultes/veu` no debe caer en `/consultes/{consulta_id}`.
for modul in (salut, veu, consultes, converses, export, fonts, audio, seguretat, informes):
    api_router.include_router(modul.router)
