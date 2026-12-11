"""Voz dentro de `RespondrePregunta` (Enric, P9). Esqueleto creado en P1."""

from vida.application.canal_events import CanalEvents
from vida.application.ports import FitxersPort, TranscripcioPort, VeuPort


async def transcriure(audio: bytes, mime: str, stt: TranscripcioPort) -> str:
    """P9-1: valida y transcribe. Lanza `AudioInvalid` / `AudioMassaLlarg`."""
    return await stt.transcriure(audio, mime)


async def parlar(
    frases: list[str],
    consulta_id: str,
    veu: int,
    tts: VeuPort,
    fitxers: FitxersPort,
    canal: CanalEvents,
) -> str | None:
    """P9-2: sintetiza frase a frase, publica un evento `audio` por frase y devuelve
    la `audio_url` del MP3 completo. Esqueleto: sin voz."""
    return None
