"""Modelos del dominio.

La primera parte refleja `packages/contracts/openapi.yaml` campo a campo (mismos nombres
en catalán). Si no coinciden, manda el YAML. La segunda parte son tipos internos que
usan los puertos y no salen por la API.
"""

from datetime import date, datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, SerializerFunctionWrapHandler, model_serializer

# ---------------------------------------------------------------- enums del contrato

TipusGrafic = Literal[
    "barres",
    "barres_agrupades",
    "linia",
    "area",
    "pastis",
    "dispersio",
    "bombolla",
    "caixa",
    "histograma",
    "piramide",
    "treemap",
    "dendrograma",
    "marimekko",
    "kpi",
    "mapa",
    "taula",
]
TipusCamp = Literal["text", "enter", "decimal", "percentatge", "data", "any", "codi_geo"]
EstatResposta = Literal["ok", "aclariment", "fora_abast", "sense_dades", "bloquejada"]
FaseConsulta = Literal["transcrivint", "pensant", "consultant", "dibuixant", "parlant"]
CodiError = Literal[
    "PETICIO_INVALIDA",
    "AUDIO_INVALID",
    "AUDIO_MASSA_LLARG",
    "NO_TROBAT",
    "SQL_BLOQUEJADA",
    "FORA_ABAST",
    "SENSE_DADES",
    "MODEL_NO_DISPONIBLE",
    "TEMPS_ESGOTAT",
    "LIMIT_PETICIONS",
    "ERROR_INTERN",
]
FormatExport = Literal["xlsx", "csv", "parquet"]
ModeConsulta = Literal["preguntar", "comprovar"]
TipusAfirmacio = Literal["valor", "comparacio", "ranquing", "tendencia"]
Veredicte = Literal["cert", "aproximat", "fals", "no_comprovable"]
Valor = str | int | float | bool | None
Fila = dict[str, Valor]


class Model(BaseModel):
    model_config = ConfigDict(extra="forbid")


# ---------------------------------------------------------------- peticiones


class NovaConsulta(Model):
    pregunta: str = Field(min_length=1, max_length=500)
    conversa_id: str | None = None
    resposta_veu: bool = False
    tipus_preferit: TipusGrafic | None = None
    font_preferida: str | None = None
    nivells: dict[str, list[str]] | None = None
    consulta_origen_id: str | None = None
    preguntar_nivells: bool = True
    mode: ModeConsulta = "preguntar"


class ConsultaCreada(Model):
    consulta_id: str
    conversa_id: str
    events_url: str


class TtsPeticio(Model):
    text: str = Field(max_length=1000)
    veu: int | None = Field(default=None, ge=0, le=7)


class ComandaPeticio(Model):
    text: str


class NouInforme(Model):
    conversa_id: str | None = None
    consulta_ids: list[str] = []
    titol: str | None = None


# ---------------------------------------------------------------- respuesta


class Camp(Model):
    camp: str
    etiqueta: str
    tipus: TipusCamp
    unitat: str | None = None


class Dades(Model):
    columnes: list[Camp]
    files: list[Fila] = Field(max_length=2000)


class Codificacio(Model):
    x: Camp | None = None
    y: list[Camp] = []
    serie: Camp | None = None
    mida: Camp | None = None
    jerarquia: list[Camp] = []


class OpcionsGrafic(Model):
    orientacio: Literal["vertical", "horitzontal"] = "vertical"
    apilat: bool = False
    ordre: Literal["asc", "desc"] | None = None
    mode_mapa: Literal["coropleta", "extrusio", "calor", "comparativa"] | None = None


class CapaGeo(Model):
    camp_valor: str
    etiqueta: str
    unitat: str | None = None
    valors: dict[str, float | None]


class GeoNivell(Model):
    nivell: Literal["comarca", "municipi", "provincia", "ccaa"]
    ambit: Literal["catalunya", "espanya"] | None = None
    camp_codi: str
    capes: list[CapaGeo] = Field(min_length=1, max_length=2)
    etiquetes: dict[str, str] = {}


class Geo(Model):
    nivell: Literal["comarca", "municipi", "provincia", "ccaa"]
    ambit: Literal["catalunya", "espanya"] | None = None
    camp_codi: str
    capes: list[CapaGeo] = Field(min_length=1, max_length=2)
    etiquetes: dict[str, str] = {}
    alternatiu: GeoNivell | None = None


class Mostreig(Model):
    metode: Literal["lttb", "top_n"]
    files_originals: int
    files_enviades: int


