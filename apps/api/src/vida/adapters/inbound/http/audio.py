"""MP3 de frases, frases puente y re-síntesis (Enric, P9-2 / Extra). Esqueleto de P1.

Las rutas `/audio/pont…` van antes de `/audio/{audio_id}`.
"""

from fastapi import APIRouter
from fastapi.responses import FileResponse, Response

from vida.adapters.inbound.http.dependencies import Casos
from vida.domain.errors import NoImplementat
from vida.domain.models import FrasePont, TtsPeticio

router = APIRouter(tags=["audio"])


@router.get("/audio/pont", response_model=list[FrasePont], operation_id="llistarFrasesPont")
async def llistar_frases_pont(casos: Casos) -> list[FrasePont]:
    raise NoImplementat


@router.get("/audio/pont/{n}", operation_id="getFrasePont")
async def get_frase_pont(n: int, casos: Casos) -> FileResponse:
    raise NoImplementat


@router.get("/audio/{audio_id}", operation_id="getAudio")
async def get_audio(audio_id: str, casos: Casos) -> FileResponse:
    path = await casos.ports.fitxers.obrir(audio_id)
    return FileResponse(path, media_type="audio/mpeg")


@router.post("/tts", operation_id="sintetitzar")
async def sintetitzar(peticio: TtsPeticio, casos: Casos) -> Response:
    raise NoImplementat
