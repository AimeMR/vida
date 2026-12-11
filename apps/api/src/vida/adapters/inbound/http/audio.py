"""MP3 de frases, frases puente y re-síntesis (Enric, P9-2 / E10).

Las rutas `/audio/pont…` van antes de `/audio/{audio_id}`.
"""

from fastapi import APIRouter
from fastapi.responses import FileResponse, Response

from vida.adapters.inbound.http.dependencies import Casos
from vida.application.passos.veu import frases_pont
from vida.domain.models import FrasePont, TtsPeticio

router = APIRouter(tags=["audio"])


@router.get("/audio/pont", response_model=list[FrasePont], operation_id="llistarFrasesPont")
async def llistar_frases_pont(casos: Casos) -> list[FrasePont]:
    veu = casos.respondre.veu_per_defecte
    return await frases_pont.llistar(veu, casos.ports.tts, casos.ports.fitxers)


@router.get("/audio/pont/{n}", operation_id="getFrasePont")
async def get_frase_pont(n: int, casos: Casos) -> FileResponse:
    veu = casos.respondre.veu_per_defecte
    path = await frases_pont.obrir(n, veu, casos.ports.tts, casos.ports.fitxers)
    return FileResponse(path, media_type="audio/mpeg")


@router.get("/audio/{audio_id}", operation_id="getAudio")
async def get_audio(audio_id: str, casos: Casos) -> FileResponse:
    path = await casos.ports.fitxers.obrir(audio_id)
    return FileResponse(path, media_type="audio/mpeg")


@router.post("/tts", operation_id="sintetitzar")
async def sintetitzar(peticio: TtsPeticio, casos: Casos) -> Response:
    """«Torna-ho a dir» quan la resposta no tenia veu, o amb una altra veu."""
    veu = casos.respondre.veu_per_defecte if peticio.veu is None else peticio.veu
    mp3 = await casos.ports.tts.sintetitzar(peticio.text, veu)
    return Response(content=mp3, media_type="audio/mpeg")
