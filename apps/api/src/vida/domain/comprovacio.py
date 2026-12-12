"""Modo comprobador: veredicto de una afirmación con datos (Aimé, A26, `docs/23` §4, D65).

Módulo puro del dominio (sin I/O, sin async, `mypy --strict`). El veredicto lo decide este
módulo con reglas fijas; el LLM solo extrae la afirmación (`Afirmacio`) y redacta el texto.

- `llegir_quantitat(text)`: «2 milions», «8,1 M», «el 20 %», «uns 17.000 €», «el doble».
- `comparador_de(text)`: «uns», «gairebé» → `aprox`; «més de» → `mes_de`; «menys de» → `menys_de`.
- `veredicte(afirmat, real, unitat, comparador)`: tabla de `docs/23` §4.
- `pregunta_de(afirmacio)`: la afirmación como pregunta para el agente SQL de Fase 3.
- `comprovar(afirmacio, resultat, font)`: elige la fila y la medida y devuelve la `Comprovacio`.
"""

import re
import unicodedata
from dataclasses import dataclass
from typing import Literal

from vida.domain.models import (
    Afirmacio,
    Camp,
    Comprovacio,
    Fila,
    Resultat,
    Valor,
    ValorComprovat,
    Veredicte,
)

Comparador = Literal["igual", "aprox", "mes_de", "menys_de"]
TipusMesura = Literal["recompte", "euros", "percentatge", "vegades"]

# ------------------------------------------------------------------ tolerancias (§4)


@dataclass(frozen=True)
class Tolerancia:
    """Diferencia máxima para `cert` y para `aproximat` (relativa, o en puntos si `punts`)."""

    cert: float
    aproximat: float
    punts: bool = False


TOLERANCIES: dict[TipusMesura, Tolerancia] = {
    "recompte": Tolerancia(0.02, 0.10),
    "euros": Tolerancia(0.03, 0.10),
    "percentatge": Tolerancia(0.3, 1.0, punts=True),
    "vegades": Tolerancia(0.03, 0.10),
}

# Ciudades que también son provincia: se comprueban los dos niveles (§4).
AMBIGUS_CIUTAT_PROVINCIA = frozenset(
    {"barcelona", "girona", "lleida", "tarragona", "madrid", "sevilla", "valencia"}
)

# ------------------------------------------------------------------ leer cantidades

_MULTIPLICADORS: dict[str, float] = {
    "milions": 1e6,
    "milio": 1e6,
    "m": 1e6,
    "mil": 1e3,
    "k": 1e3,
}
_PROPORCIONS: dict[str, float] = {
    "el doble": 2.0,
    "el triple": 3.0,
    "el quadruple": 4.0,
    "la meitat": 0.5,
    "un terc": 1 / 3,
}
_RE_NOMBRE = re.compile(
    r"(?<![\w.,])(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d+))?"
    r"\s*(milions|milio|mil|m|k)?\b\s*(?:(?:d'\s*|de\s+|d(?=habitants\b))?"
    r"(%|per\s+cent|€|euros?|habitants|persones|punts))?",
)
_EPS = 1e-9

# Numerals catalans parlats (transcripcions de Whisper: «dos milions», «quaranta-set milions»).
_UNITATS_CA: dict[str, int] = {
    "un": 1,
    "una": 1,
    "dos": 2,
    "dues": 2,
    "tres": 3,
    "quatre": 4,
    "cinc": 5,
    "sis": 6,
    "set": 7,
    "vuit": 8,
    "huit": 8,
    "nou": 9,
    "deu": 10,
    "onze": 11,
    "dotze": 12,
    "tretze": 13,
    "catorze": 14,
    "quinze": 15,
    "setze": 16,
    "disset": 17,
    "divuit": 18,
    "dinou": 19,
}
_DESENES_CA: dict[str, int] = {
    "vint": 20,
    "trenta": 30,
    "quaranta": 40,
    "cinquanta": 50,
    "seixanta": 60,
    "setanta": 70,
    "vuitanta": 80,
    "noranta": 90,
}
_RE_NUM_PARLAT = re.compile(
    r"\b("
    r"(?:(?:dos|dues|tres|quatre|cinc|sis|set|vuit|huit|nou)-?cents?(?:es)?\s+)?"
    r"(?:cent\s+)?"
    r"(?:(?:vint-i-|trenta-|quaranta-|cinquanta-|seixanta-|setanta-|vuitanta-|noranta-)?"
    r"(?:dinou|divuit|disset|setze|quinze|catorze|tretze|dotze|onze|quatre|vuit|huit|"
    r"dues|tres|cinc|nou|deu|sis|set|dos|una|un)|"
    r"vint|trenta|quaranta|cinquanta|seixanta|setanta|vuitanta|noranta|cent)"
    r")(?:\s+(milions|milio|mil))?(?:\s+i\s+(mig|mitja))?\b"
    r"(?:\s*(?:d'\s*|de\s+|d(?=habitants\b))?(%|per\s+cent|€|euros?|habitants|persones|punts))?",
)

