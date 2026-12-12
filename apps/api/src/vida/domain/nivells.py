"""Nivells i granularitat (Aimé, A20 · D62, `docs/16` §3 i §5).

Mòdul pur del domini (sense I/O ni async). L'usa la Fase 3b de Gerard (G12):

- `nivells_disponibles(...)`: quins nivells territorials es poden oferir per a un resultat,
  segons el catàleg. Només els que tenen dades (A18).
- `com_calcular(...)`: com s'arriba a cada nivell: és el mateix, s'agrega en SQL o cal
  reescriure la consulta (una crida `A(nr)`).
- `cal_preguntar(...)`: si es retorna un `aclariment` de `tipus: nivells` (`docs/16` §3.1).
- `sql_agregada(...)`: la SQL determinista que apuja la SQL base a un nivell més gruixut.
  Només genera el text: no executa res i la SQL passa igualment per la guarda.
- `text_pregunta(...)`: el text en català de l'`aclariment` de nivells.

Els `fets` dels nivells secundaris es resumeixen amb `fets.fets_resum()`.

Fase 1 de `docs/16` §8: només la dimensió `territori`. Sexe i edat queden per a la fase 2.

Passar de comarca a província **no** s'agrega: Cerdanya, Berguedà, Osona i Selva tenen
municipis en dues províncies i es comptarien dues vegades. Aquest salt demana reescriure a
municipi.

Dos àmbits (A19, `docs/21`), segons el catàleg de les taules de la consulta:

- `catalunya`: municipi → comarca → provincia → catalunya (amb `dim_territori`).
- `espanya`: municipi → provincia → ccaa → espanya (amb `dim_territori_espanya`). Tota
  província és dins d'una sola CCAA, així que aquí tot salt cap amunt s'agrega.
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

Ambit = Literal["catalunya", "espanya"]

ORDRE_TERRITORI: tuple[str, ...] = ("municipi", "comarca", "provincia", "catalunya")
"""Del més fi al més gruixut (Catalunya)."""

ORDRE_ESPANYA: tuple[str, ...] = ("municipi", "provincia", "ccaa", "espanya")
"""Del més fi al més gruixut (Espanya)."""

TOTALS: frozenset[str] = frozenset({"catalunya", "espanya"})
"""Nivells sense columna territorial: el total de l'àmbit."""

NIVELLS_TERRITORI: frozenset[str] = frozenset(ORDRE_TERRITORI) | frozenset(ORDRE_ESPANYA)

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

NOTES_ESPANYA: dict[str, str] = {
    "municipi": "8.132 municipis",
    "provincia": "52 províncies",
    "ccaa": "19 comunitats i ciutats autònomes",
}

# Columnes territorials: codi i nom de cada nivell (les de `dim_territori`).
_CODI: dict[str, str] = {
    "municipi": "codi_municipi",
    "comarca": "codi_comarca",
    "provincia": "codi_provincia",
    "ccaa": "codi_ccaa",
}
_NOM: dict[str, str] = {
    "municipi": "municipi",
    "comarca": "comarca",
    "provincia": "provincia",
    "ccaa": "ccaa",
}
_COLUMNES_TERRITORI = frozenset(_CODI.values()) | frozenset(_NOM.values())

_MESURES = ("enter", "decimal", "percentatge")

ComCalcular = Literal["mateix", "agregacio", "reescriptura"]


# --------------------------------------------------------------------- utilitats


def ordre(ambit: Ambit = "catalunya") -> tuple[str, ...]:
    """Els nivells de l'àmbit, del més fi al més gruixut."""
    return ORDRE_ESPANYA if ambit == "espanya" else ORDRE_TERRITORI


def total(ambit: Ambit = "catalunya") -> str:
    """El nivell del total de l'àmbit (`catalunya` o `espanya`)."""
    return ordre(ambit)[-1]


def notes_territori(ambit: Ambit = "catalunya") -> dict[str, str]:
    return NOTES_ESPANYA if ambit == "espanya" else NOTES_TERRITORI


def ambit_taules(taules: Sequence[TaulaCataleg]) -> Ambit:
    """`espanya` si alguna taula amb nivells va de municipi a Espanya; si no, `catalunya`."""
    for t in taules:
        dim = t.nivells.territori
        if dim is not None and (
            "espanya" in dim.disponibles or "ccaa" in dim.disponibles or dim.base == "ccaa"
        ):
            return "espanya"
    return "catalunya"


def _index(nivell: str, ambit: Ambit = "catalunya") -> int:
    o = ordre(ambit)
    return o.index(nivell) if nivell in o else -1


