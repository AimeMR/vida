"""Lo que `bootstrap.py` construye y los routers reciben: casos de uso + puertos.

Los routers solo importan esto (aplicación), nunca `bootstrap.py` ni adaptadores.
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
