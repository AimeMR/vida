"""TranscripcioPort con whisper-large-v3-ca (Enric, P9-1). Esqueleto de P1."""

from dataclasses import dataclass

from openai import AsyncOpenAI

from vida.domain.errors import NoImplementat


@dataclass
class AinaTranscripcio:
    client: AsyncOpenAI

    async def transcriure(self, audio: bytes, mime: str) -> str:
        raise NoImplementat
