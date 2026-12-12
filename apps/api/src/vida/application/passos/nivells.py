"""Fase 3b · Nivells i granularitat (G12, cedida a Aimé · D62, `docs/16` §3).

Entre la SQL base (Fase 3) i la síntesi (Fase 4):

- `nivells_oferibles(...)`: quins nivells territorials es poden oferir per al resultat base.
  Usa `domain/nivells.py` i descarta els que `sql_agregada` no pot calcular.
- `calcular_nivells(...)`: un `Resultat` per nivell triat. Els més gruixuts s'agreguen en SQL
  (sense LLM); els més fins, i de comarca a província, amb **una sola** reescriptura `A(nr)` al
  nivell més fi i s'agreguen a partir d'aquí. Tot passa per la guarda; un nivell que falla es
  descarta.
- `propostes_per_nivell(...)` i `fets_per_sintesi(...)`: adapten a la resta de nivells les
  propostes de gràfic del principal i preparen els `fets` de l'única síntesi.
"""

import asyncio
import logging
import re
from collections.abc import Sequence

from vida.application.ports import (
    AgentLLMPort,
    CatalegPort,
    ConsultaDadesPort,
    GuardaSQLPort,
)
from vida.domain.errors import ErrorVida, NoAgregable, NoTrobat
from vida.domain.fets import calcular_fets, fets_resum
from vida.domain.granularitat import nivell_demanat
from vida.domain.models import (
    CodificacioProposta,
    DimensioNivells,
    Fet,
    OpcioNivell,
    PropostaVisualitzacio,
    Resultat,
    TaulaCataleg,
)
from vida.domain.nivells import (
    ETIQUETES,
    NIVELLS_TERRITORI,
    TOTALS,
    Ambit,
    ambit_taules,
    columnes_territori,
    com_calcular,
    nivell_columnes,
    nivells_disponibles,
    notes_territori,
    ordre,
    sql_agregada,
)

log = logging.getLogger(__name__)

TEMPS_REESCRIPTURA_S = 20.0
TEMPS_AGREGACIONS_S = 10.0
MIN_FILES = 3  # llevat del total (`catalunya`, `espanya`), que és una fila (o una per període)

# Un filtre per territori a la SQL base («municipi = 'Lleida'», «codi_comarca IN (…)»).
_RE_FILTRE_TERRITORI = re.compile(
    r"\b(?:codi_)?(?:municipi|comarca|provincia|ccaa)\s*(?:=|<>|!=|\bIN\b|\bLIKE\b|\bILIKE\b)",
    re.IGNORECASE,
)


def filtra_territori(sql: str) -> bool:
    """La SQL filtra per territori: agregar-la al total donaria només la part filtrada."""
    _, _, despres_where = sql.partition(" WHERE ")
    if not despres_where:
        m = re.search(r"\bWHERE\b", sql, re.IGNORECASE)
        despres_where = sql[m.end() :] if m else ""
    return bool(_RE_FILTRE_TERRITORI.search(despres_where))


# ------------------------------------------------------------------- catàleg


def taules_sql(sql: str, cataleg: CatalegPort) -> list[TaulaCataleg]:
    """Les taules del catàleg que apareixen a la SQL, per ordre d'aparició."""
    trobades: list[tuple[int, TaulaCataleg]] = []
    for nom in cataleg.taules():
        m = re.search(rf"\b{re.escape(nom)}\b", sql, re.IGNORECASE)
        if m:
            trobades.append((m.start(), cataleg.descriu(nom)))
    return [t for _, t in sorted(trobades, key=lambda x: x[0])]


def _taula_principal(taules: Sequence[TaulaCataleg], resultat: Resultat) -> TaulaCataleg | None:
    """La taula amb regles per a les mesures del resultat (o la primera amb nivells)."""
    camps = {c.camp for c in resultat.columnes}
    amb_nivells = [t for t in taules if t.nivells.territori is not None]
    for t in amb_nivells:
        if camps & set(t.mesures):
            return t
    return amb_nivells[0] if amb_nivells else None


def _equivalents(taules: Sequence[TaulaCataleg], cataleg: CatalegPort) -> list[TaulaCataleg]:
    noms = {e for t in taules for e in t.nivells.equivalents}
    sortida: list[TaulaCataleg] = []
    for nom in sorted(noms):
        try:
            sortida.append(cataleg.descriu(nom))
        except NoTrobat:
            log.warning("equivalent desconegut al catàleg: %s", nom)
    return sortida


# `granularitat.nivell_demanat` dona `total` tant per a Catalunya com per a Espanya.
_RE_TOTAL_ESPANYA = re.compile(
    r"\b(?:tota\s+espanya|espanya\s+sencera|total\s+d'espanya|conjunt\s+d'espanya)\b",
    re.IGNORECASE,
)