class ChartSpec(Model):
    id: str
    tipus: TipusGrafic
    titol: str
    subtitol: str | None = None
    puntuacio: float = Field(ge=0, le=1)
    motiu: str
    codificacio: Codificacio
    opcions: OpcionsGrafic = OpcionsGrafic()
    dades: Dades
    geo: Geo | None = None
    mostreig: Mostreig | None = None


class VistaNivell(Model):
    """Una vista de `Visualitzacio.per_nivell` (D62): el gráfico de un nivel."""

    dimensio: str
    nivell: str
    etiqueta: str
    principal: ChartSpec
    alternatives: list[ChartSpec] = Field(default=[], max_length=3)


class Visualitzacio(Model):
    principal: ChartSpec
    alternatives: list[ChartSpec] = Field(default=[], max_length=3)
    # vacío = un solo nivel; si no, ≥ 2 vistas y la primera es la del nivel principal
    per_nivell: list[VistaNivell] = []


class Taula(Model):
    columnes: list[Camp]
    files: list[Fila] = Field(max_length=2000)
    files_totals: int
    truncada: bool


class Font(Model):
    id: str
    nom: str
    url: str
    data_actualitzacio: date | None = None
    taules: list[str] = []


class ConsultaExplicada(Model):
    sql: str
    explicacio: str
    origen_explicacio: Literal["llm", "plantilla"]


class OpcioNivell(Model):
    id: str
    etiqueta: str
    demanat: bool
    nota: str | None = None


class DimensioNivells(Model):
    id: str
    etiqueta: str
    multiple: bool
    nivells: list[OpcioNivell] = Field(min_length=1)


class Aclariment(Model):
    pregunta: str
    opcions: list[str]
    tipus: Literal["text", "nivells"] = "text"
    dimensions: list[DimensioNivells] = []  # solo con tipus = nivells


class PasGuio(Model):
    ordre: int
    text: str
    ressaltar: list[Valor] = []


class Guio(Model):
    passos: list[PasGuio]


class TempsMs(Model):
    stt: int | None = None
    llm: int | None = None
    sql: int | None = None
    grafic: int | None = None
    tts: int | None = None

    @model_serializer(mode="wrap")
    def _sense_buits(self, handler: SerializerFunctionWrapHandler) -> dict[str, int]:
        """El contrato no admite null: los tiempos que no se han medido no se envían."""
        return {k: v for k, v in handler(self).items() if v is not None}


class ValorComprovat(Model):
    territori: str
    nivell: str | None = None
    valor: float | None


class Comprovacio(Model):
    """Veredicto del modo comprobador (docs/23, D65). Lo decide `domain/comprovacio.py`."""

    afirmacio: str
    tipus: TipusAfirmacio
    veredicte: Veredicte
    valor_afirmat: float | None = None
    valor_real: float | None = None
    unitat: str | None = None
    diferencia_pct: float | None = None
    diferencia_punts: float | None = None
    any: int | None = None
    font: str | None = None
    valors: list[ValorComprovat] = []
    motiu: str | None = None


class Resposta(Model):
    consulta_id: str
    conversa_id: str
    estat: EstatResposta
    pregunta: str
    text_resposta: str
    audio_url: str | None = None
    consulta: ConsultaExplicada | None = None
    visualitzacio: Visualitzacio | None = None
    taula: Taula | None = None
    fonts: list[Font]
    aclariment: Aclariment | None = None
    guio: Guio | None = None
    informe_id: str | None = None
    temps_ms: TempsMs
    creada: datetime | None = None
    nivells_disponibles: list[DimensioNivells] = []
    comprovacio: Comprovacio | None = None


class ErrorDetall(Model):
    codi: CodiError
    missatge: str
    consulta_id: str | None = None


class Error(Model):
    error: ErrorDetall


class EstatConsulta(Model):
    consulta_id: str
    estat: Literal["en_curs", "acabada", "error"]
    ultim_estat: FaseConsulta | None = None
    resposta: Resposta | None = None
    error: Error | None = None


# ---------------------------------------------------------------- eventos SSE


class EventTranscripcio(Model):
    text: str


class EventEstat(Model):
    estat: FaseConsulta
    missatge: str | None = None


class EventAudio(Model):
    ordre: int = Field(ge=1)
    text: str
    audio_url: str


class EventFi(Model):
    consulta_id: str


TipusEvent = Literal["transcripcio", "estat", "audio", "resultat", "fi", "error"]


