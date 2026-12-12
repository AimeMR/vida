"""Els 11 ports (docs/03). Cadascun té un adaptador real i un fake.

El que fa I/O és `async`; la guarda i el catàleg (en memòria) són síncrons.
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
    """Pipeline LLM escalonat: `alia-40b` ràpid/raonament i `prelude-9b` (Gerard)."""

    async def generar_sql_directa(
        self,
        pregunta: str,
        esquema: str,
        historial: list[MissatgeAgent],
    ) -> RespostaSqlDirecta:
        """Fase 3 Nivell 0: SQL 1-shot sense eines amb `alia-40b` ràpid (`sql_trivial.md`)."""
        ...

    async def generar_sql(
        self,
        pregunta: str,
        esquema: str,
        historial: list[MissatgeAgent],
        nivell: NivellSQL = "estandard",
    ) -> PasAgent:
        """Fase 3 Nivells 1 i 2: agent SQL amb eines (`prelude-9b` o `alia-40b` raonament)."""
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
        """Fase 4: crida única JSON amb redacció, explicació, veu i visualitzacions."""
        ...

    async def aclarir(self, pregunta: str, cobertura: str) -> Aclariment:
        """Una pregunta curta + 2–4 opcions dins la cobertura real (`aclariment.md`)."""
        ...

    async def extreure_afirmacio(self, frase: str) -> Afirmacio:
        """Mode comprovador (A27, `docs/23`): què afirma la frase, sense comprovar-ho.

        `extreure_afirmacio.md` amb `alia-40b` ràpid. Llança `ValueError` si no surt JSON.
        """
        ...

    async def sintetitzar_comprovacio(
        self,
        comprovacio: Comprovacio,
        fets: list[Fet],
        mostra: list[Fila],
    ) -> SintesiResposta:
        """Fase 4 lleugera del comprovador: només 1–2 frases en català amb `alia-40b (nr)`."""
        ...

    async def resumir(self, fets: list[Fet]) -> str: ...

    async def redactar(self, fets: list[Fet], pregunta: str, sql: str) -> Redaccio:
        """Transicional fins a G6 (`respondre_pregunta.py` migra a `sintetitzar_resposta`)."""
        ...


class TranscripcioPort(Protocol):
    """whisper-large-v3-ca (Enric)."""

    async def transcriure(self, audio: bytes, mime: str) -> str: ...


class VeuPort(Protocol):
    """matxa-tts-ca → MP3 (Enric)."""

    async def sintetitzar(self, frase: str, veu: int) -> bytes: ...


class DecisioPort(Protocol):
    """catdecide-1 via `/chat/completions` (Gerard, Fases 2A i 2B)."""

    async def triar(
        self,
        pregunta: str,
        resum_cobertura: str,
        torn_previ: TornPrevi | None = None,
    ) -> TriatgeConsulta:
        """Fase 2A: cobertura BD, intenció i drecera `nomes_explicacio_previa`."""
        ...

    async def puntuar_complexitat(
        self,
        pregunta: str,
        taules: str,
        historial_sql: list[str],
    ) -> NivellSQL:
        """Fase 2B: complexitat SQL (`trivial` | `estandard` | `complexa`)."""
        ...

    async def comanda(self, text: str) -> Comanda: ...

    async def classificar(self, text: str) -> str:
        """Transicional fins a G6 (`respondre_pregunta.py` migra a `triar`)."""
        ...


class ConsultaDadesPort(Protocol):
    """DuckDB read_only (Aimé)."""

    async def executar(self, sql: SqlValidada) -> Resultat: ...


class CatalegPort(Protocol):
    """Catàleg YAML (Aimé)."""

    def resum(self) -> str: ...

    def cobertura(self) -> str:
        """Temes, àmbit i anys de la BD en poques línies (Fase 2A, `catdecide-1`)."""
        ...

    def esquema_complet(self) -> str:
        """Taules, columnes i cobertura per a l'agent SQL (≤ 4k tokens)."""
        ...

    def descriu(self, taula: str) -> TaulaCataleg: ...

    def nivells(self, taula: str) -> NivellsCataleg:
        """Nivells per dimensió de la taula (D62). Buit si no té bloc `nivells`."""
        ...

    def mesures(self, taula: str) -> dict[str, MesuraCataleg]:
        """Regla d'agregació de cada mesura de la taula (D62)."""
        ...

    def fonts(self) -> list[Font]: ...

    def taules(self) -> list[str]:
        """Noms de taules i vistes permeses (llista blanca de la guarda)."""
        ...


class VeredictePregunta(Protocol):
    """Allò que el cas d'ús llegeix del veredicte de la guarda de la pregunta (Enric, P8)."""

    @property
    def permesa(self) -> bool: ...

    @property
    def motiu(self) -> str | None:
        """Motiu en català, per a l'usuari."""
        ...


class GuardaSQLPort(Protocol):
    """sqlglot (Enric). Llança `SqlBloquejada` i la registra."""

    def validar(self, sql: str, consulta_id: str | None = None) -> SqlValidada: ...

    def revisar_pregunta(self, text: str, consulta_id: str | None = None) -> VeredictePregunta:
        """Guarda de la pregunta, abans de catdecide. Si bloqueja, l'apunta al registre."""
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
        """`resposta` dona a l'Excel la pregunta, la SQL, les fonts i el gràfic principal."""
        ...


class RenderInformePort(Protocol):
    """Informe PDF amb matplotlib (Aimé, D61)."""

    async def render(self, informe: DadesInforme) -> Path: ...


class FitxersPort(Protocol):
    """Fitxers temporals: MP3, Parquet, PDF (Enric). IDs aleatoris, mai rutes de l'usuari."""

    async def desar(self, dades: bytes, ext: str) -> str: ...

    async def obrir(self, fitxer_id: str) -> Path: ...


class ConversesPort(Protocol):
    """Historial en SQLite i Parquet temporal del resultat de cada consulta (Aimé)."""

    async def desar(self, resposta: Resposta, resultat: Resultat | None = None) -> None:
        """Desa la resposta i, si n'hi ha, el `Resultat` complet (per exportar sense repetir)."""
        ...

    async def resultat(self, consulta_id: str) -> Resultat:
        """El `Resultat` desat amb `desar`. Llança `NoTrobat` si no n'hi ha."""
        ...

    async def resposta(self, consulta_id: str) -> Resposta:
        """La `Resposta` desada d'una consulta. Llança `NoTrobat` si no existeix."""
        ...

    async def llistar(self, cerca: str | None, limit: int, offset: int) -> list[ConversaResum]: ...

    async def obtenir(self, conversa_id: str) -> Conversa:
        """Llança `NoTrobat` si no existeix."""
        ...

    async def esborrar(self, conversa_id: str | None = None) -> None:
        """None = esborrar tot l'historial."""
        ...
