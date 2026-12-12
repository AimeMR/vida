"""Allò que construeix `bootstrap.py` i que reben els routers: casos d'ús + ports.

Els routers només importen això (aplicació), mai `bootstrap.py` ni adaptadors.
"""

from dataclasses import dataclass

from vida.application.canal_events import CanalEvents
from vida.application.exportar_dades import ExportarDades
from vida.application.generar_informe import GenerarInforme
from vida.application.gestionar_converses import GestionarConverses
from vida.application.ports import (
    AgentLLMPort,
    CatalegPort,
    ConsultaDadesPort,
    ConversesPort,
    DecisioPort,
    ExportadorPort,
    FitxersPort,
    GuardaSQLPort,
    RenderInformePort,
    TranscripcioPort,
    VeuPort,
)
from vida.application.respondre_pregunta import RespondrePregunta


@dataclass(frozen=True)
class Ports:
    llm: AgentLLMPort
    stt: TranscripcioPort
    tts: VeuPort
    decisio: DecisioPort
    consulta: ConsultaDadesPort
    cataleg: CatalegPort
    guarda: GuardaSQLPort
    exportador: ExportadorPort
    informe: RenderInformePort
    fitxers: FitxersPort
    converses: ConversesPort


@dataclass(frozen=True)
class CasosUs:
    ports: Ports
    canal: CanalEvents
    respondre: RespondrePregunta
    exportar: ExportarDades
    informe: GenerarInforme
    converses: GestionarConverses
