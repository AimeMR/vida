"""TranscripcioPort amb whisper-large-v3-ca (Enric, P9-1). Referència: docs/13, «Veu».

- WAV (l'habitual, surt de vad-web): s'envia tal qual.
- WebM (suport alternatiu): Whisper no l'accepta. Es converteix a OGG/Opus mono amb ffmpeg,
  sense shell, per pipe, amb demuxer forçat, sense protocols de xarxa i tallat a 30 s.
- `language="ca"`: la veu és només en català (TTS i STT són de català).
- Text buit o una al·lucinació típica de Whisper sobre silenci → `AudioInvalid`.
  No es registra mai l'àudio als logs.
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

# Frases que Whisper inventa sobre silenci o soroll (comparades sense accents ni puntuació).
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
    """WebM → OGG/Opus mono 32 kbps, màxim `DURADA_MAXIMA_S`. Llança `AudioInvalid` si falla."""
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
