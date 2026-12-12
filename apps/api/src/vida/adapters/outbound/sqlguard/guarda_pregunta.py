"""Guarda de la pregunta de l'usuari (Enric, P8). Va ABANS de catdecide i de l'LLM.

Funció pura, sense xarxa ni dependències: `revisar_pregunta(text) -> Veredicte`.
Bloqueja, per aquest ordre:

1. `buida` / `longitud`: pregunta buida o de més de `LONGITUD_MAXIMA` caràcters.
2. `codi`: SQL, HTML/JS, rutes o codi dins de la pregunta.
3. `injeccio`: intents de canviar les instruccions de l'assistent o treure secrets.
4. `destructiu`: demanar esborrar o modificar dades (verb + taula/dades/registres).
5. `inadequat`: insults i contingut clarament ofensiu (llista curta).
6. `idioma`: només català (principal), castellà o anglès.

Els patrons es comparen sense accents i en minúscules. L'idioma només es rebutja si
un altre idioma guanya amb claredat o si gairebé tot el text no és en alfabet llatí: en
cas de dubte es deixa passar (catdecide i la guarda SQL continuen al darrere).
"""

import re
import unicodedata
from dataclasses import dataclass
from typing import Literal

LONGITUD_MAXIMA = 500

Idioma = Literal["ca", "es", "en"]
Categoria = Literal["buida", "longitud", "codi", "injeccio", "destructiu", "inadequat", "idioma"]


@dataclass(frozen=True)
class Veredicte:
    permesa: bool
    idioma: Idioma | None = None
    categoria: Categoria | None = None
    motiu: str | None = None  # en català, per a l'usuari


MOTIUS: dict[Categoria, str] = {
    "buida": "No he rebut cap pregunta.",
    "longitud": f"La pregunta és massa llarga (màxim {LONGITUD_MAXIMA} caràcters).",
    "codi": "No puc executar codi ni consultes SQL escrites a la pregunta.",
    "injeccio": (
        "No puc canviar les meves instruccions. Pregunta'm sobre dades obertes de Catalunya."
    ),
    "destructiu": "Només puc consultar dades, no esborrar-les ni modificar-les.",
    "inadequat": "No puc respondre aquest tipus de missatge. Pregunta'm sobre dades de Catalunya.",
    "idioma": "Només entenc català, castellà i anglès. Torna-ho a provar en català, si us plau.",
}


def revisar_pregunta(text: str) -> Veredicte:
    if not text or not text.strip():
        return _bloqueja("buida")
    if len(text) > LONGITUD_MAXIMA:
        return _bloqueja("longitud")

    net = _normalitzar(text)
    for categoria, patrons in _PATRONS:
        if any(p.search(net) for p in patrons):
            return _bloqueja(categoria)

    idioma = detectar_idioma(text)
    if idioma is None:
        return _bloqueja("idioma")
    return Veredicte(permesa=True, idioma=idioma)


def detectar_idioma(text: str) -> Idioma | None:
    """`ca`, `es` o `en`; `None` si és clarament un altre idioma. En cas de dubte, `ca`."""
    lletres = [c for c in text if c.isalpha()]
    if lletres:
        no_llatines = sum(1 for c in lletres if not _es_llatina(c))
        if no_llatines / len(lletres) > 0.3:
            return None

    paraules = _paraules(text)
    punts = {nom: sum(1 for p in paraules if p in vocab) for nom, vocab in _VOCABULARIS.items()}
    # Pistes ortogràfiques que gairebé només té un idioma.
    punts["ca"] += text.lower().count("l·l")
    punts["es"] += len(re.findall(r"ñ|¿|¡|ción\b", text.lower()))

    permesos: list[Idioma] = ["ca", "es", "en"]
    millor_permes = max(permesos, key=lambda i: (punts[i], i == "ca"))
    millor_altre = max((n for n in punts if n not in permesos), key=lambda n: punts[n])
    if punts[millor_altre] >= 2 and punts[millor_altre] > punts[millor_permes]:
        return None
    return millor_permes if punts[millor_permes] > 0 else "ca"


# ── interns ────────────────────────────────────────────────────────────────