def _es_mesura(c: Camp) -> bool:
    """Mateix criteri que `fets.py`: una edat en anys és una categoria, no una mesura."""
    return c.tipus in _MESURES and c.unitat != "anys"


def columnes_territori(nivell: str) -> tuple[str, str] | None:
    """Columnes de codi i nom d'un nivell (`codi_comarca`, `comarca`). `None` a Catalunya."""
    return (_CODI[nivell], _NOM[nivell]) if nivell in _CODI else None


def nivell_columnes(columnes: Sequence[Camp], ambit: Ambit = "catalunya") -> str:
    """Nivell territorial d'un resultat per les seves columnes: el codi més fi present.

    Sense columnes territorials, el total de l'àmbit (`catalunya`, com `v_poblacio_any`).
    """
    camps = {c.camp for c in columnes}
    for nivell in ordre(ambit)[:-1]:
        if _CODI[nivell] in camps or _NOM[nivell] in camps:
            return nivell
    return total(ambit)


def _agregable(mesures_resultat: Sequence[Camp], regles: dict[str, MesuraCataleg]) -> bool:
    """Totes les mesures del resultat tenen una regla d'agregació al catàleg."""
    return all(
        c.camp in regles and regles[c.camp].agregacio != "no_agregable" for c in mesures_resultat
    )


# ------------------------------------------------------------------ disponibles


def com_calcular(origen: str, desti: str, ambit: Ambit = "catalunya") -> ComCalcular:
    """Com s'obté `desti` a partir d'un resultat al nivell `origen`.

    - `mateix`: és el mateix nivell.
    - `agregacio`: més gruixut i assolible amb `sql_agregada` (sense LLM).
    - `reescriptura`: més fi, o comarca → provincia (comarques partides entre províncies).
    """
    if origen == desti:
        return "mateix"
    if _index(desti, ambit) < _index(origen, ambit):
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
    """Nivells territorials que es poden oferir per a un resultat.

    `taules`: les taules de la SQL base (amb el seu catàleg). `columnes`: les del resultat.
    `demanat`: el nivell que anomena la pregunta (de `granularitat.nivell_demanat`; `total`,
    `catalunya` o `espanya` → el total de l'àmbit); si és `None`, es marca el nivell del resultat.
    `equivalents`: les taules de `nivells.equivalents` (mateixa mesura a un altre nivell base).

    Un nivell s'ofereix si alguna taula el té a `disponibles` i es pot calcular: si és
    més gruixut i s'agrega, totes les mesures del resultat necessiten una regla que no sigui
    `no_agregable`; si cal reescriure, n'hi ha prou que la taula tingui aquest nivell.
    Retorna `[]` si només hi ha un nivell.
    """
    ambit = ambit_taules([*taules, *equivalents])
    origen = nivell_columnes(columnes, ambit)
    demanat = total(ambit) if demanat == "total" or demanat in TOTALS else demanat
    mesures = [c for c in columnes if _es_mesura(c)]

    possibles: set[str] = {origen}
    notes: dict[str, str] = {}
    for taula in taules:
        dim = taula.nivells.territori
        if dim is None:
            continue
        notes = {**dim.notes, **notes}
        for nivell in dim.disponibles:
            com = com_calcular(origen, nivell, ambit)
            if com == "agregacio" and not (dim.unio and _agregable(mesures, taula.mesures)):
                continue
            possibles.add(nivell)
    for taula in equivalents:
        dim = taula.nivells.territori
        if dim is not None:
            possibles.update(dim.disponibles)
            notes = {**dim.notes, **notes}

    nivells = [n for n in ordre(ambit) if n in possibles]
    if len(nivells) < 2:
        return []

    marcat = demanat if demanat in nivells else origen
    ordenats = [marcat] + [n for n in nivells if n != marcat]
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
                    nota=notes.get(n, notes_territori(ambit).get(n)),
                )
                for n in ordenats
            ],
        )
    ]


def text_pregunta(dimensions: Sequence[DimensioNivells]) -> str:
    """«He trobat dades per comarques. També n'hi ha per municipis i per províncies. …»"""

    def per(o: OpcioNivell) -> str:
        if o.id == "catalunya":
            return "el total de Catalunya"
        if o.id == "espanya":
            return "el total d'Espanya"
        return f"per {o.etiqueta.lower()}"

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
    """Si es pregunta a l'usuari quins nivells vol (`docs/16` §3.1). S'han de complir totes.

    1. El resultat té ≥ 3 files (≥ 3 territoris).
    2. Hi ha almenys un nivell disponible a més del marcat.
    3. La petició no porta `nivells` ni `preguntar_nivells: false`.
    4. No ha arribat per veu (per veu no es bloqueja).
    5. No és un follow-up que només canvia un filtre («I a Lleida?»).
    """
    if files < 3 or nivells_peticio or not preguntar_nivells or per_veu or canvi_de_filtre:
        return False
    return any(not o.demanat for d in dimensions for o in d.nivells)