# Exònims català → nom oficial a DuckDB (INE) per a CCAA/províncies (`FC03`).
EXONIMS_ESPANYA: dict[str, str] = {
    "andalusia": "Andalucía",
    "arago": "Aragón",
    "asturies": "Asturias",
    "principat d'asturies": "Asturias",
    "pais basc": "País Vasco",
    "euskadi": "País Vasco",
    "castella i lleo": "Castilla y León",
    "castella-la manxa": "Castilla-La Mancha",
    "castella la manxa": "Castilla-La Mancha",
    "galicia": "Galicia",
    "murcia": "Murcia",
    "regio de murcia": "Murcia",
    "illes canaries": "Canarias",
    "canaries": "Canarias",
    "comunitat de madrid": "Comunidad de Madrid",
    "pais valencia": "Comunitat Valenciana",
}
_RE_COMPARADOR: tuple[tuple[Comparador, re.Pattern[str]], ...] = (
    ("mes_de", re.compile(r"\b(?:mes\s+de|mes\s+(?:\w+\s+){0,2}que|per\s+sobre\s+de|supera)\b")),
    (
        "menys_de",
        re.compile(r"\b(?:menys\s+de|menys\s+(?:\w+\s+){0,2}que|per\s+sota\s+de|no\s+arriba)\b"),
    ),
    (
        "aprox",
        re.compile(
            r"\b(?:uns|unes|aproximadament|gairebe|quasi|cap\s+a|al\s+voltant\s+de|vora|prop\s+de)\b"
        ),
    ),
)


def _net(text: str) -> str:
    """Minúsculas y sin acentos, para comparar nombres y palabras."""
    text = text.replace("€", " euros").replace("’", "'")
    sense = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode("ascii")
    return " ".join(sense.lower().split())


@dataclass(frozen=True)
class Quantitat:
    valor: float
    unitat: str | None  # habitants, €, %, vegades o None


def _parse_paraules_ca(bloc: str) -> float | None:
    """Converteix un numeral català en lletres («quaranta-set», «cent», «dos») a nombre."""
    total = 0
    for token in bloc.split():
        if token == "cent":
            total += 100
        elif m_cent := re.fullmatch(
            r"(dos|dues|tres|quatre|cinc|sis|set|vuit|huit|nou)-?cents?(?:es)?", token
        ):
            total += _UNITATS_CA[m_cent.group(1)] * 100
        elif token.startswith("vint-i-"):
            u = token[7:]
            if u not in _UNITATS_CA:
                return None
            total += 20 + _UNITATS_CA[u]
        elif "-" in token:
            parts = token.split("-", 1)
            if parts[0] in _DESENES_CA and parts[1] in _UNITATS_CA:
                total += _DESENES_CA[parts[0]] + _UNITATS_CA[parts[1]]
            else:
                return None
        elif token in _DESENES_CA:
            total += _DESENES_CA[token]
        elif token in _UNITATS_CA:
            total += _UNITATS_CA[token]
        else:
            return None
    return float(total) if total > 0 else None


