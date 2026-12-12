"""Composición: elige real o fake para cada puerto y construye los casos de uso.

Es el único módulo que conoce a la vez el núcleo y los adaptadores.
`USE_FAKES=true` → todo fake; `FAKE_PORTS=tts,stt` → solo esos.
"""

import logging
from pathlib import Path

import duckdb

from vida.adapters.outbound.aina.client import crear_client
from vida.adapters.outbound.aina.decide import AinaDecisio
from vida.adapters.outbound.aina.llm import AinaLLM
from vida.adapters.outbound.aina.stt import AinaTranscripcio
from vida.adapters.outbound.aina.tts import AinaVeu
from vida.adapters.outbound.converses.sqlite import SqliteConverses
from vida.adapters.outbound.duckdb.cataleg import YamlCataleg
from vida.adapters.outbound.duckdb.consulta_dades import DuckDBConsultaDades
from vida.adapters.outbound.export.exportador import Exportador
from vida.adapters.outbound.fakes.cataleg import FakeCataleg
from vida.adapters.outbound.fakes.consulta_dades import FakeConsultaDades
from vida.adapters.outbound.fakes.converses import FakeConverses
from vida.adapters.outbound.fakes.decide import FakeDecisio
from vida.adapters.outbound.fakes.exportador import FakeExportador
from vida.adapters.outbound.fakes.fitxers import FakeFitxers
from vida.adapters.outbound.fakes.guarda import FakeGuarda
from vida.adapters.outbound.fakes.informe import FakeRenderInforme
from vida.adapters.outbound.fakes.llm import FakeLLM
from vida.adapters.outbound.fakes.stt import FakeTranscripcio
from vida.adapters.outbound.fakes.tts import FakeVeu
from vida.adapters.outbound.fitxers.temporals import FitxersTemporals
from vida.adapters.outbound.informe.pdf import PdfInforme
from vida.adapters.outbound.sqlguard.bloquejades import RegistreBloquejades
from vida.adapters.outbound.sqlguard.guarda import GuardaSqlglot
from vida.application.canal_events import CanalEvents
from vida.application.casos_us import CasosUs, Ports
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
from vida.settings import Settings

log = logging.getLogger(__name__)


def _taules_duckdb(duckdb_path: Path) -> frozenset[str] | None:
    """Devuelve las tablas/vistas presentes en DuckDB para no exponer catálogos aún no ingeridos."""
    if not duckdb_path.exists():
        return None
    try:
        conn = duckdb.connect(str(duckdb_path), read_only=True)
        try:
            return frozenset(str(r[0]) for r in conn.execute("SHOW TABLES").fetchall())
        finally:
            conn.close()
    except Exception as exc:
        log.warning("No s'han pogut llegir les taules de DuckDB: %s", exc)
        return None


def construir(settings: Settings) -> CasosUs:
    fakes = set(settings.ports_en_fake())

    def fake(nom: str) -> bool:
        return nom in fakes

    clau = settings.aina_api_key.get_secret_value()
    client = crear_client(settings.aina_base_url, clau)
    tmp = settings.tmp_dir

    cataleg: CatalegPort = (
        FakeCataleg()
        if fake("cataleg")
        else YamlCataleg(settings.catalog_dir, _taules_duckdb(settings.duckdb_path))
    )
    llm: AgentLLMPort = FakeLLM() if fake("llm") else AinaLLM(client)
    stt: TranscripcioPort = FakeTranscripcio() if fake("stt") else AinaTranscripcio(client)
    tts: VeuPort = FakeVeu() if fake("tts") else AinaVeu(client)
    # D57: catdecide-1 usa el mismo AsyncOpenAI que llm, stt y tts.
    decisio: DecisioPort = FakeDecisio() if fake("decide") else AinaDecisio(client=client)
    consulta: ConsultaDadesPort = (
        FakeConsultaDades()
        if fake("consulta")
        else DuckDBConsultaDades(
            settings.duckdb_path,
            settings.sql_timeout_s,
            # Etiqueta, tipo y unidad de cada columna por nombre (gana la primera tabla).
            {c.camp: c for t in reversed(cataleg.taules()) for c in cataleg.descriu(t).columnes},
        )
    )
    guarda: GuardaSQLPort = (
        FakeGuarda() if fake("guarda") else GuardaSqlglot(cataleg.taules(), RegistreBloquejades())
    )
    exportador: ExportadorPort = FakeExportador() if fake("export") else Exportador(tmp)
    informe: RenderInformePort = FakeRenderInforme() if fake("informe") else PdfInforme(tmp)
    fitxers: FitxersPort = FakeFitxers() if fake("fitxers") else FitxersTemporals(tmp)
    converses: ConversesPort = (
        FakeConverses()
        if fake("converses")
        else SqliteConverses(settings.sqlite_path, tmp / "resultats")
    )

    ports = Ports(
        llm=llm,
        stt=stt,
        tts=tts,
        decisio=decisio,
        consulta=consulta,
        cataleg=cataleg,
        guarda=guarda,
        exportador=exportador,
        informe=informe,
        fitxers=fitxers,
        converses=converses,
    )
    if fakes:
        log.info("Puertos en fake: %s", ", ".join(sorted(fakes)))

    canal = CanalEvents()
    generar_informe = GenerarInforme(
        llm=ports.llm,
        render=ports.informe,
        converses=ports.converses,
        fitxers=ports.fitxers,
    )
    return CasosUs(
        ports=ports,
        canal=canal,
        respondre=RespondrePregunta(
            llm=ports.llm,
            stt=ports.stt,
            tts=ports.tts,
            decisio=ports.decisio,
            consulta=ports.consulta,
            cataleg=ports.cataleg,
            guarda=ports.guarda,
            fitxers=ports.fitxers,
            converses=ports.converses,
            canal=canal,
            informe=generar_informe,
            veu_per_defecte=settings.tts_voice,
        ),
        exportar=ExportarDades(
            exportador=ports.exportador, fitxers=ports.fitxers, converses=ports.converses
        ),
        informe=generar_informe,
        converses=GestionarConverses(converses=ports.converses),
    )
