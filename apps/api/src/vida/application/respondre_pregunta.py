"""Caso de uso principal (Aimé, P5-1). Orquesta los pasos y publica eventos SSE.

STT → triaje → agente → dominio (spec, alternativas, fets) → redacción → TTS → guardar.
"""

from dataclasses import dataclass

from vida.application.canal_events import CanalEvents
from vida.application.ports import (
    AgentLLMPort,
    CatalegPort,
    ConsultaDadesPort,
    ConversesPort,
    DecisioPort,
    FitxersPort,
    GuardaSQLPort,
    TranscripcioPort,
    VeuPort,
)
from vida.domain.errors import NoImplementat
from vida.domain.models import ConsultaCreada, NovaConsulta, TipusGrafic


@dataclass
class RespondrePregunta:
    llm: AgentLLMPort
    stt: TranscripcioPort
    tts: VeuPort
    decisio: DecisioPort
    consulta: ConsultaDadesPort
    cataleg: CatalegPort
    guarda: GuardaSQLPort
    fitxers: FitxersPort
    converses: ConversesPort
    canal: CanalEvents
    veu_per_defecte: int = 3

    async def per_text(self, peticio: NovaConsulta) -> ConsultaCreada:
        """Registra la consulta, lanza el proceso en segundo plano y devuelve el 202."""
        raise NoImplementat

    async def per_veu(
        self,
        audio: bytes,
        mime: str,
        conversa_id: str | None,
        resposta_veu: bool = True,
        tipus_preferit: TipusGrafic | None = None,
        font_preferida: str | None = None,
    ) -> ConsultaCreada:
        raise NoImplementat
