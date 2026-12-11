"""VeuPort con matxa-tts-ca (Enric, P9-2). Esqueleto de P1."""

from dataclasses import dataclass

from openai import AsyncOpenAI

from vida.domain.errors import NoImplementat


@dataclass
class AinaVeu:
    client: AsyncOpenAI

    async def sintetitzar(self, frase: str, veu: int) -> bytes:
        raise NoImplementat
