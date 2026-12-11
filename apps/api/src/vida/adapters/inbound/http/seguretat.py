"""SQL bloqueadas por la guarda, para el pitch (Enric, Extra E11)."""

from fastapi import APIRouter

from vida.adapters.inbound.http.dependencies import Casos
from vida.domain.models import ConsultaBloquejada

router = APIRouter(tags=["sistema"])


@router.get(
    "/seguretat/bloquejades",
    response_model=list[ConsultaBloquejada],
    operation_id="llistarBloquejades",
)
async def llistar_bloquejades(casos: Casos) -> list[ConsultaBloquejada]:
    return casos.ports.guarda.bloquejades()
