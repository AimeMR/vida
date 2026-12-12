"""Routers HTTP. Tots es registren aquí sota `/api/v1`, amb el rate limit dels POST.

Cada fitxer té un propietari (docs/12): ningú més que l'Aimé toca aquest registre.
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
# veu abans que consultes: `/consultes/veu` no ha de caure a `/consultes/{consulta_id}`.
for modul in (salut, veu, consultes, converses, export, fonts, audio, seguretat, informes):
    api_router.include_router(modul.router)