class Event(Model):
    """Un evento del stream SSE: `tipus` es el `event:` y `dades` el `data:`."""

    tipus: TipusEvent
    dades: EventTranscripcio | EventEstat | EventAudio | Resposta | EventFi | Error


# ---------------------------------------------------------------- otros


class FrasePont(Model):
    n: int
    text: str
    audio_url: str


class ConversaResum(Model):
    conversa_id: str
    titol: str
    creada: datetime
    actualitzada: datetime
    n_consultes: int


class Conversa(Model):
    conversa_id: str
    titol: str
    consultes: list[Resposta]


class ConsultaBloquejada(Model):
    consulta_id: str
    sql: str
    motiu: str
    data: datetime


AccioComanda = Literal[
    "seguent", "anterior", "ressaltar", "canviar_grafic", "repetir", "desconeguda"
]


class Comanda(Model):
    accio: AccioComanda
    parametres: dict[str, Any] = {}


class InformeCreat(Model):
    informe_id: str


class EstatInforme(Model):
    informe_id: str
    estat: Literal["generant", "llest", "error"]
    fitxer_url: str | None = None
    error: Error | None = None


# ================================================================ tipos internos


class SqlValidada(Model):
    """SQL que ha pasado `GuardaSQLPort`. Solo la guarda (o su fake) la construye."""

    sql: str


class Resultat(Model):
    """Lo que devuelve `ConsultaDadesPort`: todas las filas (hasta el LIMIT de la guarda)."""

    sql: str
    columnes: list[Camp]
    files: list[Fila]
    files_totals: int
    temps_ms: int = 0


class Fet(Model):
    """Un hecho calculado por `domain/fets.py`. Son los únicos números que cita el LLM."""

    clau: str  # p. ej. "maxim", "total", "variacio"
    descripcio: str  # en catalán: "Municipi amb més habitants"
    valor: Valor
    unitat: str | None = None
    etiqueta: str | None = None  # a qué categoría se refiere ("Terrassa")


Intencio = Literal["dades", "cobertura", "fora_abast", "ambigua", "no_ho_diu", "afirmacio"]
NivellSQL = Literal["trivial", "estandard", "complexa"]

NomEina = Literal["descriu_taula", "executa_sql", "declarar_fora_cobertura"]


class TornPrevi(Model):
    """Resumen breve del último turno `ok` enviado a `catdecide-1` en Fase 2A."""

    pregunta_previa: str
    text_resposta_previa: str
    columnes_previes: list[str] = []


class TriatgeConsulta(Model):
    """Resultado de `catdecide-1` Fase 2A (cobertura BD, intención y atajo follow-up)."""

    intencio: Intencio
    confianca: float = Field(ge=0, le=1)
    decidit: bool
    nomes_explicacio_previa: bool = False
    decidit_explicacio: bool = False


class RespostaSqlDirecta(Model):
    """Salida 1-shot de `alia-40b` rápido en Fase 3 Nivel 0 (`sql_trivial.md`)."""

    estat: Literal["sql", "fora_cobertura"]
    sql: str | None = None
    motiu: str | None = None


class Afirmacio(Model):
    """Lo que afirma el usuario, extraído por `A(nr)` (`extreure_afirmacio.md`, docs/23 §3).

    `valor` lo normaliza el modelo, pero `domain/comprovacio.py` lo vuelve a leer del texto.
    """

    text: str
    tipus: TipusAfirmacio = "valor"
    territoris: list[str] = []
    mesura: str | None = None
    any: int | None = None
    valor: float | None = None
    unitat: str | None = None
    comparador: Literal["igual", "aprox", "mes_de", "menys_de"] = "igual"


class CridaEina(Model):
    id: str
    nom: NomEina
    arguments: dict[str, str]


class MissatgeAgent(Model):
    """Un mensaje del historial del agente (formato chat con tool calling)."""

    rol: Literal["system", "user", "assistant", "tool"]
    contingut: str = ""
    crides: list[CridaEina] = []
    crida_id: str | None = None  # para rol "tool"


class PasAgent(Model):
    """Una vuelta del LLM: o pide herramientas (`crides`) o da la respuesta final (`text`)."""

    crides: list[CridaEina] = []
    text: str | None = None
    model: str
    motiu_fi: str | None = None


class ResultatAgent(Model):
    """Salida del agente SQL escalonado (Fase 3)."""

    estat: Literal["ok", "fora_cobertura", "sense_dades"]
    resultat: Resultat | None = None
    sql: str | None = None
    motiu: str | None = None
    model: str
    intents: int