def _llegir_numeral_parlat(net: str) -> Quantitat | None:
    """Llegeix quantitats en lletres («dos milions d'habitants», «quaranta-set milions»).

    Exigeix multiplicador o unitat (per no confondre l'article «un/una» amb una xifra).
    """
    for m in _RE_NUM_PARLAT.finditer(net):
        bloc, mult, mig, unitat = m.group(1), m.group(2), m.group(3), m.group(4)
        if mult is None and unitat is None:
            continue
        base = _parse_paraules_ca(bloc)
        if base is None:
            continue
        if mig:
            base += 0.5
        if mult:
            base *= _MULTIPLICADORS[mult]
        elif base == 1.0 and unitat in ("habitants", "persones"):
            # «un habitant» / «una persona» sense context no és una xifra macro.
            continue
        return Quantitat(base, _unitat(unitat))
    return None


def llegir_quantitat(text: str) -> Quantitat | None:
    """La primera cantidad de la frase, normalizada («2 milions» → 2.000.000).

    Ignora los años (1900–2099 sin unidad ni multiplicador). Devuelve `None` si no hay número.
    """
    net = _net(text)
    for frase, factor in _PROPORCIONS.items():
        if re.search(rf"\b{frase}\b", net):
            return Quantitat(factor, "vegades")
    if re.search(r"\bun\s+milio\s+i\s+mig\b", net):
        return Quantitat(1.5e6, None)
    if re.search(r"\bmig\s+milio\b", net):
        return Quantitat(5e5, None)
    for m in _RE_NOMBRE.finditer(net):
        enter, decimals, mult, unitat = m.group(1), m.group(2), m.group(3), m.group(4)
        valor = float(enter.replace(".", "") + (f".{decimals}" if decimals else ""))
        if mult is None and unitat is None and decimals is None and 1900 <= valor <= 2099:
            continue
        if mult:
            valor *= _MULTIPLICADORS[mult]
        if unitat is None and re.search(r"\bun\s+milio\b", net) and valor < 10:
            valor *= 1e6
        return Quantitat(valor, _unitat(unitat))
    parlat = _llegir_numeral_parlat(net)
    if parlat is not None:
        return parlat
    if re.search(r"\bun\s+milio\b", net):
        return Quantitat(1e6, None)
    return None


def _unitat(text: str | None) -> str | None:
    if text is None:
        return None
    if text.startswith(("%", "per")):
        return "%"
    if text.startswith(("€", "euro")):
        return "€"
    if text.startswith("punt"):
        return "punts"
    return "habitants"


def comparador_de(text: str) -> Comparador:
    net = _net(text)
    for comparador, patro in _RE_COMPARADOR:
        if patro.search(net):
            return comparador
    return "igual"


def any_de(text: str) -> int | None:
    m = re.search(r"\b(19\d{2}|20\d{2})\b", text)
    return int(m.group(1)) if m else None


# ------------------------------------------------------------------ detectar

_RE_MESURA = re.compile(
    r"\b(?:d?habitants|poblacio|poblad[ae]s?|gent|persones|renda|cobra|cobren|guanya|guanyen|"
    r"sou|salari|atur|aturats)\b"
)
_RE_COMPARACIO = re.compile(r"\b(?:mes|menys|doble|triple|quadruple|meitat)\b")
_RE_INTERROGATIU = re.compile(
    r"^(?:quin|quina|quins|quines|quant|quants|quanta|quantes|com|on|quan|per\s+que|que|"
    r"mostra|ensenya|dona|digues|compara|fes|vull|llista|busca|calcula|dibuixa|pinta|evolucio)\b"
)
_RE_VERB = re.compile(
    r"\b(?:te|tenen|tenia|tenien|es|son|era|eren|hi\s+ha|hi\s+havia|viuen|vivien|cobra|cobren|"
    r"guanya|guanyen|supera|superen|arriba|arriben|baixa|puja|creix|ha|han|esta|estan)\b"
)
_RE_PREFIX_AFIRMACIO = re.compile(
    r"^(?:es\s+(?:cert|veritat|real)\s+que|he\s+llegit\s+que|diuen\s+que|he\s+sentit\s+que|"
    r"m'han\s+dit\s+que|comprova(?:-ho)?(?:\s+que)?)\b"
)


