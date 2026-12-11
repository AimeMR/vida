"""Los 11 puertos (docs/03). Cada uno tiene un adaptador real y un fake.

Lo que hace I/O es `async`; la guarda y el catálogo (en memoria) son síncronos.
"""

from pathlib import Path
from typing import Protocol

from vida.domain.models import (
    Aclariment,
    Comanda,
    ConsultaBloquejada,
    Conversa,
    ConversaResum,
    DadesInforme,
    Fet,
    Font,
    FormatExport,
    Intencio,
    MissatgeAgent,
    PasAgent,
    Redaccio,
    Resposta,
    Resultat,
    SqlValidada,
    TaulaCataleg,
)


class AgentLLMPort(Protocol):
    """prelude-9b con tools; alia-40b si `respatller` (Gerard)."""

    async def generar_sql(
        self,
        pregunta: str,
        cataleg: str,
        historial: list[MissatgeAgent],
        respatller: bool = False,
    ) -> PasAgent: ...

    async def redactar(self, fets: list[Fet], pregunta: str, sql: str) -> Redaccio: ...

    async def resumir(self, fets: list[Fet]) -> str: ...

    async def aclarir(self, pregunta: str, cataleg: str) -> Aclariment:
        """Una pregunta corta + 2–4 opciones (`aclariment.md`)."""
        ...


class TranscripcioPort(Protocol):
    """whisper-large-v3-ca (Enric)."""

    async def transcriure(self, audio: bytes, mime: str) -> str: ...


class VeuPort(Protocol):
    """matxa-tts-ca → MP3 (Enric)."""

    async def sintetitzar(self, frase: str, veu: int) -> bytes: ...


class DecisioPort(Protocol):
    """catdecide-1 (Gerard)."""

    async def classificar(self, text: str) -> Intencio: ...

    async def comanda(self, text: str) -> Comanda: ...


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
    """PDF con WeasyPrint (Gerard)."""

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