class CodificacioProposta(Model):
    """Nombres de columnas propuestos por el agente post-SQL (validados por `visualitzacio.py`)."""

    x: str | None = None
    y: list[str] = []
    serie: str | None = None
    mida: str | None = None
    jerarquia: list[str] = []


class PropostaVisualitzacio(Model):
    """Una propuesta de gráfico devuelta por `alia-40b` rápido en Fase 4."""

    tipus: TipusGrafic
    titol: str
    subtitol: str | None = None
    puntuacio: float = Field(ge=0, le=1)
    motiu: str
    codificacio: CodificacioProposta = CodificacioProposta()
    opcions: OpcionsGrafic = OpcionsGrafic()


class SintesiResposta(Model):
    """Salida JSON estructurada de Fase 4 (`sintesi_visualitzacio.md`)."""

    text_resposta: str
    explicacio: str | None = None
    frases_veu: list[str] = []
    visualitzacions: list[PropostaVisualitzacio] = []


class Redaccio(Model):
    """Tipo transicional hasta G6 (`respondre_pregunta.py` migra a `SintesiResposta`)."""

    text_resposta: str
    explicacio: str | None = None  # None → se usa la plantilla
    frases: list[str] = []  # para TTS, en orden


class ColumnaCataleg(Model):
    camp: str
    etiqueta: str
    tipus: TipusCamp
    unitat: str | None = None
    nivell: Literal["comarca", "municipi", "provincia", "ccaa"] | None = None


class CoberturaCataleg(Model):
    """Qué cubre una tabla: ámbito, años y límites (doble barrera de BD acotada, D56)."""

    ambit: str
    periode: str
    restriccions: str | None = None


class DimensioCataleg(Model):
    """Niveles de una dimensión de una tabla (D62, `docs/16` §5.1)."""

    base: str  # el nivel más fino de la tabla
    disponibles: list[str]  # niveles con datos, del más fino al más grueso; incluye `base`
    unio: str | None = None  # tabla para subir de nivel (dim_territori)
    notes: dict[str, str] = {}  # nota de cobertura por nivel, en catalán


class NivellsCataleg(Model):
    """Bloque `nivells` de un YAML del catálogo: qué niveles hay por dimensión."""

    territori: DimensioCataleg | None = None
    sexe: DimensioCataleg | None = None
    edat: DimensioCataleg | None = None
    temps: DimensioCataleg | None = None
    equivalents: list[str] = []  # misma medida a otro nivel base, en otra tabla

    def dimensions(self) -> dict[str, DimensioCataleg]:
        return {
            nom: d
            for nom, d in (
                ("territori", self.territori),
                ("sexe", self.sexe),
                ("edat", self.edat),
                ("temps", self.temps),
            )
            if d is not None
        }


AgregacioMesura = Literal["suma", "ponderada", "quocient", "no_agregable"]


class MesuraCataleg(Model):
    """Cómo se agrega una medida al subir de nivel (bloque `mesures`)."""

    agregacio: AgregacioMesura
    pes: str | None = None  # ponderada: columna del peso
    numerador: str | None = None  # quocient: expresión SQL sobre la tabla
    denominador: str | None = None  # quocient: columna del denominador
    taula_pes: str | None = None  # tabla del peso o del denominador; None = la misma


class TaulaCataleg(Model):
    """Una tabla o vista del catálogo YAML (`data/catalog/*.yaml`)."""

    nom: str
    descripcio: str
    font: Font
    cobertura: CoberturaCataleg | None = None
    columnes: list[ColumnaCataleg]
    exemples: list[str] = []
    pistes: list[str] = []
    """Cómo consultarla bien (agregar por comarca, columnas de año…): las lee el agente SQL."""
    nivells: NivellsCataleg = NivellsCataleg()
    mesures: dict[str, MesuraCataleg] = {}

    @classmethod
    def des_de_yaml(cls, cru: dict[str, Any]) -> "TaulaCataleg":
        """Una entrada de `data/catalog/*.yaml` ya parseada (formato de docs/07)."""
        return cls(
            nom=cru["taula"],
            descripcio=cru["descripcio"],
            cobertura=cru.get("cobertura"),
            font=Font(**cru["font"], taules=[cru["taula"]]),
            columnes=cru["columnes"],
            exemples=cru.get("exemples", []),
            pistes=cru.get("pistes", []),
            nivells=cru.get("nivells") or {},
            mesures=cru.get("mesures") or {},
        )


class DadesInforme(Model):
    titol: str
    respostes: list[Resposta]
    fets: list[Fet]
    resum: str
