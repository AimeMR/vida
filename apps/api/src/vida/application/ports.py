"""Los 11 puertos (docs/03). Cada uno tiene un adaptador real y un fake.

Lo que hace I/O es `async`; la guarda y el catálogo (en memoria) son síncronos.
"""

from pathlib import Path
from typing import Protocol

from vida.domain.models import (
    Aclariment,
    Afirmacio,
    Camp,
    Comanda,
    Comprovacio,
    ConsultaBloquejada,
    Conversa,
    ConversaResum,
    DadesInforme,
    Fet,
    Fila,
    Font,
    FormatExport,
    MesuraCataleg,
    MissatgeAgent,
    NivellsCataleg,
    NivellSQL,
    PasAgent,
    Redaccio,
    Resposta,
    RespostaSqlDirecta,
    Resultat,
    SintesiResposta,
    SqlValidada,
    TaulaCataleg,
    TipusGrafic,
    TornPrevi,
    TriatgeConsulta,
)


class AgentLLMPort(Protocol):
    """Pipeline LLM escalonado: `alia-40b` rápido/razonamiento y `prelude-9b` (Gerard)."""

    async def generar_sql_directa(
        self,
        pregunta: str,
        esquema: str,
        historial: list[MissatgeAgent],
    ) -> RespostaSqlDirecta:
        """Fase 3 Nivel 0: SQL 1-shot sin tools con `alia-40b` rápido (`sql_trivial.md`)."""
        ...

    async def generar_sql(
        self,
        pregunta: str,
        esquema: str,
        historial: list[MissatgeAgent],
        nivell: NivellSQL = "estandard",
    ) -> PasAgent:
        """Fase 3 Niveles 1 y 2: agente SQL con tools (`prelude-9b` o `alia-40b` razonamiento)."""
        ...

    async def sintetitzar_resposta(
        self,
        pregunta: str,
        sql: str | None,
        esquema_resultat: list[Camp],
        fets: list[Fet],
        mostra: list[Fila],
        tipus_preferit: TipusGrafic | None = None,
    ) -> SintesiResposta:
        """Fase 4: llamada única JSON con redacción, explicación, voz y visualizaciones."""
        ...

    async def aclarir(self, pregunta: str, cobertura: str) -> Aclariment:
        """Una pregunta corta + 2–4 opciones dentro de la cobertura real (`aclariment.md`)."""
        ...

    async def extreure_afirmacio(self, frase: str) -> Afirmacio:
        """Modo comprobador (A27, `docs/23`): qué afirma la frase, sin comprobarlo.

        `extreure_afirmacio.md` con `alia-40b` rápido. Lanza `ValueError` si no sale JSON.
        """
        ...

    async def sintetitzar_comprovacio(
        self,
        comprovacio: Comprovacio,
        fets: list[Fet],
        mostra: list[Fila],
    ) -> SintesiResposta:
        """Fase 4 ligera del comprobador: solo 1–2 frases en catalán con `alia-40b (nr)`."""
        ...

    async def resumir(self, fets: list[Fet]) -> str: ...

    async def redactar(self, fets: list[Fet], pregunta: str, sql: str) -> Redaccio:
        """Transicional hasta G6 (`respondre_pregunta.py` migra a `sintetitzar_resposta`)."""
        ...


class TranscripcioPort(Protocol):
    """whisper-large-v3-ca (Enric)."""

    async def transcriure(self, audio: bytes, mime: str) -> str: ...


class VeuPort(Protocol):
    """matxa-tts-ca → MP3 (Enric)."""

    async def sintetitzar(self, frase: str, veu: int) -> bytes: ...


class DecisioPort(Protocol):
    """catdecide-1 vía `/chat/completions` (Gerard, Fases 2A y 2B)."""

    async def triar(
        self,
        pregunta: str,
        resum_cobertura: str,
        torn_previ: TornPrevi | None = None,
    ) -> TriatgeConsulta:
        """Fase 2A: cobertura BD, intención y atajo `nomes_explicacio_previa`."""
        ...

    async def puntuar_complexitat(
        self,
        pregunta: str,
        taules: str,
        historial_sql: list[str],
    ) -> NivellSQL:
        """Fase 2B: complejidad SQL (`trivial` | `estandard` | `complexa`)."""
        ...

    async def comanda(self, text: str) -> Comanda: ...

    async def classificar(self, text: str) -> str:
        """Transicional hasta G6 (`respondre_pregunta.py` migra a `triar`)."""
        ...