def es_afirmacio(text: str) -> bool:
    """Una afirmación con un dato que se puede comprobar (no una pregunta).

    «Barcelona té 2 milions d'habitants», «És cert que a Catalunya es cobra més que a Madrid?».
    «Barcelona té 2 milions d'habitants?» es una pregunta: se responde con el dato (§9).
    """
    net = _net(text).strip(" .!¡¿")
    prefix = bool(_RE_PREFIX_AFIRMACIO.match(net))
    if not prefix and (net.endswith("?") or _RE_INTERROGATIU.match(net)):
        return False
    if not _RE_MESURA.search(net) or not _RE_VERB.search(net):
        return False
    return llegir_quantitat(net) is not None or bool(_RE_COMPARACIO.search(net))


# ------------------------------------------------------------------ veredicto


def tipus_mesura(unitat: str | None, mesura: str | None = None) -> TipusMesura:
    u = _net(unitat or "")
    if u in ("%", "punts") or "taxa" in _net(mesura or ""):
        return "percentatge"
    if u == "vegades":
        return "vegades"
    if u in ("€", "eur", "euros") or "renda" in _net(mesura or ""):
        return "euros"
    return "recompte"


@dataclass(frozen=True)
class Diferencia:
    veredicte: Veredicte
    pct: float | None
    punts: float | None


def veredicte(
    afirmat: float, real: float, tipus: TipusMesura, comparador: Comparador = "igual"
) -> Diferencia:
    """Veredicto de `afirmat` frente a `real` (`docs/23` §4).

    - `igual`: la tabla de tolerancias.
    - `aprox` («uns 8 milions»): se acepta como `cert` hasta la tolerancia de `aproximat`.
    - `mes_de` / `menys_de`: `cert` si se cumple; `aproximat` si falla por menos de la
      tolerancia de `aproximat`; si no, `fals`.
    """
    tol = TOLERANCIES[tipus]
    pct = (afirmat - real) / real * 100 if real else None
    punts = afirmat - real if tol.punts else None
    dif = abs(afirmat - real) if tol.punts else (abs(afirmat - real) / abs(real) if real else 0.0)

    if comparador in ("mes_de", "menys_de"):
        compleix = real > afirmat if comparador == "mes_de" else real < afirmat
        if compleix:
            return Diferencia("cert", _r(pct), _r(punts))
        return Diferencia(
            "aproximat" if dif <= tol.aproximat + _EPS else "fals", _r(pct), _r(punts)
        )

    llindar_cert = tol.aproximat if comparador == "aprox" else tol.cert
    if dif <= llindar_cert + _EPS:
        v: Veredicte = "cert"
    elif dif <= tol.aproximat + _EPS or (comparador == "aprox" and dif <= tol.aproximat * 2 + _EPS):
        v = "aproximat"
    else:
        v = "fals"
    return Diferencia(v, _r(pct), _r(punts))


def _r(x: float | None) -> float | None:
    return None if x is None else round(x, 1)


# ------------------------------------------------------------------ afirmación → pregunta

_NOMS_MESURA = {
    "poblacio": "la població",
    "habitants": "la població",
    "renda": "la renda neta per persona",
    "renda_neta_persona": "la renda neta per persona",
    "atur": "la taxa d'atur",
    "taxa_atur": "la taxa d'atur",
}


def _nom_mesura(mesura: str | None) -> str:
    net = _net(mesura or "poblacio")
    for clau, nom in _NOMS_MESURA.items():
        if clau in net:
            return nom
    return mesura or "la població"


def _de(nom: str) -> str:
    """«de Girona», «d'Espanya», «de l'Hospitalet»."""
    if re.match(r"[aeiouàèéíòóúAEIOUÀÈÉÍÒÓÚ]|[hH][aeiouàèéíòóú]", nom) and not re.match(
        r"(?i)(?:el|la|els|les|l')\b", nom
    ):
        return f"d'{nom}"
    return f"de {nom}"


NivellPregunta = Literal["provincies", "comunitats"]


