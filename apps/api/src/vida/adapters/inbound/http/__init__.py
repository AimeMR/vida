"""Routers HTTP. Todos se registran aquí bajo `/api/v1`, con el rate limit de los POST."""

from fastapi import APIRouter, Depends

from vida.adapters.inbound.http import salut
from vida.adapters.inbound.http.limit import limitar_peticions

api_router = APIRouter(prefix="/api/v1", dependencies=[Depends(limitar_peticions)])
api_router.include_router(salut.router)