# -------------------------------------------------------------------- agregació

_RE_FINAL = re.compile(r"(?:\s+LIMIT\s+\d+(?:\s+OFFSET\s+\d+)?)?\s*;?\s*$", re.IGNORECASE)


def _sense_limit(sql: str) -> str:
    """Treu el `;` i el `LIMIT` del final: en agregar se sumen totes les files."""
    return _RE_FINAL.sub("", sql.strip())


def sql_agregada(
    sql_base: str,
    origen: str,
    desti: str,
    columnes: Sequence[Camp],
    mesures: dict[str, MesuraCataleg],
    taula: str,
    unio: str = "dim_territori",
    ambit: Ambit = "catalunya",
) -> str:
    """SQL que apuja el resultat de `sql_base` (al nivell `origen`) al nivell `desti`.

    ```sql
    WITH base AS (<sql_base sense LIMIT>)
    SELECT d.codi_comarca, d.comarca, b.periode, SUM(b.poblacio) AS poblacio
    FROM base b JOIN dim_territori d ON d.codi_municipi = b.codi_municipi
    GROUP BY ALL ORDER BY poblacio DESC
    ```

    `columnes`: les del resultat de la SQL base. `mesures`: les regles del catàleg de
    `taula`, la taula principal de la SQL base. Les columnes territorials se substitueixen per
    les del nivell destí, les mesures s'agreguen segons la seva regla i la resta (periode, sexe…)
    es manté com a agrupació.

    Des de municipi s'uneix amb `unio` tal qual (un municipi per fila); des d'un nivell més
    gruixut (província → CCAA a Espanya), amb els seus parells diferents, per no repetir files.

    Llança `NoAgregable` si `com_calcular` no dona `agregacio`, si falta la columna de codi de
    l'origen o si una mesura no té regla o és `no_agregable`.
    """
    if com_calcular(origen, desti, ambit) != "agregacio":
        raise NoAgregable(f"De {origen} a {desti} no es pot agregar: cal reescriure la consulta.")
    camps = {c.camp for c in columnes}
    codi_origen = _CODI.get(origen)
    if desti not in TOTALS and (codi_origen is None or codi_origen not in camps):
        raise NoAgregable(f"Al resultat li falta la columna {codi_origen}.")

    select: list[str] = []
    joins: list[str] = []
    if desti not in TOTALS and codi_origen is not None:
        select += [f"d.{_CODI[desti]}", f"d.{_NOM[desti]}"]
        font = (
            unio
            if origen == "municipi"
            else f"(SELECT DISTINCT {codi_origen}, {_CODI[desti]}, {_NOM[desti]} FROM {unio})"
        )
        joins.append(f"JOIN {font} d ON d.{codi_origen} = b.{codi_origen}")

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
    """L'expressió agregada d'una mesura. Afegeix a `joins` les taules de pes que calguin."""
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

    # quocient: SUM(numerador) / SUM(denominador), totes dues sobre els mateixos municipis.
    if not (regla.numerador and regla.denominador):
        raise NoAgregable(f"«{camp}» és un quocient sense numerador o denominador.")
    num = _unir(taula, regla.numerador, camps, origen, joins)
    den = _unir(regla.taula_pes or taula, regla.denominador, camps, origen, joins)
    return f"SUM({num}) / SUM(CASE WHEN {num} IS NOT NULL THEN {den} END) AS {camp}"


def _unir(taula: str, expressio: str, camps: set[str], origen: str, joins: list[str]) -> str:
    """Uneix `taula` per municipi i període i retorna la columna amb `expressio`."""
    if origen != "municipi" or "periode" not in camps:
        raise NoAgregable("Per ponderar cal el resultat per municipi i periode.")
    alies = f"j{len(joins)}"
    joins.append(
        f"LEFT JOIN (SELECT codi_municipi, periode, {expressio} AS valor FROM {taula}) {alies} "
        f"ON {alies}.codi_municipi = b.codi_municipi AND {alies}.periode = b.periode"
    )
    return f"{alies}.valor"
