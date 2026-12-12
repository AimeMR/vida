"""Niveles y granularidad (Aimé, A20 · D62, `docs/16` §3 y §5).

Módulo puro del dominio (sin I/O ni async). Lo usa la Fase 3b de Gerard (G12):

- `nivells_disponibles(...)`: qué niveles territoriales se pueden ofrecer para un resultado,
  según el catálogo. Solo los que tienen datos (A18).
- `com_calcular(...)`: cómo se llega a cada nivel: es el mismo, se agrega en SQL o hace falta
  reescribir la consulta (una llamada `A(nr)`).
- `cal_preguntar(...)`: si se devuelve un `aclariment` de `tipus: nivells` (`docs/16` §3.1).
- `sql_agregada(...)`: la SQL determinista que sube la SQL base a un nivel más grueso.
  Solo genera el texto: no ejecuta nada y la SQL pasa igualmente por la guarda.
- `text_pregunta(...)`: el texto en catalán del `aclariment` de niveles.

Los `fets` de los niveles secundarios se resumen con `fets.fets_resum()`.

Fase 1 de `docs/16` §8: solo la dimensión `territori`. Sexo y edad quedan para la fase 2.

Pasar de comarca a provincia **no** se agrega: Cerdanya, Berguedà, Osona y Selva tienen
municipios en dos provincias y se contarían dos veces. Ese salto pide reescribir a municipio.
"""

import re
from collections.abc import Sequence
from typing import Literal

from vida.domain.errors import NoAgregable
from vida.domain.models import (
    Camp,
    DimensioNivells,
    MesuraCataleg,
    OpcioNivell,
    TaulaCataleg,
)

ORDRE_TERRITORI: tuple[str, ...] = ("municipi", "comarca", "provincia", "catalunya")
"""Del más fino al más grueso."""

ETIQUETES: dict[str, str] = {
    "municipi": "Municipis",
    "comarca": "Comarques",
    "provincia": "Províncies",
    "catalunya": "Catalunya",
    "ccaa": "Comunitats autònomes",
    "espanya": "Espanya",
    "total": "Total",
    "per_sexe": "Per sexe",
    "edat": "Edat",
    "grup_quinquennal": "Grups de 5 anys",
}

ETIQUETES_DIMENSIO: dict[str, str] = {
    "territori": "Nivell territorial",
    "sexe": "Sexe",
    "edat": "Edat",
    "temps": "Període",
}

NOTES_TERRITORI: dict[str, str] = {
    "municipi": "947 municipis",
    "comarca": "43 comarques",
    "provincia": "4 províncies",
}

# Columnas territoriales: código y nombre de cada nivel (las de `dim_territori`).
_CODI: dict[str, str] = {
    "municipi": "codi_municipi",
    "comarca": "codi_comarca",
    "provincia": "codi_provincia",
}
_NOM: dict[str, str] = {"municipi": "municipi", "comarca": "comarca", "provincia": "provincia"}
_COLUMNES_TERRITORI = frozenset(_CODI.values()) | frozenset(_NOM.values())

_MESURES = ("enter", "decimal", "percentatge")

ComCalcular = Literal["mateix", "agregacio", "reescriptura"]


# --------------------------------------------------------------------- utilidades


def _index(nivell: str) -> int:
    return ORDRE_TERRITORI.index(nivell) if nivell in ORDRE_TERRITORI else -1


def _es_mesura(c: Camp) -> bool:
    """Mismo criterio que `fets.py`: una edad en años es una categoría, no una medida."""
    return c.tipus in _MESURES and c.unitat != "anys"


def columnes_territori(nivell: str) -> tuple[str, str] | None:
    """Columnas de código y nombre de un nivel (`codi_comarca`, `comarca`). `None` en Catalunya."""
    return (_CODI[nivell], _NOM[nivell]) if nivell in _CODI else None


def nivell_columnes(columnes: Sequence[Camp]) -> str:
    """Nivel territorial de un resultado por sus columnas: el código más fino presente.

    Sin columnas territoriales, `catalunya` (un total, como `v_poblacio_any`).
    """
    camps = {c.camp for c in columnes}
    for nivell in ORDRE_TERRITORI[:-1]:
        if _CODI[nivell] in camps or _NOM[nivell] in camps:
            return nivell
    return "catalunya"


def _agregable(mesures_resultat: Sequence[Camp], regles: dict[str, MesuraCataleg]) -> bool:
    """Todas las medidas del resultado tienen una regla de agregación en el catálogo."""
    return all(
        c.camp in regles and regles[c.camp].agregacio != "no_agregable" for c in mesures_resultat
    )


# ------------------------------------------------------------------ disponibles