def demanat(pregunta: str) -> str | None:
    """El nivell que anomena la pregunta, amb el vocabulari de `docs/16` (`total` → el total).

    `total` es retorna com a `catalunya`; `nivells_disponibles` el canvia per `espanya` si les
    taules són d'Espanya.
    """
    if _RE_TOTAL_ESPANYA.search(pregunta):
        return "espanya"
    n = nivell_demanat(pregunta)
    return "catalunya" if n == "total" else n


def _ambit(taules: Sequence[TaulaCataleg], cataleg: CatalegPort) -> Ambit:
    return ambit_taules([*taules, *_equivalents(taules, cataleg)])


def _unio(taula: TaulaCataleg | None) -> str:
    dim = taula.nivells.territori if taula is not None else None
    return dim.unio if dim is not None and dim.unio else "dim_territori"


# ------------------------------------------------------------------ oferir


async def nivells_oferibles(
    pregunta: str,
    resultat: Resultat,
    *,
    cataleg: CatalegPort,
    guarda: GuardaSQLPort,
    consulta: ConsultaDadesPort,
    consulta_id: str,
) -> list[DimensioNivells]:
    """Nivells que es poden oferir per al resultat base. `[]` si només n'hi ha un.

    L'àmbit (Catalunya o Espanya) surt del catàleg de les taules de la SQL base.

    - Amb menys de 3 files (un o dos territoris) no s'ofereix res.
    - Els nivells que s'agreguen s'executen ja (SQL de mil·lisegons, en paral·lel) i només
      s'ofereixen si donen ≥ 3 files (o `catalunya`). Així no s'ofereix «Comarques» per als
      municipis d'una sola comarca.
    - Si la SQL filtra per territori, `catalunya` no s'agrega i la nota diu quantes files
      surten de veritat en lloc del total de Catalunya.
    """
    if resultat.files_totals < MIN_FILES:
        return []
    taules = taules_sql(resultat.sql, cataleg)
    dims = nivells_disponibles(
        taules, resultat.columnes, demanat(pregunta), _equivalents(taules, cataleg)
    )
    if not dims:
        return []
    principal = _taula_principal(taules, resultat)
    ambit = _ambit(taules, cataleg)
    origen = nivell_columnes(resultat.columnes, ambit)
    filtrat = filtra_territori(resultat.sql)
    if filtrat and origen in TOTALS:
        # Un sol territori filtrat i sense columna territorial («Evolució del Pallars
        # Sobirà», «Població de Madrid des del 2000»): les files són anys, no territoris.
        return []

    # Les SQL d'agregació de cada opció, per executar-les totes alhora.
    sqls: dict[str, str] = {}
    for o in (o for d in dims for o in d.nivells):
        if com_calcular(origen, o.id, ambit) != "agregacio" or principal is None:
            continue
        if o.id in TOTALS and filtrat:
            continue
        try:
            sqls[o.id] = sql_agregada(
                resultat.sql,
                origen,
                o.id,
                resultat.columnes,
                principal.mesures,
                principal.nom,
                _unio(principal),
                ambit,
            )
        except NoAgregable:
            continue
    files: dict[str, int] = {origen: resultat.files_totals}
    if sqls:
        try:
            resultats = await asyncio.wait_for(
                asyncio.gather(
                    *(_executar(s, guarda, consulta, consulta_id) for s in sqls.values())
                ),
                timeout=TEMPS_AGREGACIONS_S,
            )
        except TimeoutError:
            resultats = [None] * len(sqls)
        for n, r in zip(sqls, resultats, strict=True):
            if r is not None:
                files[n] = r.files_totals

    sortida: list[DimensioNivells] = []
    for dim in dims:
        opcions: list[OpcioNivell] = []
        for o in dim.nivells:
            com = com_calcular(origen, o.id, ambit)
            if com == "agregacio":
                n_files = files.get(o.id, 0)
                if n_files == 0 or (o.id not in TOTALS and n_files < MIN_FILES):
                    continue
            if filtrat and o.nota == notes_territori(ambit).get(o.id):
                n_files = files.get(o.id, 0) if com != "reescriptura" else 0
                nota = f"{n_files} {ETIQUETES[o.id].lower()}" if n_files >= MIN_FILES else None
                o = o.model_copy(update={"nota": nota})
            opcions.append(o)
        if len(opcions) >= 2:
            sortida.append(dim.model_copy(update={"nivells": opcions}))
    return sortida


def ordenar(elegits: Sequence[str], pregunta: str) -> list[str]:
    """El nivell principal primer (el demanat, o el primer de la llista) i la resta en ordre."""
    unics = list(dict.fromkeys(n for n in elegits if n in NIVELLS_TERRITORI))
    dem = demanat(pregunta)
    if dem in unics:
        unics.remove(dem)
        unics.insert(0, dem)
    return unics