def pregunta_de(
    a: Afirmacio, *, espanya: bool = False, nivell: NivellPregunta | None = None
) -> str:
    """La afirmación como pregunta, con plantillas fijas (sin LLM, `docs/23` §10.3).

    - `espanya`: algún territorio no es de Catalunya; se piden las tablas de España.
    - `nivell`: la frase habla de provincias, o el territorio es una comunidad autónoma.
    - Sin año, «el darrer any disponible»: si no, el agente puede sumar todos los años.
    """
    mesura = _nom_mesura(a.mesura)
    quan = f" el {a.any}" if a.any else " el darrer any disponible"
    font = " (dades d'Espanya de l'INE)" if espanya else ""
    noms_nivell = {"provincies": "de les províncies ", "comunitats": "de les comunitats "}
    nivell_txt = noms_nivell[nivell] if nivell else ""
    if a.tipus == "comparacio" and len(a.territoris) >= 2:
        t1, t2 = a.territoris[0], a.territoris[1]
        return f"Compara {mesura} {nivell_txt}{_de(t1)} i {_de(t2)}{quan}{font}"
    if a.tipus == "ranquing":
        return f"Rànquing de {mesura}{quan}"
    if a.tipus == "tendencia" and a.territoris:
        return f"Evolució de {mesura} {_de(a.territoris[0])}"
    territori = a.territoris[0] if a.territoris else "Catalunya"
    llocs = {"provincies": "de la província ", "comunitats": "de la comunitat "}
    lloc = f"{llocs[nivell]}{_de(territori)}" if nivell else _de(territori)
    return f"Quina és {mesura} {lloc}{quan}{font}?"


def es_ambigu(territori: str) -> bool:
    """Ciudad que también es provincia («Barcelona»): se comprueban los dos niveles."""
    return _net(territori).split("/")[0] in AMBIGUS_CIUTAT_PROVINCIA


# ------------------------------------------------------------------ comprobar


def _num(v: Valor) -> float | None:
    if isinstance(v, bool) or v is None:
        return None
    return float(v) if isinstance(v, int | float) else None


def _columna_mesura(columnes: list[Camp], mesura: str | None) -> Camp | None:
    numeriques = [
        c
        for c in columnes
        if c.tipus in ("enter", "decimal", "percentatge")
        and c.unitat != "anys"
        and not c.camp.startswith("codi_")
        # `SELECT MAX(periode)` no es la medida: el año no se compara con la cifra.
        and "periode" not in c.camp
        and c.camp not in ("any", "anys")
    ]
    if not numeriques:
        return None
    clau = _net(mesura or "")
    for paraula in (clau, clau.split("_")[0] if clau else ""):
        if paraula:
            for c in numeriques:
                if paraula in _net(c.camp):
                    return c
    # «població» → poblacio antes que homes/dones; «renda» → la neta antes que la bruta.
    preferides = ("poblacio", "renda_neta_persona", "taxa_atur", "rfdb_per_habitant")
    for nom in preferides:
        for c in numeriques:
            if c.camp == nom:
                return c
    return numeriques[0]


def _columnes_nom(columnes: list[Camp]) -> list[Camp]:
    return [c for c in columnes if c.tipus == "text"]


def normalitzar_territori_espanya(nom: str) -> str:
    """Tradueix exònims catalans de CCAA/províncies al nom oficial que guarda DuckDB (INE)."""
    clau = _net(nom)
    return EXONIMS_ESPANYA.get(clau, nom.strip())


def _coincideix(nom: str, territori: str, exacte: bool = False) -> bool:
    a = _net(nom)
    b = _net(normalitzar_territori_espanya(territori))
    if not b:
        return False
    parts = {p.strip() for p in a.split("/")}
    if exacte:
        return b == a or b in parts
    # «Madrid» casa con «Comunidad de Madrid»; «Barcelona» no casa con «Barcelonès».
    return b == a or b in parts or bool(re.search(rf"(?<![\w']){re.escape(b)}(?![\w])", a))


def _darrer_periode(files: list[Fila], columnes: list[Camp]) -> list[Fila]:
    """Solo las filas del último año, si el resultado trae varios."""
    camp_any = next((c.camp for c in columnes if c.tipus == "any"), None)
    if camp_any is None:
        return files
    anys = [v for f in files if (v := _num(f.get(camp_any))) is not None]
    if not anys:
        return files
    darrer = max(anys)
    return [f for f in files if _num(f.get(camp_any)) == darrer]


