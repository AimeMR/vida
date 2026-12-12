"""Models del domini.

La primera part reflecteix `packages/contracts/openapi.yaml` camp a camp (mateixos noms
en català). Si no coincideixen, mana el YAML. La segona part són tipus interns que
fan servir els ports i no surten per l'API.
"""

from datetime import date, datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, SerializerFunctionWrapHandler, model_serializer

# ---------------------------------------------------------------- enums del contracte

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


# ---------------------------------------------------------------- peticions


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


# ---------------------------------------------------------------- resposta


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
    """Una vista de `Visualitzacio.per_nivell` (D62): el gràfic d'un nivell."""

    dimensio: str
    nivell: str
    etiqueta: str
    principal: ChartSpec
    alternatives: list[ChartSpec] = Field(default=[], max_length=3)


class Visualitzacio(Model):
    principal: ChartSpec
    alternatives: list[ChartSpec] = Field(default=[], max_length=3)
    # buit = un sol nivell; si no, ≥ 2 vistes i la primera és la del nivell principal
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
    dimensions: list[DimensioNivells] = []  # només amb tipus = nivells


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
        """El contracte no admet null: els temps que no s'han mesurat no s'envien."""
        return {k: v for k, v in handler(self).items() if v is not None}


class ValorComprovat(Model):
    territori: str
    nivell: str | None = None
    valor: float | None


class Comprovacio(Model):
    """Veredicte del mode comprovador (docs/23, D65). El decideix `domain/comprovacio.py`."""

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


# ---------------------------------------------------------------- events SSE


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
    """Un event del stream SSE: `tipus` és l'`event:` i `dades` el `data:`."""

    tipus: TipusEvent
    dades: EventTranscripcio | EventEstat | EventAudio | Resposta | EventFi | Error


# ---------------------------------------------------------------- altres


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


# ================================================================ tipus interns


class SqlValidada(Model):
    """SQL que ha passat `GuardaSQLPort`. Només la guarda (o el seu fake) la construeix."""

    sql: str


class Resultat(Model):
    """El que retorna `ConsultaDadesPort`: totes les files (fins al LIMIT de la guarda)."""

    sql: str
    columnes: list[Camp]
    files: list[Fila]
    files_totals: int
    temps_ms: int = 0


class Fet(Model):
    """Un fet calculat per `domain/fets.py`. Són els únics números que cita l'LLM."""

    clau: str  # p. ex. "maxim", "total", "variacio"
    descripcio: str  # en català: "Municipi amb més habitants"
    valor: Valor
    unitat: str | None = None
    etiqueta: str | None = None  # a quina categoria es refereix ("Terrassa")


Intencio = Literal["dades", "cobertura", "fora_abast", "ambigua", "no_ho_diu", "afirmacio"]
NivellSQL = Literal["trivial", "estandard", "complexa"]

NomEina = Literal["descriu_taula", "executa_sql", "declarar_fora_cobertura"]


class TornPrevi(Model):
    """Resum breu de l'últim torn `ok` enviat a `catdecide-1` en Fase 2A."""

    pregunta_previa: str
    text_resposta_previa: str
    columnes_previes: list[str] = []


class TriatgeConsulta(Model):
    """Resultat de `catdecide-1` Fase 2A (cobertura BD, intenció i drecera follow-up)."""

    intencio: Intencio
    confianca: float = Field(ge=0, le=1)
    decidit: bool
    nomes_explicacio_previa: bool = False
    decidit_explicacio: bool = False


class RespostaSqlDirecta(Model):
    """Sortida 1-shot d'`alia-40b` ràpid en Fase 3 Nivell 0 (`sql_trivial.md`)."""

    estat: Literal["sql", "fora_cobertura"]
    sql: str | None = None
    motiu: str | None = None


class Afirmacio(Model):
    """El que afirma l'usuari, extret per `A(nr)` (`extreure_afirmacio.md`, docs/23 §3).

    `valor` el normalitza el model, però `domain/comprovacio.py` el torna a llegir del text.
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
    """Un missatge de l'historial de l'agent (format xat amb tool calling)."""

    rol: Literal["system", "user", "assistant", "tool"]
    contingut: str = ""
    crides: list[CridaEina] = []
    crida_id: str | None = None  # per al rol "tool"


class PasAgent(Model):
    """Una volta de l'LLM: o demana eines (`crides`) o dona la resposta final (`text`)."""

    crides: list[CridaEina] = []
    text: str | None = None
    model: str
    motiu_fi: str | None = None