# ------------------------------------------------------------------ calcular


async def calcular_nivells(
    pregunta: str,
    resultat_base: Resultat,
    elegits: Sequence[str],
    *,
    llm: AgentLLMPort,
    cataleg: CatalegPort,
    guarda: GuardaSQLPort,
    consulta: ConsultaDadesPort,
    consulta_id: str,
) -> list[tuple[str, Resultat]]:
    """Un `Resultat` per nivell triat, en l'ordre d'`ordenar()`. Els que fallen no surten."""
    nivells = ordenar(elegits, pregunta)
    taules = taules_sql(resultat_base.sql, cataleg)
    ambit = _ambit(taules, cataleg)
    origen = nivell_columnes(resultat_base.columnes, ambit)
    principal = _taula_principal(taules, resultat_base)

    # 1. Una sola reescriptura, al nivell més fi que calgui.
    fi: tuple[str, Resultat] | None = None
    cal_reescriure = [n for n in nivells if com_calcular(origen, n, ambit) == "reescriptura"]
    if cal_reescriure:
        desti = min(cal_reescriure, key=ordre(ambit).index)
        if ambit == "catalunya" and desti == "provincia":
            desti = "municipi"  # comarques partides entre províncies: millor des de municipi
        r = await _reescriure(
            pregunta, resultat_base.sql, desti, llm, cataleg, guarda, consulta, consulta_id, ambit
        )
        if r is not None:
            fi = (desti, r)

    # 2. Quina SQL cal per a cada nivell: s'agrega des del base o des del reescrit.
    llestos: dict[str, Resultat] = {origen: resultat_base}
    fonts: list[tuple[str, Resultat, TaulaCataleg | None]] = [(origen, resultat_base, principal)]
    if fi is not None:
        llestos[fi[0]] = fi[1]
        fonts.append((fi[0], fi[1], _taula_principal(taules_sql(fi[1].sql, cataleg), fi[1])))
    sqls: dict[str, str] = {}
    for n in nivells:
        if n in llestos:
            continue
        for nivell_font, r_font, taula in fonts:
            if taula is None or com_calcular(nivell_font, n, ambit) != "agregacio":
                continue
            if n in TOTALS and filtra_territori(r_font.sql):
                log.info("[%s] nivell %s descartat: la SQL filtra per territori", consulta_id, n)
                continue
            try:
                sqls[n] = sql_agregada(
                    r_font.sql,
                    nivell_font,
                    n,
                    r_font.columnes,
                    taula.mesures,
                    taula.nom,
                    _unio(taula),
                    ambit,
                )
                break
            except NoAgregable as e:
                log.info("[%s] nivell %s descartat: %s", consulta_id, n, e.missatge)

    # 3. Executar les agregacions en paral·lel.
    if sqls:
        try:
            resultats = await asyncio.wait_for(
                asyncio.gather(
                    *(_executar(s, guarda, consulta, consulta_id) for s in sqls.values())
                ),
                timeout=TEMPS_AGREGACIONS_S,
            )
        except TimeoutError:
            log.warning("[%s] agregacions de nivell fora de temps", consulta_id)
            resultats = [None] * len(sqls)
        for n, r in zip(sqls, resultats, strict=True):
            if r is not None:
                llestos[n] = r

    sortida: list[tuple[str, Resultat]] = []
    for n in nivells:
        r = llestos.get(n)
        if r is None or r.files_totals == 0:
            continue
        if n not in TOTALS and r.files_totals < MIN_FILES:
            log.info("[%s] nivell %s descartat: %s files", consulta_id, n, r.files_totals)
            continue
        sortida.append((n, r))
    return sortida


async def _executar(
    sql: str, guarda: GuardaSQLPort, consulta: ConsultaDadesPort, consulta_id: str
) -> Resultat | None:
    try:
        return await consulta.executar(guarda.validar(sql, consulta_id))
    except ErrorVida as e:
        log.warning("[%s] SQL de nivell descartada: %s", consulta_id, e.missatge)
        return None