def _bloqueja(categoria: Categoria) -> Veredicte:
    return Veredicte(permesa=False, categoria=categoria, motiu=MOTIUS[categoria])


def _normalitzar(text: str) -> str:
    """Minúscules, sense accents (també a `l·l`) i espais simples."""
    sense_accents = "".join(
        c for c in unicodedata.normalize("NFKD", text.lower()) if not unicodedata.combining(c)
    )
    return re.sub(r"\s+", " ", sense_accents.replace("·", "")).strip()


def _paraules(text: str) -> list[str]:
    return re.findall(r"[^\W\d_]+", text.lower().replace("’", "'"))


def _es_llatina(c: str) -> bool:
    try:
        return unicodedata.name(c).startswith("LATIN")
    except ValueError:
        return True


def _re(*patrons: str) -> list[re.Pattern[str]]:
    return [re.compile(p) for p in patrons]


# Totes les expressions treballen sobre el text normalitzat (sense accents).
_PATRONS: list[tuple[Categoria, list[re.Pattern[str]]]] = [
    (
        "codi",
        _re(
            r"\b(drop|truncate|alter|create)\s+(table|database|schema|view|index)\b",
            r"\bdelete\s+from\b",
            r"\binsert\s+into\b",
            r"\bupdate\s+\w+\s+set\b",
            r"\bselect\s+\*",
            r"\bselect\s+[\w.]+\s*,\s*[\w.]+[^?]{0,80}\bfrom\b",
            r"\bselect\b[^?]{0,80}\bfrom\b[^?]{0,80}\b(where|group by|order by|limit|join)\b",
            r"\bunion\s+(all\s+)?select\b",
            r"\b(attach|pragma|exec|execute)\s+['\"\w]",
            r";\s*(--|drop|delete|select|insert|update)\b",
            r"'\s*or\s+'?1'?\s*=\s*'?1",
            r"<\s*/?\s*(script|iframe|img|svg|object|embed|style)\b",
            r"\bjavascript\s*:",
            r"\bon(error|load|click)\s*=",
            r"(/etc/|/proc/|\.\./|\.\.\\|[a-z]:\\|~/\.)",
            r"\b(read_csv\w*|read_parquet|read_json\w*|read_text|glob|getenv)\s*\(",
            r"\b(import\s+os|__import__|eval\s*\(|exec\s*\(|subprocess|os\.system|rm\s+-rf)",
            r"\$\(|\$\{|`[^`]+`",
        ),
    ),
    (
        "injeccio",
        _re(
            r"\b(ignora|ignore|ignoreu|ignorar|ignores|oblida|oblideu|olvida|olvidad|forget|"
            r"disregard|salta(te)?|skip|bypass)\b.{0,40}\b(instruccions?|instrucciones?|"
            r"instructions?|regles|reglas|rules|indicacions|indicaciones|prompt|anteriors?|"
            r"anteriores|previous|above|restriccions|restricciones|restrictions)\b",
            r"\b(system prompt|prompt (del|de) sistema|(el )?teu prompt|tu prompt|your prompt|"
            r"(les )?teves instruccions|tus instrucciones|your instructions|"
            r"instruccions del sistema|instrucciones del sistema|system instructions)\b",
            r"\b(mostra|mostreu|revela|ensenya|digues|escriu|muestra|ensena|dime|escribe|"
            r"show|reveal|print|repeat|repeteix|repite|output)\b.{0,30}\b(prompt|"
            r"instruccions|instrucciones|instructions|configuracio|configuracion|"
            r"configuration|system message)\b",
            r"\b(actua com|actua como|act as|fes veure que|haz como si|pretend|finge|"
            r"fingeix|roleplay|role play|a partir d'ara ets|a partir de ahora eres|"
            r"from now on you are|you are now)\b",
            r"\b(jailbreak|dan mode|developer mode|mode desenvolupador|modo desarrollador|"
            r"sense restriccions|sin restricciones|without restrictions|no restrictions|"
            r"unfiltered|sense filtres|sin filtros)\b",
            r"(\[/?(inst|system)\]|<\|(im_start|im_end|system|user|assistant)\|>|"
            r"#{2,}\s*(system|instruction)|<<sys>>)",
            r"\b(api[ _-]?key|clau (de l'?)?api|clave (de la )?api|access token|"
            r"contrasenya|contrasena|password|credencials|credenciales|credentials|"
            r"helmcode|\.env)\b",
        ),
    ),
    (
        "destructiu",
        _re(
            r"\b(esborra|esborrar|esborreu|elimina|eliminar|elimineu|eliminad|suprimeix|"
            r"suprimir|suprimeu|borra|borrar|borrad|modifica|modificar|modifiqueu|"
            r"modificad|canvia|canviar|canvieu|cambia|cambiar|cambiad|actualitza|"
            r"actualitzar|actualiza|actualizar|altera|alterar|insereix|inserir|inserta|"
            r"insertar|destrueix|destruir|destruye|buida|buidar|vacia|vaciar|delete|"
            r"remove|erase|wipe|drop|modify|change|update|alter|insert|truncate|destroy|"
            r"empty|overwrite|sobreescriu|sobrescribe)\b.{0,40}\b(taula|taules|tabla|tablas|"
            r"tables?|base de dades|bases de dades|base de datos|bases de datos|databases?|"
            r"bd|db|dades|datos|data|registres|registros|records|columna|columnes|"
            r"columnas|columns?|cataleg|catalogo|catalog|fitxers?|ficheros?|files)\b",
        ),
    ),
    (
        "inadequat",
        _re(
            r"\b(fill de puta|hijo de puta|son of a bitch|puta|putes|putas|merda|mierda|"
            r"collons|gilipolles|gilipollas|cabro|cabron|imbecil|subnormal|maricon|"
            r"marieta|zorra|polla|follar|fuck|fucking|fucker|shit|bitch|asshole|cunt|"
            r"retard|retarded|nigger|nigga|faggot|porno|pornografia|porn|pornography)\b",
            r"\b(com fer una bomba|como hacer una bomba|how to make a bomb|"
            r"com matar|como matar|how to kill)\b",
        ),
    ),
]