def _fila_de(files: list[Fila], noms: list[Camp], territori: str) -> Fila | None:
    """La fila del territorio. Si el nombre se repite en una columna (es el padre de otras
    filas: «Catalunya» en la columna `ccaa` de las provincias), esa columna no vale."""
    for exacte in (True, False):
        for c in noms:
            trobades = [
                f
                for f in files
                if isinstance(v := f.get(c.camp), str) and _coincideix(v, territori, exacte)
            ]
            if len(trobades) == 1:
                return trobades[0]
    return None


def _any_fila(
    fila: Fila, columnes: list[Camp], sql: str = "", any_demanat: int | None = None
) -> int | None:
    for c in columnes:
        if c.tipus == "any":
            v = _num(fila.get(c.camp))
            return int(v) if v is not None else None
    if any_demanat is not None and re.search(rf"\bperiode\s*=\s*{any_demanat}\b", sql):
        return any_demanat
    return None


def _no_comprovable(a: Afirmacio, motiu: str) -> Comprovacio:
    return Comprovacio(
        afirmacio=a.text,
        tipus=a.tipus,
        veredicte="no_comprovable",
        valor_afirmat=a.valor,
        unitat=a.unitat,
        motiu=motiu,
    )


def comprovar(a: Afirmacio, resultat: Resultat | None, font: str | None = None) -> Comprovacio:
    """Compara la afirmación con el resultado de la consulta y decide el veredicto.

    Si no se encuentra el dato exacto, `no_comprovable` con el motivo: nunca un veredicto
    inventado. Solo `valor` y `comparacio` (versión 1, `docs/23` §10).
    """
    if resultat is None or not resultat.files:
        return _no_comprovable(a, "No tinc dades per comprovar-ho.")
    if a.tipus not in ("valor", "comparacio"):
        return _no_comprovable(a, "Encara no sé comprovar aquest tipus d'afirmació.")

    mesura = _columna_mesura(resultat.columnes, a.mesura)
    if mesura is None:
        return _no_comprovable(a, "No he trobat la dada exacta.")
    noms = _columnes_nom(resultat.columnes)
    resultat = resultat.model_copy(
        update={"files": _darrer_periode(resultat.files, resultat.columnes)}
    )

    if a.tipus == "comparacio":
        return _comprovar_comparacio(a, resultat, mesura, noms, font)

    territori = a.territoris[0] if a.territoris else ""
    fila = resultat.files[0] if len(resultat.files) == 1 else None
    if fila is None and territori:
        fila = _fila_de(resultat.files, noms, territori)
    real = _num(fila.get(mesura.camp)) if fila else None
    if fila is None or real is None:
        de = _de(territori) if territori else "d'aquest territori"
        return _no_comprovable(a, f"No he trobat la dada {de}.")
    if a.valor is None:
        return _no_comprovable(a, "No he entès quina xifra afirmes.")

    unitat = mesura.unitat or a.unitat
    dif = veredicte(a.valor, real, tipus_mesura(unitat, mesura.camp), a.comparador)
    any_dades = _any_fila(fila, resultat.columnes, resultat.sql, a.any)
    return Comprovacio(
        afirmacio=a.text,
        tipus="valor",
        veredicte=dif.veredicte,
        valor_afirmat=a.valor,
        valor_real=real,
        unitat=unitat,
        diferencia_pct=None if dif.punts is not None else dif.pct,
        diferencia_punts=dif.punts,
        any=any_dades,
        font=font,
        valors=[ValorComprovat(territori=territori or "", valor=real)] if territori else [],
        motiu=_motiu_any(a.any, any_dades),
    )


