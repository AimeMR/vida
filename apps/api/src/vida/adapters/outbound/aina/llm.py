"""AgentLLMPort con `alia-40b` y `prelude-9b` (Gerard, P4-4/5). Esqueleto actualizado en G2."""

from dataclasses import dataclass

from openai import AsyncOpenAI

from vida.domain.errors import NoImplementat
from vida.domain.models import (
    Aclariment,
    Camp,
    Fet,
    Fila,
    MissatgeAgent,
    NivellSQL,
    PasAgent,
    Redaccio,
    RespostaSqlDirecta,
    SintesiResposta,
    TipusGrafic,
)


@dataclass
class AinaLLM:
    client: AsyncOpenAI

    async def generar_sql_directa(
        self,
        pregunta: str,
        esquema: str,
        historial: list[MissatgeAgent],
    ) -> RespostaSqlDirecta:
        raise NoImplementat

    async def generar_sql(
        self,
        pregunta: str,
        esquema: str,
        historial: list[MissatgeAgent],
        nivell: NivellSQL = "estandard",
    ) -> PasAgent:
        raise NoImplementat

    async def sintetitzar_resposta(
        self,
        pregunta: str,
        sql: str | None,
        esquema_resultat: list[Camp],
        fets: list[Fet],
        mostra: list[Fila],
        tipus_preferit: TipusGrafic | None = None,
    ) -> SintesiResposta:
        raise NoImplementat

    async def aclarir(self, pregunta: str, cobertura: str) -> Aclariment:
        raise NoImplementat

    async def resumir(self, fets: list[Fet]) -> str:
        raise NoImplementat

    async def redactar(self, fets: list[Fet], pregunta: str, sql: str) -> Redaccio:
        raise NoImplementat