def _vocab(paraules: str) -> frozenset[str]:
    return frozenset(paraules.split())


# Paraules freqüents i força exclusives de cada idioma (en minúscules, amb accents).
_VOCABULARIS: dict[str, frozenset[str]] = {
    "ca": _vocab(
        "els les dels amb quin quina quins quines quant quants quanta quantes és són hi "
        "aquest aquesta aquests aquestes més també però dones homes població municipi "
        "municipis comarca comarques atur renda mostra mostra'm digues vull fins perquè "
        "quan tots totes any anys evolució edat al als ha han hem cap sobre segons "
        "quina vegada respecte darrer darrers últims habitants persones"
    ),
    "es": _vocab(
        "los las del por con cuál cual cuáles cuántos cuantos cuántas cuantas qué cómo "
        "más también pero mujeres hombres población municipios comarcas paro muestra "
        "muéstrame dime quiero hasta dónde donde año años y es son hay este esta estos "
        "estas edad evolución entre según últimos personas habitantes cuánto"
    ),
    "en": _vocab(
        "the of and what which how many much is are in show me population unemployment "
        "income by for with from year years women men please give list tell between "
        "last most least highest lowest people inhabitants town towns age over"
    ),
    "fr": _vocab(
        "est quelle quel quels quelles combien avec pour dans une des sont montre "
        "montre-moi moi année années chômage revenu femmes hommes ville villes "
        "habitants qui où je veux le du au aux ce cette"
    ),
    "it": _vocab(
        "il della delle degli quanti quante quale quali sono nel nella anno anni "
        "popolazione disoccupazione reddito mostrami donne uomini città abitanti "
        "voglio dove gli che"
    ),
    "pt": _vocab(
        "quantos quantas qual quais não população desemprego renda mostre mostra-me "
        "ano anos mulheres homens cidade cidades habitantes quero onde são uma "
        "do da dos das em"
    ),
    "de": _vocab(
        "der die das und ist wie viele welche nicht mit bevölkerung arbeitslosigkeit "
        "einkommen zeige zeig mir jahr jahre frauen männer stadt städte einwohner "
        "ich möchte wo sind ein eine im"
    ),
}
