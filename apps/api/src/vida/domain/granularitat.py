"""Coherencia de nivel territorial entre la pregunta y el resultado SQL (Gerard, G11 / P4-9).

Módulo puro del dominio (sin I/O, sin async, `mypy --strict`):
- `nivell_demanat(pregunta)`: detecta si la pregunta pide un desglose territorial concreto
  (`comarca`, `municipi`, `provincia`, `ccaa` o `total`, este para Catalunya y España).
  Las preguntas de conteo («quants municipis…»)
  o sobre un único territorio («població de Lleida») devuelven `None` para no exigir un desglose
  y dejar pasar el resultado numérico (`COUNT(*)` o 1 fila → `kpi`).
- `nivell_resultat(columnes, files)`: detecta el nivel territorial real del resultado
  reutilizando la convención `tipus == "codi_geo"` / `codi_*` de `domain/fets.py`.
- `coherent(demanat, resultat)`: devuelve `None` si cuadran o el motivo en catalán si no.
"""

import re
from typing import Literal

from vida.domain.models import Camp, Fila, Valor

NivellTerritorial = Literal["comarca", "municipi", "provincia", "ccaa", "total"]
_NivellCodi = Literal["comarca", "municipi", "provincia", "ccaa"]

_RE_CONTEO_TERRITORI = re.compile(
    r"\b(?:quants?|quantes|nombre\s+de|n[uú]mero\s+de|total\s+de)\s+"
    r"(?:municipis?|comarqu(?:es|a)|prov[ií]nci(?:es|a)|comunitats?\s+aut[òo]nomes?)\b",
    re.IGNORECASE,
)

_RE_MUNICIPI = re.compile(
    r"\bper\s+municipis?\b|"
    r"\bde\s+cada\s+municipi\b|"
    r"\btots\s+els\s+municipis\b|"
    r"\bquins\s+(?:s[oó]n\s+els\s+\d*\s*)?municipis\b|"
    r"\bels\s+\d+\s+municipis\b|"
    r"\bmunicipis\s+(?:amb\s+)?(?:m[eé]s|menys)\b|"
    r"\bentre\s+municipis\b|"
    r"\bmapa\b.*\bmunicipis\b|"
    r"\b(?:als|dels|pels|els)\s+municipis\b",
    re.IGNORECASE,
)

_RE_COMARCA = re.compile(
    r"\bper\s+comarqu(?:es|a)\b|"
    r"\bde\s+cada\s+comarca\b|"
    r"\btotes\s+les\s+comarques\b|"
    r"\bquin(?:es|a)\s+(?:s[oó]n\s+les\s+\d*\s*)?comarqu(?:es|a)\b|"
    r"\bles\s+\d+\s+comarques\b|"
    r"\bcomarques\s+(?:amb\s+)?(?:m[eé]s|menys)\b|"
    r"\bentre\s+comarques\b|"
    r"\bmapa\b.*\bcomarqu(?:es|a)\b|"
    r"\bcomarques\b",
    re.IGNORECASE,
)

_RE_PROVINCIA = re.compile(
    r"\bper\s+prov[ií]nci(?:es|a)\b|"
    r"\bde\s+cada\s+prov[ií]ncia\b|"
    r"\btotes\s+les\s+prov[ií]ncies\b|"
    r"\bquin(?:es|a)\s+(?:s[oó]n\s+les\s+\d*\s*)?prov[ií]nci(?:es|a)\b|"
    r"\bentre\s+prov[ií]ncies\b|"
    r"\bprov[ií]ncies\b",
    re.IGNORECASE,
)

_RE_CCAA = re.compile(
    r"\bcomunitats?\s+aut[òo]nomes?\b|\bper\s+comunitats\b|\bccaa\b|\bautonomies\b",
    re.IGNORECASE,
)

_RE_TOTAL = re.compile(
    r"\btota\s+espanya\b|\bespanya\s+sencera\b|\btotal\s+d'espanya\b|"
    r"\bconjunt\s+d'espanya\b|"
    r"\bcatalunya\s+sencera\b|"
    r"\btot(?:a)?\s+catalunya\b|"
    r"\bconjunt\s+de\s+catalunya\b|"
    r"\btotal\s+de\s+catalunya\b|"
    r"\bglobal\s+de\s+catalunya\b",
    re.IGNORECASE,
)

_RE_RANQUING_TOP_N = re.compile(
    r"\b(?:els|les)\s+\d+\s+(?:municipis|comarques)\b|"
    r"\btop\s+\d+\b|"
    r"\br[àa]nquing\b|"
    r"\b(?:primers?|primeres|darrers?|darreres|[uú]ltims?|[uú]ltimes)\s+\d+\b",
    re.IGNORECASE,
)


def nivell_demanat(pregunta: str) -> NivellTerritorial | None:
    """Devuelve el nivel territorial pedido en `pregunta`, o `None` si no exige desglose.

    Las preguntas de conteo («quants municipis té Osona?») devuelven `None` para que
    `coherent()` acepte el número resultante sin forzar un desglose por filas.
    """
    text = " ".join(pregunta.lower().split())
    if not text:
        return None
    if _RE_CONTEO_TERRITORI.search(text):
        return None
    # Si pide municipios (p. ej. «municipis de la comarca del Bages»), `municipi` gana a `comarca`.
    if _RE_MUNICIPI.search(text) or re.search(r"\bmunicipis\b", text):
        return "municipi"
    if _RE_COMARCA.search(text):
        return "comarca"
    if _RE_PROVINCIA.search(text):
        return "provincia"
    if _RE_CCAA.search(text):
        return "ccaa"
    if _RE_TOTAL.search(text):
        return "total"
    return None