def _comprovar_comparacio(
    a: Afirmacio, resultat: Resultat, mesura: Camp, noms: list[Camp], font: str | None
) -> Comprovacio:
    if len(a.territoris) < 2:
        return _no_comprovable(a, "Per comparar calen dos territoris.")
    t1, t2 = a.territoris[0], a.territoris[1]
    f1 = _fila_de(resultat.files, noms, t1)
    f2 = _fila_de(resultat.files, noms, t2)
    v1 = _num(f1.get(mesura.camp)) if f1 else None
    v2 = _num(f2.get(mesura.camp)) if f2 else None
    if v1 is None or v2 is None or not v2:
        falta = t1 if v1 is None else t2
        return _no_comprovable(a, f"No he trobat la dada {_de(falta)}.")

    valors = [ValorComprovat(territori=t1, valor=v1), ValorComprovat(territori=t2, valor=v2)]
    any_dades = _any_fila(f1, resultat.columnes, resultat.sql, a.any) if f1 else None
    base = Comprovacio(
        afirmacio=a.text,
        tipus="comparacio",
        veredicte="no_comprovable",
        any=any_dades,
        font=font,
        valors=valors,
        motiu=_motiu_any(a.any, any_dades),
    )

    if a.valor is not None and a.unitat == "vegades":
        # «Madrid té el doble que Barcelona»: proporción t1 / t2.
        proporcio = v1 / v2
        dif = veredicte(a.valor, proporcio, "vegades", a.comparador)
        return base.model_copy(
            update={
                "veredicte": dif.veredicte,
                "valor_afirmat": a.valor,
                "valor_real": round(proporcio, 2),
                "unitat": "vegades",
                "diferencia_pct": dif.pct,
            }
        )

    # «A Catalunya es cobra més que a Madrid»: solo el orden.
    cert = v1 < v2 if a.comparador == "menys_de" else v1 > v2
    return base.model_copy(
        update={
            "veredicte": "cert" if cert else "fals",
            "valor_real": v1,
            "unitat": mesura.unitat,
            "diferencia_pct": round((v1 - v2) / v2 * 100, 1),
        }
    )


def _motiu_any(demanat: int | None, usat: int | None) -> str | None:
    if demanat is not None and usat is not None and demanat != usat:
        return f"No tinc el {demanat}; he fet servir el {usat}."
    return None


# ------------------------------------------------------------------ correcciones y textos

ETIQUETES_VEREDICTE: dict[Veredicte, str] = {
    "cert": "És correcte",
    "aproximat": "És aproximat",
    "fals": "No és correcte",
    "no_comprovable": "No ho puc comprovar",
}


def _territori_a_la_frase(territori: str, net_frase: str) -> bool:
    """Comprova que el territori extret realment apareix a la frase (anti-al·lucinació FC04)."""
    candidats = {_net(territori), _net(normalitzar_territori_espanya(territori))}
    sense_prefix = re.sub(
        r"^(?:comunidad|comunitat|regio|region|principado|principat|illes|comarca)\s+(?:de\s+|d')?",
        "",
        _net(territori),
    )
    if sense_prefix:
        candidats.add(sense_prefix)
    # També els exònims catalans que mapegen al territori oficial (ex. «Andalusia» → «Andalucía»).
    for exo, oficial in EXONIMS_ESPANYA.items():
        if _net(oficial) in candidats:
            candidats.add(exo)
    for cand in candidats:
        cand_net = re.sub(r"^(?:l'|el\s+|la\s+|els\s+|les\s+)", "", cand).strip()
        if len(cand_net) >= 3 and re.search(rf"(?<![\w]){re.escape(cand_net)}(?![\w])", net_frase):
            return True
    return False


_RE_FORA_CATALEG = re.compile(
    r"\b(?:lloguer|lloguers|hipotec\w*|habitatg\w*|pis|pisos|immobl\w*|gasolin\w*|"
    r"electricitat|turism\w*|turist\w*|hospital\w*|escol\w*|accident\w*|delict\w*|crim\w*)\b"
)
_RE_RENDA_EXPLICITA = re.compile(r"\b(?:renda|salari|sou|sous|cobra\w*|guanya\w*|rfdb)\b")


