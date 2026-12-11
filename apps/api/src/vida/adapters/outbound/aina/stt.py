"""TranscripcioPort con whisper-large-v3-ca (Enric, P9-1). Referencia: docs/13, «Voz».

- WAV (lo normal, sale de vad-web): se envía tal cual.
- WebM (respaldo): Whisper no lo acepta. Se convierte a OGG/Opus mono con ffmpeg, sin
  shell, por pipe, con demuxer forzado, sin protocolos de red y cortado a 30 s.
- `language="ca"`: la voz es solo en catalán (TTS y STT son de catalán).
- Texto vacío o una alucinación típica de Whisper sobre silencio → `AudioInvalid`.
  Nunca se registra el audio en los logs.
"""

import asyncio
import logging
import re
import unicodedata
from dataclasses import dataclass

from openai import APIConnectionError, APIStatusError, APITimeoutError, AsyncOpenAI

from vida.domain.errors import AudioInvalid, ModelNoDisponible

log = logging.getLogger(__name__)

MODEL = "whisper-large-v3-ca"
MISSATGE_NO_DISPONIBLE = (
    "El servei de transcripció no està disponible ara mateix. "
    "Torna-ho a provar d'aquí a una estona o escriu la pregunta."
)
DURADA_MAXIMA_S = 30
TIMEOUT_FFMPEG_S = 15

# Frases que Whisper inventa sobre silencio o ruido (comparadas sin acentos ni puntuación).
_AL_LUCINACIONS = frozenset(
    {
        "subtitols realitzats per la comunitat d amara org",
        "subtitulos realizados por la comunidad de amara org",
        "subtitols per la comunitat d amara org",
        "gracies per veure el video",
        "gracies per mirar",
        "gracias por ver el video",
        "thanks for watching",
        "thank you for watching",
        "subscriu te al canal",
        "musica",
        "gracies",
        "",
    }
)


@dataclass
class AinaTranscripcio:
    client: AsyncOpenAI

    async def transcriure(self, audio: bytes, mime: str) -> str:
        if _es_webm(mime):
            audio, nom, mime = await _webm_a_ogg(audio), "pregunta.ogg", "audio/ogg"
        else:
            nom, mime = "pregunta.wav", "audio/wav"

        try:
            r = await self.client.audio.transcriptions.create(
                model=MODEL, language="ca", file=(nom, audio, mime)
            )
        except APIStatusError as e:
            # Mai es registra l'àudio ni la clau: només el codi.
            log.warning("whisper ha respost %s", e.status_code)
            if e.status_code == 400:
                raise AudioInvalid() from None
            raise ModelNoDisponible(MISSATGE_NO_DISPONIBLE) from None
        except (APITimeoutError, APIConnectionError):
            log.warning("whisper no respon (temps esgotat o sense connexió)")
            raise ModelNoDisponible(MISSATGE_NO_DISPONIBLE) from None
        text = (r.text or "").strip()
        if _es_al_lucinacio(text):
            raise AudioInvalid()
        return text


def _es_webm(mime: str) -> bool:
    return mime.split(";")[0].strip().lower() == "audio/webm"


def _es_al_lucinacio(text: str) -> bool:
    sense_accents = "".join(
        c for c in unicodedata.normalize("NFKD", text.lower()) if not unicodedata.combining(c)
    )
    net = re.sub(r"[^a-z0-9]+", " ", sense_accents).strip()
    return net in _AL_LUCINACIONS


async def _webm_a_ogg(audio: bytes) -> bytes:
    """WebM → OGG/Opus mono 32 kbps, máximo `DURADA_MAXIMA_S`. Lanza `AudioInvalid` si falla."""
    proces = await asyncio.create_subprocess_exec(
        "ffmpeg",
        "-hide_banner", "-loglevel", "error", "-nostdin",
        "-protocol_whitelist", "pipe",
        "-f", "webm", "-i", "pipe:0",
        "-t", str(DURADA_MAXIMA_S),
        "-vn", "-ac", "1", "-c:a", "libopus", "-b:a", "32k",
        "-f", "ogg", "pipe:1",
        stdin=asyncio.subprocess.PIPE,
        stdout=asyncio.subprocess.PIPE,
        stderr=asyncio.subprocess.DEVNULL,
    )  # fmt: skip
    try:
        sortida, _ = await asyncio.wait_for(proces.communicate(audio), TIMEOUT_FFMPEG_S)
    except TimeoutError:
        proces.kill()
        await proces.wait()
        raise AudioInvalid() from None
    if proces.returncode != 0 or not sortida:
        raise AudioInvalid()
    return sortida