class ConsultaDadesPort(Protocol):
    """DuckDB read_only (Aimé)."""

    async def executar(self, sql: SqlValidada) -> Resultat: ...


class CatalegPort(Protocol):
    """Catálogo YAML (Aimé)."""

    def resum(self) -> str: ...

    def cobertura(self) -> str:
        """Temas, ámbito y años de la BD en pocas líneas (Fase 2A, `catdecide-1`)."""
        ...

    def esquema_complet(self) -> str:
        """Tablas, columnas y cobertura para el agente SQL (≤ 4k tokens)."""
        ...

    def descriu(self, taula: str) -> TaulaCataleg: ...

    def nivells(self, taula: str) -> NivellsCataleg:
        """Niveles por dimensión de la tabla (D62). Vacío si no tiene bloque `nivells`."""
        ...

    def mesures(self, taula: str) -> dict[str, MesuraCataleg]:
        """Regla de agregación de cada medida de la tabla (D62)."""
        ...

    def fonts(self) -> list[Font]: ...

    def taules(self) -> list[str]:
        """Nombres de tablas y vistas permitidas (lista blanca de la guarda)."""
        ...


class VeredictePregunta(Protocol):
    """Lo que el caso de uso lee del veredicto de la guarda de la pregunta (Enric, P8)."""

    @property
    def permesa(self) -> bool: ...

    @property
    def motiu(self) -> str | None:
        """Motivo en catalán, para el usuario."""
        ...


class GuardaSQLPort(Protocol):
    """sqlglot (Enric). Lanza `SqlBloquejada` y la registra."""

    def validar(self, sql: str, consulta_id: str | None = None) -> SqlValidada: ...

    def revisar_pregunta(self, text: str, consulta_id: str | None = None) -> VeredictePregunta:
        """Guarda de la pregunta, antes de catdecide. Si bloquea, la apunta en el registro."""
        ...

    def bloquejades(self) -> list[ConsultaBloquejada]: ...


class ExportadorPort(Protocol):
    """xlsx, csv, parquet (Aimé)."""

    async def exportar(
        self,
        resultat: Resultat,
        format: FormatExport,
        titol: str,
        resposta: Resposta | None = None,
    ) -> Path:
        """`resposta` da al Excel la pregunta, la SQL, las fuentes y el gráfico principal."""
        ...


class RenderInformePort(Protocol):
    """Informe PDF con matplotlib (Aimé, D61)."""

    async def render(self, informe: DadesInforme) -> Path: ...


class FitxersPort(Protocol):
    """Ficheros temporales: MP3, Parquet, PDF (Enric). IDs aleatorios, nunca rutas del usuario."""

    async def desar(self, dades: bytes, ext: str) -> str: ...

    async def obrir(self, fitxer_id: str) -> Path: ...


class ConversesPort(Protocol):
    """Historial en SQLite y Parquet temporal del resultado de cada consulta (Aimé)."""

    async def desar(self, resposta: Resposta, resultat: Resultat | None = None) -> None:
        """Guarda la respuesta y, si hay, el `Resultat` completo (para exportar sin repetir)."""
        ...

    async def resultat(self, consulta_id: str) -> Resultat:
        """El `Resultat` guardado con `desar`. Lanza `NoTrobat` si no hay."""
        ...

    async def resposta(self, consulta_id: str) -> Resposta:
        """La `Resposta` guardada de una consulta. Lanza `NoTrobat` si no existe."""
        ...

    async def llistar(self, cerca: str | None, limit: int, offset: int) -> list[ConversaResum]: ...

    async def obtenir(self, conversa_id: str) -> Conversa:
        """Lanza `NoTrobat` si no existe."""
        ...

    async def esborrar(self, conversa_id: str | None = None) -> None:
        """None = borrar todo el historial."""
        ...