def corregir(a: Afirmacio, frase: str) -> Afirmacio:
    """Corrige en Python lo que el modelo extrae mal (A27, `docs/23` §3, `docs/25` FC03–FC04).

    - La cifra y la unidad se vuelven a leer de la frase («2 milions», «dos milions», «el doble»).
    - El comparador de la frase gana si el modelo dijo `igual` («uns 14.000 €» → `aprox`).
    - En una frase de provincias, «Comunidad de Madrid» pasa a «Madrid».
    - Descarta territorios alucinados que no aparecen en la frase (`FC04`).
    - Normaliza exónimos catalanes de CCAA al nombre oficial INE (`FC03`).
    - Evita que temas ajenos (p. ej. «lloguer») se fuercen a `renda` (`C25b`).
    """
    canvis: dict[str, object] = {}
    net_frase = _net(frase)
    if (m_fora := _RE_FORA_CATALEG.search(net_frase)) and not _RE_RENDA_EXPLICITA.search(net_frase):
        canvis["mesura"] = m_fora.group(0)
    q = llegir_quantitat(frase)
    if q is not None:
        canvis["valor"] = q.valor
        if q.unitat is not None:
            canvis["unitat"] = q.unitat
    comparador = comparador_de(frase)
    if a.comparador == "igual" and comparador != "igual" and a.tipus == "valor":
        canvis["comparador"] = comparador
    if a.any is None and (any_frase := any_de(frase)) is not None:
        canvis["any"] = any_frase
    territoris = [t for t in a.territoris if _territori_a_la_frase(t, net_frase)]
    if "provinci" in net_frase:
        territoris = [
            re.sub(r"^(?:Comunidad|Comunitat|Regi[oó]n)\s+(?:de\s+)?", "", t) for t in territoris
        ]
    else:
        territoris = [normalitzar_territori_espanya(t) for t in territoris]
    if territoris != a.territoris:
        canvis["territoris"] = territoris
    return a.model_copy(update=canvis)


def amb_alternativa(c: Comprovacio, territori: str, nivell: str, valor: float) -> Comprovacio:
    """Añade el valor del otro nivel (ciudad o provincia) y usa el que más se acerca (§4)."""
    alternatiu = ValorComprovat(territori=territori, nivell=nivell, valor=valor)
    if c.valor_afirmat is None or c.valor_real is None or c.tipus != "valor":
        return c.model_copy(update={"valors": [*c.valors, alternatiu]})
    principal = [v.model_copy(update={"nivell": v.nivell or "municipi"}) for v in c.valors]
    if abs(c.valor_afirmat - valor) >= abs(c.valor_afirmat - c.valor_real):
        motiu_prov = f"{territori} pot ser la ciutat o la {nivell}; s'ha comprovat la ciutat."
        motiu = f"{c.motiu} {motiu_prov}" if c.motiu else motiu_prov
        return c.model_copy(update={"valors": [*principal, alternatiu], "motiu": motiu})
    dif = veredicte(c.valor_afirmat, valor, tipus_mesura(c.unitat), "igual")
    motiu_prov = f"La xifra s'acosta més a la {nivell} de {territori} que a la ciutat."
    motiu = f"{c.motiu} {motiu_prov}" if c.motiu else motiu_prov
    return c.model_copy(
        update={
            "veredicte": dif.veredicte,
            "valor_real": valor,
            "diferencia_pct": dif.pct,
            "valors": [alternatiu, *principal],
            "motiu": motiu,
        }
    )


def instruccio_sintesi(c: Comprovacio) -> str:
    """La «pregunta» que recibe la síntesis: la afirmación y el veredicto ya decidido."""
    base = (
        f"L'usuari afirma: «{c.afirmacio}». Veredicte ja decidit amb les dades: "
        f"{ETIQUETES_VEREDICTE[c.veredicte].lower()}. Explica en una o dues frases quina és la "
        "dada real (amb l'any) i no canviïs el veredicte."
    )
    if c.veredicte in ("cert", "aproximat"):
        base += (
            " L'afirmació s'accepta: no diguis «no X com s'afirma» ni la contradiguis; "
            "digues que s'acosta a la dada real."
        )
    if c.diferencia_pct is not None and c.diferencia_pct:
        sentit = "superior" if c.diferencia_pct > 0 else "inferior"
        pct = f"{abs(c.diferencia_pct):.1f}".replace(".", ",")
        base += f" La xifra afirmada és un {pct} % {sentit} a la real."
    return base