def es_ranquing_top_n(pregunta: str) -> bool:
    """True si la pregunta pide explícitamente un top-N o rànquing (p. ej. «Els 10 municipis…»)."""
    return bool(_RE_RANQUING_TOP_N.search(pregunta))


def _te_valors(camp: str, files: list[Fila]) -> bool:
    return any(f.get(camp) is not None and str(f.get(camp)).strip() != "" for f in files)


def _nivell_codi_per_valors(valors: list[Valor]) -> Literal["comarca", "municipi"] | None:
    llargades = {len(str(v).strip()) for v in valors if v is not None and str(v).strip().isdigit()}
    if not llargades:
        return None
    if llargades <= {5, 6}:
        return "municipi"
    if llargades <= {1, 2}:
        return "comarca"
    return None


def _nivell_de_codi(camp: Camp, files: list[Fila]) -> _NivellCodi | None:
    nom = camp.camp.lower()
    if nom == "codi_municipi" or (nom.startswith("codi_") and "municipi" in nom):
        return "municipi"
    if nom == "codi_comarca" or (nom.startswith("codi_") and "comarca" in nom):
        return "comarca"
    if nom == "codi_provincia" or (nom.startswith("codi_") and "provinc" in nom):
        return "provincia"
    if nom.startswith("codi_") and "ccaa" in nom:
        return "ccaa"
    if camp.tipus == "codi_geo":
        return _nivell_codi_per_valors([f.get(camp.camp) for f in files])
    return None


def nivell_resultat(columnes: list[Camp], files: list[Fila]) -> NivellTerritorial | None:
    """Detecta el nivel territorial del resultado a partir de sus columnas `codi_geo`/`codi_*`.

    - Prioriza el código más fino presente (`municipi` > `comarca` > `provincia`).
    - Acepta también `provincia` en texto (vía `dim_territori`).
    - Devuelve `None` si hay nombres de `comarca`/`municipi` sin su `codi_*` (falta el código).
    - Devuelve `"total"` si no hay ninguna columna territorial (p. ej. `v_poblacio_any` o un total).
    """
    if not files:
        return None

    nivells_codi: set[_NivellCodi] = set()
    for c in columnes:
        niv = _nivell_de_codi(c, files)
        if niv is not None and _te_valors(c.camp, files):
            nivells_codi.add(niv)

    if "municipi" in nivells_codi:
        return "municipi"
    if "comarca" in nivells_codi:
        return "comarca"
    if "provincia" in nivells_codi:
        return "provincia"
    if "ccaa" in nivells_codi:
        return "ccaa"

    noms = {c.camp.lower() for c in columnes}
    if "provincia" in noms and any(
        c.camp.lower() == "provincia" and _te_valors(c.camp, files) for c in columnes
    ):
        return "provincia"
    # Hay columna textual de comarca/municipi/ccaa pero falta su `codi_*` (sin código no hay mapa).
    if "municipi" in noms or "comarca" in noms or "ccaa" in noms:
        return None

    return "total"


def coherent(demanat: NivellTerritorial | None, resultat: NivellTerritorial | None) -> str | None:
    """Devuelve `None` si el nivel pedido y el del resultado cuadran, o el motivo en catalán."""
    if demanat is None or demanat == resultat:
        return None

    if demanat == "comarca":
        if resultat == "municipi":
            return (
                "S'ha demanat per comarques, però el resultat està a nivell de municipi "
                "(`codi_municipi`). Agrupa per `codi_comarca, comarca` "
                "(`GROUP BY codi_comarca, comarca`)."
            )
        if resultat == "provincia":
            return (
                "S'ha demanat per comarques, però el resultat està a nivell de província. "
                "Agrupa per `codi_comarca, comarca`."
            )
        return (
            "S'ha demanat per comarques i el resultat no té `codi_comarca`. "
            "No facis servir `v_poblacio_any` (només té el total de Catalunya); consulta la taula "
            "corresponent seleccionant `codi_comarca, comarca` i agrupant per comarca."
        )

    if demanat == "municipi":
        if resultat in ("comarca", "provincia"):
            return (
                f"S'ha demanat per municipis, però el resultat està agregat per {resultat}. "
                "Consulta a nivell municipal seleccionant `codi_municipi, municipi`."
            )
        return (
            "S'ha demanat per municipis i el resultat no té `codi_municipi`. "
            "Selecciona `codi_municipi, municipi` des de la taula municipal corresponent."
        )

    if demanat == "provincia":
        return (
            "S'ha demanat per províncies i el resultat no té `provincia`. "
            "Uneix la taula de dades amb `dim_territori` (o `dim_territori_espanya` si és "
            "d'Espanya) per `codi_municipi` i agrupa per `codi_provincia, provincia`."
        )

    if demanat == "ccaa":
        return (
            "S'ha demanat per comunitats autònomes i el resultat no té `codi_ccaa`. "
            "Selecciona `codi_ccaa, ccaa` d'una taula d'Espanya i agrupa per comunitat."
        )

    # demanat == "total"
    return (
        f"S'ha demanat el total (de Catalunya o d'Espanya), però el resultat està desglossat per "
        f"{resultat or 'territoris'}. Agrega sense `GROUP BY` territorial (a Catalunya pots fer "
        "servir `v_poblacio_any`)."
    )