def com_calcular(origen: str, desti: str) -> ComCalcular:
    """Cómo se obtiene `desti` a partir de un resultado al nivel `origen`.

    - `mateix`: es el mismo nivel.
    - `agregacio`: más grueso y alcanzable con `sql_agregada` (sin LLM).
    - `reescriptura`: más fino, o comarca → provincia (comarcas partidas entre provincias).
    """
    if origen == desti:
        return "mateix"
    if _index(desti) < _index(origen):
        return "reescriptura"
    if origen == "comarca" and desti == "provincia":
        return "reescriptura"
    return "agregacio"


def nivells_disponibles(
    taules: Sequence[TaulaCataleg],
    columnes: Sequence[Camp],
    demanat: str | None = None,
    equivalents: Sequence[TaulaCataleg] = (),
) -> list[DimensioNivells]:
    """Niveles territoriales que se pueden ofrecer para un resultado.

    `taules`: las tablas de la SQL base (con su catálogo). `columnes`: las del resultado.
    `demanat`: el nivel que nombra la pregunta (de `granularitat.nivell_demanat`, con
    `total` → `catalunya`); si es `None`, se marca el nivel del resultado.
    `equivalents`: las tablas de `nivells.equivalents` (misma medida a otro nivel base).

    Un nivel se ofrece si alguna tabla lo tiene en `disponibles` y se puede calcular: si es
    más grueso y se agrega, todas las medidas del resultado necesitan una regla que no sea
    `no_agregable`; si hay que reescribir, basta con que la tabla tenga ese nivel.
    Devuelve `[]` si solo hay un nivel.
    """
    origen = nivell_columnes(columnes)
    demanat = "catalunya" if demanat == "total" else demanat
    mesures = [c for c in columnes if _es_mesura(c)]

    possibles: set[str] = {origen}
    notes: dict[str, str] = {}
    for taula in taules:
        dim = taula.nivells.territori
        if dim is None:
            continue
        notes = {**dim.notes, **notes}
        for nivell in dim.disponibles:
            com = com_calcular(origen, nivell)
            if com == "agregacio" and not (dim.unio and _agregable(mesures, taula.mesures)):
                continue
            possibles.add(nivell)
    for taula in equivalents:
        dim = taula.nivells.territori
        if dim is not None:
            possibles.update(dim.disponibles)
            notes = {**dim.notes, **notes}

    nivells = [n for n in ORDRE_TERRITORI if n in possibles]
    if len(nivells) < 2:
        return []

    marcat = demanat if demanat in nivells else origen
    ordre = [marcat] + [n for n in nivells if n != marcat]
    return [
        DimensioNivells(
            id="territori",
            etiqueta=ETIQUETES_DIMENSIO["territori"],
            multiple=True,
            nivells=[
                OpcioNivell(
                    id=n,
                    etiqueta=ETIQUETES[n],
                    demanat=n == marcat,
                    nota=notes.get(n, NOTES_TERRITORI.get(n)),
                )
                for n in ordre
            ],
        )
    ]


def text_pregunta(dimensions: Sequence[DimensioNivells]) -> str:
    """«He trobat dades per comarques. També n'hi ha per municipis i per províncies. …»"""

    def per(o: OpcioNivell) -> str:
        return "el total de Catalunya" if o.id == "catalunya" else f"per {o.etiqueta.lower()}"

    def llista(parts: list[str]) -> str:
        return parts[0] if len(parts) == 1 else ", ".join(parts[:-1]) + " i " + parts[-1]

    opcions = [o for d in dimensions for o in d.nivells]
    demanats = [per(o) for o in opcions if o.demanat]
    altres = [per(o) for o in opcions if not o.demanat]
    inici = f"He trobat dades {llista(demanats)}." if demanats else "He trobat dades."
    if not altres:
        return inici
    return f"{inici} També n'hi ha {llista(altres)}. Quins nivells vols veure?"


def cal_preguntar(
    dimensions: Sequence[DimensioNivells],
    files: int,
    *,
    nivells_peticio: dict[str, list[str]] | None = None,
    preguntar_nivells: bool = True,
    per_veu: bool = False,
    canvi_de_filtre: bool = False,
) -> bool:
    """Si se pregunta al usuario qué niveles quiere (`docs/16` §3.1). Tienen que cumplirse todas.

    1. El resultado tiene ≥ 3 filas (≥ 3 territorios).
    2. Hay al menos un nivel disponible además del marcado.
    3. La petición no trae `nivells` ni `preguntar_nivells: false`.
    4. No llegó por voz (por voz no se bloquea).
    5. No es un follow-up que solo cambia un filtro («I a Lleida?»).
    """
    if files < 3 or nivells_peticio or not preguntar_nivells or per_veu or canvi_de_filtre:
        return False
    return any(not o.demanat for d in dimensions for o in d.nivells)


# -------------------------------------------------------------------- agregación

_RE_FINAL = re.compile(r"(?:\s+LIMIT\s+\d+(?:\s+OFFSET\s+\d+)?)?\s*;?\s*$", re.IGNORECASE)


def _sense_limit(sql: str) -> str:
    """Quita el `;` y el `LIMIT` del final: al agregar se suman todas las filas."""
    return _RE_FINAL.sub("", sql.strip())


