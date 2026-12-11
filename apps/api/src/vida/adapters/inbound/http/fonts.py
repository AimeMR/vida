"""Catálogo de fuentes y tablas (Aimé, P3-3)."""

from fastapi import APIRouter

from vida.adapters.inbound.http.dependencies import Casos
from vida.domain.models import Font

router = APIRouter(tags=["sistema"])


@router.get("/fonts", response_model=list[Font], operation_id="llistarFonts")
async def llistar_fonts(casos: Casos) -> list[Font]:
    return casos.ports.cataleg.fonts()
