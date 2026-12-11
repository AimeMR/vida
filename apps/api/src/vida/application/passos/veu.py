"""Voz dentro de `RespondrePregunta` (Enric, P9).

- `transcriure`: el audio ya viene validado por el router (`http/veu.py`).
- `parlar`: sintetiza las frases con `PARALLEL_TTS` llamadas a la vez, pero publica los
  eventos `audio` en orden (la 1.ª suena en cuanto está lista). Devuelve la URL del MP3
  completo (frases unidas: las tramas MP3 se pueden concatenar). Si una frase falla, se
  salta; si fallan todas, lanza el error para que el caso de uso siga sin voz.
"""

import asyncio
import logging

from vida.application.canal_events import CanalEvents
from vida.application.ports import FitxersPort, TranscripcioPort, VeuPort
from vida.domain.errors import ErrorVida
from vida.domain.models import Event, EventAudio

log = logging.getLogger(__name__)

PARALLEL_TTS = 2  # D57: 60 RPM / 20 concurrents per equip
URL_AUDIO = "/api/v1/audio/{}"


async def transcriure(audio: bytes, mime: str, stt: TranscripcioPort) -> str:
    """P9-1: transcribe. Lanza `AudioInvalid` o `ModelNoDisponible`."""
    return await stt.transcriure(audio, mime)


async def parlar(
    frases: list[str],
    consulta_id: str,
    veu: int,
    tts: VeuPort,
    fitxers: FitxersPort,
    canal: CanalEvents,
) -> str | None:
    """P9-2: un evento `audio` por frase, en orden, y la `audio_url` del MP3 completo."""
    frases = [f.strip() for f in frases if f.strip()]
    if not frases:
        return None

    limit = asyncio.Semaphore(PARALLEL_TTS)

    async def sintetitzar(frase: str) -> bytes:
        async with limit:
            return await tts.sintetitzar(frase, veu)

    tasques = [asyncio.create_task(sintetitzar(f)) for f in frases]
    trossos: list[bytes] = []
    primer_error: ErrorVida | None = None
    ordre = 0

    try:
        for frase, tasca in zip(frases, tasques, strict=True):
            try:
                mp3 = await tasca
            except ErrorVida as e:
                log.warning("[%s] frase sense veu: %s", consulta_id, e.missatge)
                primer_error = primer_error or e
                continue
            if not mp3:
                continue
            fitxer_id = await fitxers.desar(mp3, "mp3")
            ordre += 1
            trossos.append(mp3)
            await canal.publicar(
                consulta_id,
                Event(
                    tipus="audio",
                    dades=EventAudio(
                        ordre=ordre, text=frase, audio_url=URL_AUDIO.format(fitxer_id)
                    ),
                ),
            )
    finally:
        for tasca in tasques:  # si algo peta a mitad, no dejamos llamadas colgadas
            tasca.cancel()

    if not trossos:
        if primer_error:
            raise primer_error
        return None
    complet = await fitxers.desar(b"".join(trossos), "mp3")
    return URL_AUDIO.format(complet)
