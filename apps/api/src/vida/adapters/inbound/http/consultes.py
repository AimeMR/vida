"""POST /consultes, SSE d'esdeveniments, estat d'una consulta i comandes (Aimé, P1-4)."""

from collections.abc import AsyncIterator

from fastapi import APIRouter
from sse_starlette.sse import EventSourceResponse

from vida.adapters.inbound.http.dependencies import Casos
from vida.domain.models import (
    Comanda,
    ComandaPeticio,
    ConsultaCreada,
    EstatConsulta,
    NovaConsulta,
)

router = APIRouter(tags=["consultes"])


@router.post(
    "/consultes", status_code=202, response_model=ConsultaCreada, operation_id="crearConsulta"
)
async def crear_consulta(peticio: NovaConsulta, casos: Casos) -> ConsultaCreada:
    return await casos.respondre.per_text(peticio)


@router.get("/consultes/{consulta_id}/events", operation_id="streamConsulta")
async def stream_consulta(consulta_id: str, casos: Casos) -> EventSourceResponse:
    events = casos.canal.escoltar(consulta_id)

    async def sse() -> AsyncIterator[dict[str, str]]:
        async for event in events:
            yield {"event": event.tipus, "data": event.dades.model_dump_json()}

    return EventSourceResponse(sse(), ping=15)


@router.get("/consultes/{consulta_id}", response_model=EstatConsulta, operation_id="getConsulta")
async def get_consulta(consulta_id: str, casos: Casos) -> EstatConsulta:
    return casos.canal.estat(consulta_id)


@router.post(
    "/consultes/{consulta_id}/comandes", response_model=Comanda, operation_id="enviarComanda"
)
async def enviar_comanda(consulta_id: str, peticio: ComandaPeticio, casos: Casos) -> Comanda:
    """Could (visualització guiada). Només tradueix el text amb `DecisioPort`."""
    return await casos.ports.decisio.comanda(peticio.text)
