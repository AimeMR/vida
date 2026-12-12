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
    r"\s*(milions|milio|mil|m|k)?\b\s*(%|per\s+cent|€|euros?|habitants|persones|punts)?",
)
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
    r"\b(?:habitants|poblacio|poblad[ae]s?|gent|persones|renda|cobra|cobren|guanya|guanyen|"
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
        return Diferencia("aproximat" if dif <= tol.aproximat else "fals", _r(pct), _r(punts))

    llindar_cert = tol.aproximat if comparador == "aprox" else tol.cert
    if dif <= llindar_cert:
        v: Veredicte = "cert"
    elif dif <= tol.aproximat or (comparador == "aprox" and dif <= tol.aproximat * 2):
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


def pregunta_de(a: Afirmacio) -> str:
    """La afirmación como pregunta, con plantillas fijas (sin LLM, `docs/23` §10.3)."""
    mesura = _nom_mesura(a.mesura)
    quan = f" el {a.any}" if a.any else ""
    if a.tipus == "comparacio" and len(a.territoris) >= 2:
        return f"Compara {mesura} {_de(a.territoris[0])} i {a.territoris[1]}{quan}"
    if a.tipus == "ranquing":
        return f"Rànquing de {mesura}{quan}"
    if a.tipus == "tendencia" and a.territoris:
        return f"Evolució de {mesura} {_de(a.territoris[0])}"
    territori = a.territoris[0] if a.territoris else "Catalunya"
    return f"Quina és {mesura} {_de(territori)}{quan}?"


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


def _coincideix(nom: str, territori: str) -> bool:
    a, b = _net(nom), _net(territori)
    if not b:
        return False
    parts = {p.strip() for p in a.split("/")}
    # «Madrid» casa con «Comunidad de Madrid»; «Barcelona» no casa con «Barcelonès».
    return b == a or b in parts or bool(re.search(rf"(?<![\w']){re.escape(b)}(?![\w])", a))


def _fila_de(files: list[Fila], noms: list[Camp], territori: str) -> Fila | None:
    for f in files:
        for c in noms:
            v = f.get(c.camp)
            if isinstance(v, str) and _coincideix(v, territori):
                return f
    return None


def _any_fila(fila: Fila, columnes: list[Camp]) -> int | None:
    for c in columnes:
        if c.tipus == "any":
            v = _num(fila.get(c.camp))
            return int(v) if v is not None else None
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

    if a.tipus == "comparacio":
        return _comprovar_comparacio(a, resultat, mesura, noms, font)

    territori = a.territoris[0] if a.territoris else ""
    fila = resultat.files[0] if len(resultat.files) == 1 else None
    if fila is None and territori:
        fila = _fila_de(resultat.files, noms, territori)
    real = _num(fila.get(mesura.camp)) if fila else None
    if fila is None or real is None:
        return _no_comprovable(a, f"No he trobat la dada de {territori or 'aquest territori'}.")
    if a.valor is None:
        return _no_comprovable(a, "No he entès quina xifra afirmes.")

    unitat = mesura.unitat or a.unitat
    dif = veredicte(a.valor, real, tipus_mesura(unitat, mesura.camp), a.comparador)
    any_dades = _any_fila(fila, resultat.columnes)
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
        return _no_comprovable(a, f"No he trobat la dada de {falta}.")

    valors = [ValorComprovat(territori=t1, valor=v1), ValorComprovat(territori=t2, valor=v2)]
    any_dades = _any_fila(f1, resultat.columnes) if f1 else None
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