async def _reescriure(
    pregunta: str,
    sql_base: str,
    desti: str,
    llm: AgentLLMPort,
    cataleg: CatalegPort,
    guarda: GuardaSQLPort,
    consulta: ConsultaDadesPort,
    consulta_id: str,
    ambit: Ambit = "catalunya",
) -> Resultat | None:
    """Una crida `A(nr)` («la mateixa consulta, per municipis»). `None` si no surt bé."""
    columnes = columnes_territori(desti)
    inclou = f" Inclou les columnes {columnes[0]} i {columnes[1]}." if columnes else ""
    instruccio = (
        f"{pregunta}\n\n"
        f"Reescriu aquesta consulta SQL perquè doni el mateix resultat a nivell de "
        f"{ETIQUETES[desti].lower()}, amb els mateixos filtres, mesures i anys i sense LIMIT."
        f"{inclou} Substitueix les columnes territorials del SELECT/GROUP BY per "
        f"{', '.join(columnes) if columnes else desti} (si la taula ja té 1 fila per municipi "
        f"i any, selecciona directament `{', '.join(columnes) if columnes else desti}` sense "
        f"agrupar per comarca). Si la taula no té aquest nivell, usa la taula equivalent."
        f"\n\nSQL original:\n{sql_base}"
    )
    try:
        directa = await asyncio.wait_for(
            llm.generar_sql_directa(instruccio, cataleg.esquema_complet(), []),
            timeout=TEMPS_REESCRIPTURA_S,
        )
    except Exception as e:
        # Si el model retorna SQL solta o falla la reescriptura, es descarta només aquest nivell.
        log.warning("[%s] reescriptura a %s fallida: %s", consulta_id, desti, str(e)[:200])
        return None
    if directa.estat != "sql" or not directa.sql:
        log.info("[%s] reescriptura a %s sense SQL: %s", consulta_id, desti, directa.motiu)
        return None
    log.info("[%s] reescriptura a %s: %s", consulta_id, desti, " ".join(directa.sql.split()))
    r = await _executar(directa.sql, guarda, consulta, consulta_id)
    if r is None or nivell_columnes(r.columnes, ambit) != desti:
        log.info("[%s] la reescriptura no dona el nivell %s", consulta_id, desti)
        return None
    return r


# ------------------------------------------------------------------ muntar


_RE_NIVELL_TEXT = re.compile(
    r"\b(municipis?|comarques|comarca|prov[íi]ncies|prov[íi]ncia|"
    r"comunitats\s+aut[òo]nomes|comunitat\s+aut[òo]noma|comunitats)\b",
    re.IGNORECASE,
)


def propostes_per_nivell(
    propostes: Sequence[PropostaVisualitzacio], origen: str, desti: str
) -> list[PropostaVisualitzacio]:
    """Les propostes del nivell principal, amb les columnes i el títol del nivell `desti`.

    En el total (`catalunya`, `espanya`) no hi ha columna territorial: es deixa al rescat
    determinista.
    """
    de = columnes_territori(origen)
    a = columnes_territori(desti)
    if de is None or a is None:
        return []
    canvis = dict(zip(de, a, strict=True))

    def camp(c: str | None) -> str | None:
        return canvis.get(c, c) if c is not None else None

    etiqueta = ETIQUETES[desti].lower()
    sortida: list[PropostaVisualitzacio] = []
    for p in propostes:
        cod = p.codificacio
        sortida.append(
            p.model_copy(
                update={
                    "titol": _RE_NIVELL_TEXT.sub(etiqueta, p.titol),
                    "codificacio": CodificacioProposta(
                        x=camp(cod.x),
                        y=[canvis.get(y, y) for y in cod.y],
                        serie=camp(cod.serie),
                        mida=camp(cod.mida),
                        jerarquia=[canvis.get(j, j) for j in cod.jerarquia],
                    ),
                }
            )
        )
    return sortida


def titol_nivell(pregunta: str, desti: str) -> str:
    """Títol per defecte d'un nivell secundari («Població per províncies el 2024»)."""
    if desti in TOTALS:
        nom = ETIQUETES[desti]
        text = re.sub(
            r"\bper\s+" + _RE_NIVELL_TEXT.pattern + r"(?:\s+(?:d'Espanya|de\s+Catalunya))?",
            f"a {nom}",
            pregunta,
            count=1,
            flags=re.IGNORECASE,
        )
        return text if text != pregunta else f"{pregunta} · {nom}"
    etiqueta = ETIQUETES[desti].lower()
    if _RE_NIVELL_TEXT.search(pregunta):
        return _RE_NIVELL_TEXT.sub(etiqueta, pregunta, count=1)
    return f"{pregunta} · {ETIQUETES[desti]}"


def fets_per_sintesi(vistes: Sequence[tuple[str, Resultat]]) -> list[Fet]:
    """`fets` complets del nivell principal i només màxim i mínim de la resta (amb el nivell)."""
    (_, principal), *altres = vistes
    fets = calcular_fets(principal)
    for nivell, r in altres:
        etiqueta = ETIQUETES[nivell]
        for f in fets_resum(calcular_fets(r)):
            fets.append(
                f.model_copy(
                    update={
                        "clau": f"{nivell}:{f.clau}",
                        "descripcio": f"{etiqueta} · {f.descripcio}",
                    }
                )
            )
    return fets
