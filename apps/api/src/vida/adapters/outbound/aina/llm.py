"""AgentLLMPort con prelude-9b (alia-40b de respaldo) (Gerard, P4-3/4). Esqueleto de P1."""

from dataclasses import dataclass

from openai import AsyncOpenAI

from vida.domain.errors import NoImplementat
from vida.domain.models import Aclariment, Fet, MissatgeAgent, PasAgent, Redaccio


@dataclass
class AinaLLM:
    client: AsyncOpenAI

    async def generar_sql(
        self,
        pregunta: str,
        cataleg: str,
        historial: list[MissatgeAgent],
        respatller: bool = False,
    ) -> PasAgent:
        raise NoImplementat

    async def redactar(self, fets: list[Fet], pregunta: str, sql: str) -> Redaccio:
        raise NoImplementat

    async def resumir(self, fets: list[Fet]) -> str:
        raise NoImplementat

    async def aclarir(self, pregunta: str, cataleg: str) -> Aclariment:
        raise NoImplementat
