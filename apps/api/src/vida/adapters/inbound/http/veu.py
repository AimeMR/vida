"""POST /consultes/veu: consulta desde audio (Enric, P9-1). Esqueleto de P1.

`audio/wav` (16 kHz mono) o `audio/webm`; máximo 30 s y 5 MB.
"""

from typing import Annotated

from fastapi import APIRouter, File, Form, UploadFile

from vida.adapters.inbound.http.dependencies import Casos
from vida.domain.models import ConsultaCreada, TipusGrafic

router = APIRouter(tags=["consultes"])


@router.post(
    "/consultes/veu",
    status_code=202,
    response_model=ConsultaCreada,
    operation_id="crearConsultaVeu",
)
async def crear_consulta_veu(
    casos: Casos,
    audio: Annotated[UploadFile, File()],
    conversa_id: Annotated[str | None, Form()] = None,
    resposta_veu: Annotated[bool, Form()] = True,
    tipus_preferit: Annotated[TipusGrafic | None, Form()] = None,
    font_preferida: Annotated[str | None, Form()] = None,
) -> ConsultaCreada:
    dades = await audio.read()
    return await casos.respondre.per_veu(
        dades,
        audio.content_type or "audio/wav",
        conversa_id,
        resposta_veu,
        tipus_preferit,
        font_preferida,
    )
