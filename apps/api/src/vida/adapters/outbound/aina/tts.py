"""VeuPort con matxa-tts-ca (Enric, P9-2). Referencia: docs/13, «Voz».

- Una frase por llamada (matxa recomienda frases cortas) → MP3.
- El texto pasa antes por `normalitzar` (markdown, símbolos, abreviaturas).
- Errores de Aina → `ModelNoDisponible` con mensaje en catalán. Nunca se registra la clave.
"""

import logging
from dataclasses import dataclass

from openai import APIConnectionError, APIStatusError, APITimeoutError, AsyncOpenAI

from vida.adapters.outbound.aina.normalitzador import normalitzar
from vida.domain.errors import ModelNoDisponible

log = logging.getLogger(__name__)

MODEL = "matxa-tts-ca"
VEUS = range(8)  # matxa té les veus "0" a "7"
MAX_CARACTERS = 600
MISSATGE_NO_DISPONIBLE = "La veu no està disponible ara mateix. Pots llegir la resposta."


@dataclass
class AinaVeu:
    client: AsyncOpenAI

    async def sintetitzar(self, frase: str, veu: int) -> bytes:
        text = normalitzar(frase)[:MAX_CARACTERS]
        if not text:
            return b""
        try:
            r = await self.client.audio.speech.create(
                model=MODEL,
                voice=str(veu if veu in VEUS else 3),
                input=text,
                response_format="mp3",
            )
        except APIStatusError as e:
            log.warning("matxa ha respost %s", e.status_code)
            raise ModelNoDisponible(MISSATGE_NO_DISPONIBLE) from None
        except (APITimeoutError, APIConnectionError):
            log.warning("matxa no respon (temps esgotat o sense connexió)")
            raise ModelNoDisponible(MISSATGE_NO_DISPONIBLE) from None
        return r.content
