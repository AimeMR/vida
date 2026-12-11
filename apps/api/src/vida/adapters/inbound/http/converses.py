"""Historial de conversaciones (Aimé, P13)."""

from fastapi import APIRouter, Query, Response

from vida.adapters.inbound.http.dependencies import Casos
from vida.domain.models import Conversa, ConversaResum

router = APIRouter(tags=["converses"])


@router.get("/converses", response_model=list[ConversaResum], operation_id="llistarConverses")
async def llistar_converses(
    casos: Casos,
    cerca: str | None = None,
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
) -> list[ConversaResum]:
    return await casos.converses.llistar(cerca, limit, offset)


@router.delete("/converses", status_code=204, operation_id="esborrarTotesConverses")
async def esborrar_totes(casos: Casos) -> Response:
    await casos.converses.esborrar()
    return Response(status_code=204)


@router.get("/converses/{conversa_id}", response_model=Conversa, operation_id="getConversa")
async def get_conversa(conversa_id: str, casos: Casos) -> Conversa:
    return await casos.converses.obtenir(conversa_id)


@router.delete("/converses/{conversa_id}", status_code=204, operation_id="esborrarConversa")
async def esborrar_conversa(conversa_id: str, casos: Casos) -> Response:
    await casos.converses.esborrar(conversa_id)
    return Response(status_code=204)
