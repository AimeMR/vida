"""Informe PDF de una conversación o de varias consultas (Gerard, P14-1). Esqueleto de P1."""

from dataclasses import dataclass
from pathlib import Path

from vida.application.ports import AgentLLMPort, ConversesPort, FitxersPort, RenderInformePort
from vida.domain.errors import NoImplementat
from vida.domain.models import EstatInforme, InformeCreat, NouInforme


@dataclass
class GenerarInforme:
    llm: AgentLLMPort
    render: RenderInformePort
    converses: ConversesPort
    fitxers: FitxersPort

    async def crear(self, peticio: NouInforme) -> InformeCreat:
        raise NoImplementat

    async def estat(self, informe_id: str) -> EstatInforme:
        raise NoImplementat

    async def fitxer(self, informe_id: str) -> Path:
        raise NoImplementat