class ResultatAgent(Model):
    """Sortida de l'agent SQL esglaonat (Fase 3)."""

    estat: Literal["ok", "fora_cobertura", "sense_dades"]
    resultat: Resultat | None = None
    sql: str | None = None
    motiu: str | None = None
    model: str
    intents: int


class CodificacioProposta(Model):
    """Noms de columnes proposats per l'agent post-SQL (validats per `visualitzacio.py`)."""

    x: str | None = None
    y: list[str] = []
    serie: str | None = None
    mida: str | None = None
    jerarquia: list[str] = []


class PropostaVisualitzacio(Model):
    """Una proposta de gràfic retornada per `alia-40b` ràpid en Fase 4."""

    tipus: TipusGrafic
    titol: str
    subtitol: str | None = None
    puntuacio: float = Field(ge=0, le=1)
    motiu: str
    codificacio: CodificacioProposta = CodificacioProposta()
    opcions: OpcionsGrafic = OpcionsGrafic()


class SintesiResposta(Model):
    """Sortida JSON estructurada de Fase 4 (`sintesi_visualitzacio.md`)."""

    text_resposta: str
    explicacio: str | None = None
    frases_veu: list[str] = []
    visualitzacions: list[PropostaVisualitzacio] = []


class Redaccio(Model):
    """Tipus transicional fins a G6 (`respondre_pregunta.py` migra a `SintesiResposta`)."""

    text_resposta: str
    explicacio: str | None = None  # None → s'usa la plantilla
    frases: list[str] = []  # per a TTS, en ordre


class ColumnaCataleg(Model):
    camp: str
    etiqueta: str
    tipus: TipusCamp
    unitat: str | None = None
    nivell: Literal["comarca", "municipi", "provincia", "ccaa"] | None = None


class CoberturaCataleg(Model):
    """Què cobreix una taula: àmbit, anys i límits (doble barrera de BD acotada, D56)."""

    ambit: str
    periode: str
    restriccions: str | None = None


class DimensioCataleg(Model):
    """Nivells d'una dimensió d'una taula (D62, `docs/16` §5.1)."""

    base: str  # el nivell més fi de la taula
    disponibles: list[str]  # nivells amb dades, del més fi al més gruixut; inclou `base`
    unio: str | None = None  # taula per apujar de nivell (dim_territori)
    notes: dict[str, str] = {}  # nota de cobertura per nivell, en català


class NivellsCataleg(Model):
    """Bloc `nivells` d'un YAML del catàleg: quins nivells hi ha per dimensió."""

    territori: DimensioCataleg | None = None
    sexe: DimensioCataleg | None = None
    edat: DimensioCataleg | None = None
    temps: DimensioCataleg | None = None
    equivalents: list[str] = []  # mateixa mesura a un altre nivell base, en una altra taula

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
    """Com s'agrega una mesura en apujar de nivell (bloc `mesures`)."""

    agregacio: AgregacioMesura
    pes: str | None = None  # ponderada: columna del pes
    numerador: str | None = None  # quocient: expressió SQL sobre la taula
    denominador: str | None = None  # quocient: columna del denominador
    taula_pes: str | None = None  # taula del pes o del denominador; None = la mateixa


class TaulaCataleg(Model):
    """Una taula o vista del catàleg YAML (`data/catalog/*.yaml`)."""

    nom: str
    descripcio: str
    font: Font
    cobertura: CoberturaCataleg | None = None
    columnes: list[ColumnaCataleg]
    exemples: list[str] = []
    pistes: list[str] = []
    """Com consultar-la bé (agregar per comarca, columnes d'any…): les llegeix l'agent SQL."""
    nivells: NivellsCataleg = NivellsCataleg()
    mesures: dict[str, MesuraCataleg] = {}

    @classmethod
    def des_de_yaml(cls, cru: dict[str, Any]) -> "TaulaCataleg":
        """Una entrada de `data/catalog/*.yaml` ja parsejada (format de docs/07)."""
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