def sql_agregada(
    sql_base: str,
    origen: str,
    desti: str,
    columnes: Sequence[Camp],
    mesures: dict[str, MesuraCataleg],
    taula: str,
    unio: str = "dim_territori",
) -> str:
    """SQL que sube el resultado de `sql_base` (al nivel `origen`) al nivel `desti`.

    ```sql
    WITH base AS (<sql_base sin LIMIT>)
    SELECT d.codi_comarca, d.comarca, b.periode, SUM(b.poblacio) AS poblacio
    FROM base b JOIN dim_territori d ON d.codi_municipi = b.codi_municipi
    GROUP BY ALL ORDER BY poblacio DESC
    ```

    `columnes`: las del resultado de la SQL base. `mesures`: las reglas del catálogo de
    `taula`, la tabla principal de la SQL base. Las columnas territoriales se sustituyen por
    las del nivel destino, las medidas se agregan según su regla y el resto (periode, sexe…)
    se mantiene como agrupación.

    Lanza `NoAgregable` si `com_calcular` no da `agregacio`, si falta la columna de código del
    origen o si una medida no tiene regla o es `no_agregable`.
    """
    if com_calcular(origen, desti) != "agregacio":
        raise NoAgregable(f"De {origen} a {desti} no es pot agregar: cal reescriure la consulta.")
    camps = {c.camp for c in columnes}
    codi_origen = _CODI.get(origen)
    if desti != "catalunya" and (codi_origen is None or codi_origen not in camps):
        raise NoAgregable(f"Al resultat li falta la columna {codi_origen}.")

    select: list[str] = []
    joins: list[str] = []
    if desti != "catalunya":
        select += [f"d.{_CODI[desti]}", f"d.{_NOM[desti]}"]
        joins.append(f"JOIN {unio} d ON d.{codi_origen} = b.{codi_origen}")

    agregats: list[str] = []
    for c in columnes:
        if c.camp in _COLUMNES_TERRITORI:
            continue
        if c.camp not in mesures:
            if _es_mesura(c):
                raise NoAgregable(f"No sé com s'agrega «{c.camp}».")
            select.append(f"b.{c.camp}")
            continue
        regla = mesures[c.camp]
        agregats.append(_agregat(c.camp, regla, camps, taula, origen, joins))

    if not agregats:
        raise NoAgregable("El resultat no té cap mesura per agregar.")
    primera = next(c.camp for c in columnes if c.camp in mesures)
    return (
        f"WITH base AS (\n{_sense_limit(sql_base)}\n)\n"
        f"SELECT {', '.join(select + agregats)}\n"
        f"FROM base b\n" + "".join(f"{j}\n" for j in joins) + f"GROUP BY ALL\n"
        f"ORDER BY {primera} DESC"
    )


def _agregat(
    camp: str,
    regla: MesuraCataleg,
    camps: set[str],
    taula: str,
    origen: str,
    joins: list[str],
) -> str:
    """La expresión agregada de una medida. Añade a `joins` las tablas de peso que necesite."""
    if regla.agregacio == "suma":
        return f"SUM(b.{camp}) AS {camp}"
    if regla.agregacio == "no_agregable":
        raise NoAgregable(f"«{camp}» no es pot agregar.")

    if regla.agregacio == "ponderada":
        if not regla.pes:
            raise NoAgregable(f"«{camp}» és ponderada però no té pes al catàleg.")
        pes = (
            f"b.{regla.pes}"
            if regla.pes in camps
            else _unir(regla.taula_pes or taula, regla.pes, camps, origen, joins)
        )
        denominador = f"SUM(CASE WHEN b.{camp} IS NOT NULL THEN {pes} END)"
        return f"SUM(b.{camp} * {pes}) / {denominador} AS {camp}"

    # quocient: SUM(numerador) / SUM(denominador), las dos sobre los mismos municipios.
    if not (regla.numerador and regla.denominador):
        raise NoAgregable(f"«{camp}» és un quocient sense numerador o denominador.")
    num = _unir(taula, regla.numerador, camps, origen, joins)
    den = _unir(regla.taula_pes or taula, regla.denominador, camps, origen, joins)
    return f"SUM({num}) / SUM(CASE WHEN {num} IS NOT NULL THEN {den} END) AS {camp}"


def _unir(taula: str, expressio: str, camps: set[str], origen: str, joins: list[str]) -> str:
    """Une `taula` por municipio y periodo y devuelve la columna con `expressio`."""
    if origen != "municipi" or "periode" not in camps:
        raise NoAgregable("Per ponderar cal el resultat per municipi i periode.")
    alies = f"j{len(joins)}"
    joins.append(
        f"LEFT JOIN (SELECT codi_municipi, periode, {expressio} AS valor FROM {taula}) {alies} "
        f"ON {alies}.codi_municipi = b.codi_municipi AND {alies}.periode = b.periode"
    )
    return f"{alies}.valor"
