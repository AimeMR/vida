"""Agente SQL escalonado y Barrera 2 de BD acotada (Gerard, G4 / P4-4).

Escalado unidireccional: `A(nr)` 1-shot → `P(r)` tools → `A(r)` tools, máximo 4 intentos.
Toda SQL pasa obligatoriamente por `GuardaSQLPort` antes de `ConsultaDadesPort`.
Barrera 2: `declarar_fora_cobertura` corta de inmediato; 0 filas admite como máximo 1 verificación.
"""

import json
import logging
import re
from dataclasses import dataclass

from vida.application.ports import (
    AgentLLMPort,
    CatalegPort,
    ConsultaDadesPort,
    GuardaSQLPort,
)
from vida.domain.errors import (
    ErrorConsulta,
    ErrorVida,
    ModelNoDisponible,
    NoTrobat,
    SenseDades,
    SqlBloquejada,
)
from vida.domain.granularitat import coherent, nivell_demanat, nivell_resultat
from vida.domain.models import (
    MissatgeAgent,
    NivellSQL,
    Resultat,
    ResultatAgent,
    TaulaCataleg,
)

log = logging.getLogger(__name__)

MAX_INTENTS = 4
MAX_TORNS_BUCLE = 8
MAX_VERIFICACIONS_ZERO = 1

_MISSATGE_ZERO_FILES = (
    "La consulta és vàlida però ha retornat 0 files. Comprova accents, majúscules (ILIKE), "
    "el `periode`, que no filtris per `codi_comarca`/`codi_municipi`, i recorda que els municipis "
    "amb article (`l'`, `el`, `la`, `les`) es guarden amb article posposat "
    "(`'Hospitalet de Llobregat, l'''`, `'Garriga, la'` → "
    "usa `municipi ILIKE 'Hospitalet de Llobregat%'`)."
)
_MOTIU_FORA_COBERTURA_DEFECTE = (
    "La dada o període sol·licitat no es troba dins la cobertura disponible de la base de dades."
)
_MOTIU_ZERO_FILES = (
    "No s'han trobat registres per a aquest criteri dins la cobertura disponible de la base de "
    "dades."
)
_MOTIU_SENSE_DADES_EXHAURIT = (
    "No s'ha pogut obtenir una consulta amb dades dins dels intents permesos."
)
_MOTIU_BLOQUEJADA_AGENT = (
    "No he pogut consultar aquesta petició amb les taules de dades obertes disponibles. "
    "Pots preguntar-me per població, piràmide d'edats, taxa d'atur o renda municipal de "
    "Catalunya, o per la població i la renda de províncies i comunitats autònomes d'Espanya."
)
_RE_AGREGACIO_RATIO_INVALIDA = re.compile(
    r"\b(?:sum|avg)\s*\([^)]*\b(?:rfdb_per_habitant|taxa_atur|taxa_atur_2023|taxa_atur_2024|"
    r"index_rfdb)\b",
    re.IGNORECASE,
)
_MISSATGE_RATIO_INVALIDA = (
    "Error metodològic: mai facis SUM() ni AVG() sobre una columna «per habitant», «taxa» o "
    "«índex» (`rfdb_per_habitant`, `taxa_atur`, `index_rfdb`). Per agregar la renda per habitant "
    "per comarques, pondera per població unint `renda_municipis r` i `poblacio_municipis p`: "
    "`ROUND(SUM(r.rfdb_milers_eur) * 1000 / SUM(p.poblacio)) AS rfdb_per_habitant` "
    "(`ON p.codi_municipi = r.codi_municipi AND p.periode = r.periode`). Corregeix-ho i crida "
    "`executa_sql`."
)


def _formatar_taula(taula: TaulaCataleg) -> str:
    linies = [f"Taula: {taula.nom}", f"Descripció: {taula.descripcio}"]
    if taula.cobertura is not None:
        linies.append(f"Cobertura: {taula.cobertura.ambit} · període: {taula.cobertura.periode}.")
        if taula.cobertura.restriccions:
            linies.append(f"Límits: {taula.cobertura.restriccions}")
    linies.append("Columnes:")
    for c in taula.columnes:
        detall = ", ".join(x for x in (c.tipus, c.unitat, c.nivell) if x)
        linies.append(f"- {c.camp} ({detall}): {c.etiqueta}")
    if taula.pistes:
        linies.append("Com consultar-la:")
        linies.extend(f"- {' '.join(p.split())}" for p in taula.pistes)
    if taula.exemples:
        linies.append("Exemples SQL:")
        linies.extend(f"- {ex}" for ex in taula.exemples[:2])
    return "\n".join(linies)


def _formatar_mostra_eina(resultat: Resultat) -> str:
    return json.dumps(
        {
            "files_totals": resultat.files_totals,
            "columnes": [c.camp for c in resultat.columnes],
            "mostra": resultat.files[:20],
        },
        ensure_ascii=False,
    )


_TAULES_MULTIANY = (
    "poblacio_municipis",
    "atur_municipis",
    "renda_municipis",
    "poblacio_municipis_espanya",
    "renda_provincies_espanya",
    "renda_ccaa_espanya",
)


_TAULES_DADES = (
    "poblacio_municipis",
    "atur_municipis",
    "renda_municipis",
    "piramide_edats",
    "v_poblacio_any",
    "v_atur_comarques",
    "v_piramide_edats",
    "poblacio_municipis_espanya",
    "renda_provincies_espanya",
    "renda_ccaa_espanya",
)

_RE_FILTRE_CODI_INVENTAT = re.compile(
    r"\b(?:WHERE|HAVING)\b[\s\S]*?\b(?:codi_comarca|codi_municipi)\s*"
    r"(?:=|<>|!=|\bIN\b|\bNOT\s+IN\b|\bILIKE\b|\bLIKE\b)\s*(?:'[^']*'|\d+|\()",
    re.IGNORECASE,
)
_RE_CODI_A_PREGUNTA = re.compile(r"\b(?:0\d{1,5}|\d{5,6})\b")
_RE_PREGUNTA_TERRITORI_DIRECTA = re.compile(
    r"\b(?:a\s+quina\s+(?:comarca|prov[ií]ncia)|pertany|quants?\s+municipis|"
    r"quantes\s+comarques|coordenades|latitud|longitud)\b",
    re.IGNORECASE,
)
_RE_PREGUNTA_CONTEO = re.compile(
    r"\b(?:quants?|quantes|nombre\s+de|n[uú]mero\s+de|total\s+de)\b",
    re.IGNORECASE,
)
# Arrels amb `\w*` al final: amb un `\b` just després de l'arrel, «Espanya» o «autònomes» no
# coincidien i es podaven les taules d'Espanya. Províncies i autonomies també obren l'esquema
# (el nivell província només existeix a les taules d'Espanya).
_RE_ESPANYA = re.compile(
    r"\b(?:espany\w*|espa[ñn]\w*|estat|comunitats?\s+aut[òo]nom\w*|"
    r"comunidad(?:es)?\s+aut[óo]nom\w*|autonomi\w*|prov[íi]nci\w*|ccaa|madrid|andalusia|val[èe]ncia|"
    r"sevilla|bilbao|gal[ií]cia|euskadi|pa[ií]s\s+basc|arag[óo]|m[úu]rcia|can[àa]ries|"
    r"balears|navarra|ast[úu]ries|cant[àa]bria|extremadura|castella|rioja|ceuta|melilla)\b",
    re.IGNORECASE,
)
_MISSATGE_CODI_INVENTAT = (
    "Error crític: MAI filtris per `codi_comarca` ni `codi_municipi` amb codis inventats "
    "(els codis són interns i et pots equivocar de comarca/municipi!). Filtra SEMPRE pel nom de "
    "text amb `comarca ILIKE '...'` (o `comarca NOT ILIKE '...'`) o `municipi = '...'`. "
    "Mantén `codi_comarca`/`codi_municipi` NOMÉS al `SELECT` i `GROUP BY`."
)


# Preguntas que se responden solo con `dim_territori` («A quina comarca pertany Cardona?»,
# «Quins municipis té el Bages?»): ahí la consulta a `dim_territori` es la respuesta (F5 de G13).
_RE_PREGUNTA_TERRITORI = re.compile(
    r"\bpertany\b|\bpertanyen\b|"
    r"\b(?:a|de|en)\s+quin(?:a|es|s)?\s+(?:comarca|prov[ií]ncia|comunitat)\b|"
    r"\bquins\s+municipis\s+(?:t[eé]|hi\s+ha|formen|s[oó]n|inclou)\b|"
    r"\bquines\s+comarques\s+(?:t[eé]|hi\s+ha|formen|s[oó]n|inclou)\b",
    re.IGNORECASE,
)

_RE_RANG_ANYS_PREGUNTA = re.compile(r"\b(20\d{2})\s*(?:[-–—]|al|a|i)\s*(20\d{2})\b", re.IGNORECASE)
_RE_EXCLUSIO_PREGUNTA = re.compile(
    r"\b(?:sense\s+comptar|sense\s+incloure|excepte|excloent)\b", re.IGNORECASE
)
_RE_EXCLUSIO_SQL = re.compile(r"<>|!=|\bNOT\s+(?:ILIKE|LIKE|IN)\b|\bNOT\s*\(", re.IGNORECASE)
_RE_BAIXADA_PREGUNTA = re.compile(
    r"\b(?:baixat|baixada|redu[ïi]|disminu[ïi]|caigut)\b", re.IGNORECASE
)
_RE_VARIACIO_DESC = re.compile(r"\bORDER\s+BY\s+[\w.]*variacio_punts\s+DESC\b", re.IGNORECASE)


def _falta_exclusio(pregunta: str, sql: str) -> str | None:
    """R6: detecta exclusiones («sense comptar», «excepte») omitidas en la SQL."""
    if not _RE_EXCLUSIO_PREGUNTA.search(pregunta):
        return None
    if _RE_EXCLUSIO_SQL.search(sql):
        return None
    return (
        "La pregunta demana excloure una entitat («sense comptar» / «excepte»), però la SQL "
        "no té cap filtre negatiu (`NOT ILIKE`, `<>`, `NOT IN`). Afegeix "
        "`AND comarca NOT ILIKE '...'` (o `municipi NOT ILIKE '...'`) i torna a cridar "
        "`executa_sql`."
    )


def _ordre_variacio_invertit(pregunta: str, sql: str) -> str | None:
    """R6: detecta `ORDER BY variacio_punts DESC` cuando se pregunta dónde ha bajado más."""
    if not _RE_BAIXADA_PREGUNTA.search(pregunta):
        return None
    if not _RE_VARIACIO_DESC.search(sql):
        return None
    return (
        "La pregunta demana on ha BAIXAT més (variació negativa), però la SQL ordena "
        "`ORDER BY variacio_punts DESC` (mostra les pujades). Canvia-ho a "
        "`ORDER BY variacio_punts ASC` i torna a cridar `executa_sql`."
    )


def _falta_rang_anys(pregunta: str, sql: str) -> str | None:
    """Detecta si la pregunta pide un rango explícito (p. ej. 2015–2023) y la SQL no lo filtra."""
    m = _RE_RANG_ANYS_PREGUNTA.search(pregunta)
    if not m:
        return None
    any1, any2 = m.group(1), m.group(2)
    if any1 in sql and any2 in sql:
        return None
    return (
        f"La pregunta demana el rang {any1}–{any2}, però la SQL no filtra aquests anys. "
        f"Afegeix `WHERE periode BETWEEN {any1} AND {any2}`."
    )


def _te_filtre_codi_inventat(pregunta: str, sql: str) -> bool:
    """F2: bloquea WHERE/HAVING sobre `codi_comarca`/`codi_municipi` si el usuario no dio código."""
    if _RE_CODI_A_PREGUNTA.search(pregunta):
        return False
    return bool(_RE_FILTRE_CODI_INVENTAT.search(sql))


def _es_resultat_tot_nul(resultat: Resultat) -> bool:
    """R3: `SELECT SUM(...)` sobre 0 filas coincidentes devuelve 1 fila con NULL."""
    return (
        resultat.files_totals == 1
        and bool(resultat.files)
        and all(v is None for v in resultat.files[0].values())
    )


def _falta_filtre_entitat(pregunta: str, sql: str, resultat: Resultat) -> str | None:
    """R2: si la pregunta no pide desglose territorial (p. ej. «poblacio de lleida») pero
    la SQL devuelve > 100 filas sin filtrar por municipi/comarca, exige filtrar."""
    if resultat.files_totals <= 100 or nivell_demanat(pregunta) is not None:
        return None
    q_min = pregunta.lower()
    if any(w in q_min for w in ("tots", "totes", "llista", "distribuci", "histogram")):
        return None
    sql_min = sql.lower()
    if any(k in sql_min for k in ("municipi =", "municipi ilike", "comarca =", "comarca ilike")):
        return None
    return (
        f"La pregunta demana una dada concreta però la SQL retorna {resultat.files_totals} files "
        "sense filtrar pel municipi o comarca. Afegeix `WHERE municipi = '...'` "
        "(o `comarca ILIKE '...'`) i torna a cridar `executa_sql`."
    )


def _es_count_zero_fals(pregunta: str, sql: str, resultat: Resultat) -> bool:
    """F10: `SELECT COUNT(*)` que devuelve 0 cuando el usuario no preguntó «quants?»."""
    if "count(" not in sql.lower() or _RE_PREGUNTA_CONTEO.search(pregunta):
        return False
    if resultat.files_totals != 1 or len(resultat.columnes) != 1 or not resultat.files:
        return False
    val = resultat.files[0].get(resultat.columnes[0].camp)
    return isinstance(val, int | float) and not isinstance(val, bool) and val == 0


def _podar_esquema_ambit(esquema: str, pregunta: str, historial: list[MissatgeAgent]) -> str:
    """L3: si hay tablas `*_espanya` en el esquema pero la consulta es de Catalunya, las poda."""
    if "_espanya" not in esquema:
        return esquema
    context = pregunta + " " + " ".join(m.contingut for m in historial[-2:])
    if _RE_ESPANYA.search(context):
        return esquema
    blocs = esquema.split("\n\n")
    filtrats = [b for b in blocs if not b.startswith("### ") or "_espanya" not in b.splitlines()[0]]
    return "\n\n".join(filtrats)


def _es_error_xarxa(exc: Exception) -> bool:
    nom = type(exc).__name__.lower()
    msg = str(exc).lower()
    return isinstance(exc, ModelNoDisponible | TimeoutError | ConnectionError) or any(
        k in nom or k in msg for k in ("connection", "timeout", "connect", "502", "503", "504")
    )


def _es_consulta_auxiliar(sql: str, resultat: Resultat, pregunta: str = "") -> str | None:
    """Detecta consultas exploratorias (`dim_territori`, `SELECT DISTINCT`, `MAX(periode)`)."""
    sql_min = sql.lower()
    if (
        "dim_territori" in sql_min
        and not _RE_PREGUNTA_TERRITORI.search(pregunta)
        and "count(" not in sql_min
        and not any(t in sql_min for t in _TAULES_DADES)
    ):
        # F5: permitir consultas directas de pertenencia («A quina comarca pertany Cardona?»).
        if resultat.files_totals == 1 or _RE_PREGUNTA_TERRITORI_DIRECTA.search(pregunta):
            return None
        return (
            f"Resultat auxiliar sobre dim_territori:\n{_formatar_mostra_eina(resultat)}\n"
            "Ara executa la consulta definitiva sobre la taula de dades amb `executa_sql`."
        )
    if (
        "select distinct" in sql_min
        and len(resultat.columnes) == 1
        and resultat.columnes[0].tipus == "text"
        and not _RE_PREGUNTA_TERRITORI_DIRECTA.search(pregunta)
    ):
        return (
            f"Consulta exploratòria (`SELECT DISTINCT`):\n{_formatar_mostra_eina(resultat)}\n"
            "Ara executa la consulta definitiva amb les dades numèriques via `executa_sql`."
        )
    if (
        resultat.files_totals == 1
        and len(resultat.columnes) == 1
        and "periode" in resultat.columnes[0].camp.lower()
    ):
        return (
            f"Darrer període trobat:\n{_formatar_mostra_eina(resultat)}\n"
            "Ara executa la consulta definitiva que respon la pregunta amb `executa_sql`."
        )
    return None


_RE_FILTRE_CODI = re.compile(
    r"\bcodi_(?:comarca|municipi|provincia|ccaa)\s*(?:=|<>|!=|\bin\b\s*\(|\blike\b|\bilike\b)\s*'",
    re.IGNORECASE,
)
_MISSATGE_FILTRE_CODI = (
    "No filtris per un codi escrit de memòria (`codi_comarca = '…'`): els codis poden ser "
    "d'un altre territori. Filtra pel nom (`comarca = 'Pallars Sobirà'`, "
    "`municipi = 'L''Hospitalet de Llobregat'`) i torna a cridar `executa_sql`."
)


def _filtra_per_codi_inventat(pregunta: str, sql: str) -> bool:
    """La SQL filtra por un código territorial literal y la pregunta no trae ningún código.

    F2 de G13: el modelo escribió `codi_comarca = '05'` (Alta Ribagorça) para el Pallars
    Sobirà y devolvió cifras de otra comarca con `estat = ok`.
    """
    return bool(_RE_FILTRE_CODI.search(sql)) and not re.search(r"\d{2,}", pregunta)


_RE_PREGUNTA_RECOMPTE = re.compile(
    r"\b(?:quants?|quantes|nombre\s+de|n[uú]mero\s+de|hi\s+ha\s+algun)\b", re.IGNORECASE
)


def _recompte_zero_no_demanat(pregunta: str, sql: str, resultat: Resultat) -> bool:
    """`SELECT COUNT(*)` que da 0 cuando la pregunta no pide contar (F10 de G13).

    «Població de Barcelona el 2018» con `COUNT(*) … WHERE periode = 2018` devuelve una fila
    con 0: es un resultado vacío disfrazado y se trata como 0 filas.
    """
    if resultat.files_totals != 1 or "count(" not in sql.lower():
        return False
    if _RE_PREGUNTA_RECOMPTE.search(pregunta):
        return False
    valors = list(resultat.files[0].values()) if resultat.files else []
    return bool(valors) and all(
        isinstance(v, int | float) and not isinstance(v, bool) and v == 0 for v in valors
    )


def _atur_evolucio_incompleta(pregunta: str, sql: str, resultat: Resultat) -> bool:
    """Si piden evolución anterior a 2023 sin mencionar atur y consultan `atur_municipis`."""
    q = pregunta.lower()
    if "atur" in q:
        return False
    if "atur_municipis" not in sql.lower() or resultat.files_totals > 2:
        return False
    return bool(re.search(r"\b20(?:0\d|1\d|2[0-2])\b", q))


def _te_agregacio_ratio_invalida(sql: str) -> bool:
    """Detecta `SUM(...)` o `AVG(...)` sobre ratios/tasas (`rfdb_per_habitant`, `taxa_atur`…)."""
    return bool(_RE_AGREGACIO_RATIO_INVALIDA.search(sql))


def _te_select_asterisc(sql: str) -> bool:
    """Detecta `SELECT *` que suele indicar una consulta demasiado genérica sin agregación."""
    return bool(re.search(r"\bselect\s+\*", sql, re.IGNORECASE))


def _detall_error_sql(exc: ErrorVida) -> str:
    """Devuelve el mensaje técnico de DuckDB o GuardaSQL para que el LLM pueda corregir la SQL."""
    if isinstance(exc, ErrorConsulta):
        return exc.detall
    if isinstance(exc, SqlBloquejada):
        return exc.motiu
    return exc.missatge


def _falta_periode_multiany(sql: str, resultat: Resultat) -> bool:
    """Detecta un `A(nr)` sobre taula multi-any que no filtra ni selecciona `periode`."""
    sql_min = sql.lower()
    if any(t in sql_min for t in _TAULES_MULTIANY) and "periode" not in sql_min:
        return True
    camps = {c.camp for c in resultat.columnes}
    if "periode" in camps or "sexe" in camps or "grup_edat" in camps:
        return False
    clau = "municipi" if "municipi" in camps else ("comarca" if "comarca" in camps else None)
    if clau is None or len(resultat.files) < 2:
        return False
    noms = [str(f.get(clau)) for f in resultat.files if f.get(clau) is not None]
    return len(noms) != len(set(noms))


async def executar_agent_escalonat(
    pregunta: str,
    historial: list[MissatgeAgent],
    llm: AgentLLMPort,
    cataleg: CatalegPort,
    guarda: GuardaSQLPort,
    consulta: ConsultaDadesPort,
    consulta_id: str,
    nivell_inicial: NivellSQL = "estandard",
) -> ResultatAgent:
    """Ejecuta Fase 3 (D56): escalado `A(nr) → P(r) → A(r)`, máx. 4 intentos y Barrera 2."""
    esquema = _podar_esquema_ambit(cataleg.esquema_complet(), pregunta, historial)
    missatges: list[MissatgeAgent] = [*historial, MissatgeAgent(rol="user", contingut=pregunta)]

    intents = 0
    intents_sql_provats = 0
    intents_bloquejats = 0
    intents_zero_files = 0
    errors_xarxa = 0
    ultima_bloquejada: SqlBloquejada | None = None
    ultima_sql: str | None = None
    ultim_resultat_buit: Resultat | None = None
    ultim_model = "alia-40b" if nivell_inicial != "estandard" else "prelude-9b"
    nivell_dem = nivell_demanat(pregunta)
    reintent_granularitat_fet = False
    respatller_granularitat: tuple[Resultat, str, str] | None = None

    # ------------------------------------------------------------ Nivel 0: A(nr) 1-shot
    if nivell_inicial == "trivial":
        intents += 1
        try:
            directa = await llm.generar_sql_directa(pregunta, esquema, historial)
        except Exception as exc:
            if _es_error_xarxa(exc):
                errors_xarxa += 1
            log.warning("[%s] A(nr) 1-shot fallit, escalant a A(r): %s", consulta_id, exc)
            missatges.append(
                MissatgeAgent(
                    rol="user",
                    contingut=(
                        "L'intent directe ha fallat. Fes servir les eines (`executa_sql` o "
                        "`declarar_fora_cobertura`) per resoldre la pregunta."
                    ),
                )
            )
        else:
            if directa.estat == "fora_cobertura":
                motiu_fc = (directa.motiu or "").strip() or _MOTIU_FORA_COBERTURA_DEFECTE
                # Aceptar en 1.3 s los descartes claros (año fuera de rango, territorio no en BD);
                # solo verificar con A(r) si parece falso positivo por agregación comarcal/pirámide.
                motiu_min = motiu_fc.lower()
                sospitos = any(
                    k in motiu_min for k in ("comarc", "piràmid", "piramid", "mitjan", "agrega")
                )
                if not sospitos:
                    log.info(
                        "[%s] A(nr) fora_cobertura acceptat en 1 intent: %s", consulta_id, motiu_fc
                    )
                    return ResultatAgent(
                        estat="fora_cobertura",
                        resultat=None,
                        sql=None,
                        motiu=motiu_fc,
                        model="alia-40b",
                        intents=intents,
                    )
                log.info(
                    "[%s] A(nr) suggereix fora_cobertura sospitós, verificant amb A(r): %s",
                    consulta_id,
                    motiu_fc,
                )
                missatges.append(
                    MissatgeAgent(
                        rol="user",
                        contingut=(
                            "Comprova atentament l'esquema i la cobertura real (recorda que "
                            "agregar per comarques i `v_piramide_edats` SÍ són dins la cobertura). "
                            "Si la dada existeix, executa la SQL amb `executa_sql`; si realment "
                            "no existeix, crida `declarar_fora_cobertura`."
                        ),
                    )
                )
            else:
                sql_bruta = (directa.sql or "").strip()
                intents_sql_provats += 1
                try:
                    sql_validada = guarda.validar(sql_bruta, consulta_id)
                    resultat = await consulta.executar(sql_validada)
                except SqlBloquejada as exc:
                    intents_bloquejats += 1
                    ultima_bloquejada = exc
                    log.info(
                        "[%s] A(nr) SQL bloquejada, escalant a P(r): %s", consulta_id, exc.motiu
                    )
                    missatges.append(
                        MissatgeAgent(
                            rol="user",
                            contingut=(
                                f"La SQL directa `{sql_bruta}` ha estat bloquejada per seguretat: "
                                f"{exc.motiu}. Genera un SELECT vàlid sobre les taules del "
                                "catàleg."
                            ),
                        )
                    )
                except ErrorVida as exc:
                    detall = _detall_error_sql(exc)
                    log.info("[%s] A(nr) error DuckDB, escalant: %s", consulta_id, detall)
                    missatges.append(
                        MissatgeAgent(
                            rol="user",
                            contingut=(
                                f"La SQL directa `{sql_bruta}` ha donat error a DuckDB: "
                                f"{detall}. Corregeix-la amb l'eina `executa_sql`."
                            ),
                        )
                    )
                else:
                    ultima_sql = sql_validada.sql
                    if _te_filtre_codi_inventat(
                        pregunta, sql_validada.sql
                    ) or _filtra_per_codi_inventat(pregunta, sql_validada.sql):
                        log.info(
                            "[%s] A(nr) filtra per codi inventat, escalant a A(r)", consulta_id
                        )
                        missatges.append(
                            MissatgeAgent(
                                rol="user",
                                contingut=f"La SQL `{sql_validada.sql}`: {_MISSATGE_CODI_INVENTAT}",
                            )
                        )
                    elif _te_agregacio_ratio_invalida(sql_validada.sql):
                        log.info(
                            "[%s] A(nr) amb SUM/AVG sobre ràtio, escalant a A(r)",
                            consulta_id,
                        )
                        missatges.append(
                            MissatgeAgent(
                                rol="user",
                                contingut=(
                                    f"La SQL `{sql_validada.sql}`: {_MISSATGE_RATIO_INVALIDA}"
                                ),
                            )
                        )
                    elif _es_resultat_tot_nul(resultat):
                        intents_zero_files += 1
                        ultim_resultat_buit = resultat
                        log.info("[%s] A(nr) SUM=NULL (0 coincidències), escalant", consulta_id)
                        missatges.append(
                            MissatgeAgent(
                                rol="user",
                                contingut=(
                                    f"La SQL directa `{sql_validada.sql}` ha retornat NULL "
                                    f"(cap fila coincident). {_MISSATGE_ZERO_FILES}"
                                ),
                            )
                        )
                    elif _es_count_zero_fals(pregunta, sql_validada.sql, resultat):
                        ultim_resultat_buit = resultat
                        log.info("[%s] A(nr) COUNT(*)=0 fals, escalant a A(r)", consulta_id)
                        missatges.append(
                            MissatgeAgent(
                                rol="user",
                                contingut=(
                                    f"La SQL `{sql_validada.sql}` ha retornat COUNT=0. "
                                    "No facis COUNT(*) per comprovar existència; consulta dades "
                                    "o crida `declarar_fora_cobertura` si l'any no existeix."
                                ),
                            )
                        )
                    elif _es_consulta_auxiliar(sql_validada.sql, resultat, pregunta) is not None:
                        msg_aux0 = _es_consulta_auxiliar(sql_validada.sql, resultat, pregunta)
                        log.info("[%s] A(nr) consulta auxiliar, escalant a A(r)", consulta_id)
                        missatges.append(MissatgeAgent(rol="user", contingut=msg_aux0 or ""))
                    elif _falta_rang_anys(pregunta, sql_validada.sql) is not None:
                        msg_rang = _falta_rang_anys(pregunta, sql_validada.sql) or ""
                        log.info(
                            "[%s] A(nr) sense rang d'anys explícit, escalant a A(r)", consulta_id
                        )
                        missatges.append(MissatgeAgent(rol="user", contingut=msg_rang))
                    elif _falta_filtre_entitat(pregunta, sql_validada.sql, resultat) is not None:
                        msg_ent = _falta_filtre_entitat(pregunta, sql_validada.sql, resultat) or ""
                        log.info("[%s] A(nr) sense filtre d'entitat, escalant a A(r)", consulta_id)
                        missatges.append(MissatgeAgent(rol="user", contingut=msg_ent))
                    elif _falta_exclusio(pregunta, sql_validada.sql) is not None:
                        msg_exc = _falta_exclusio(pregunta, sql_validada.sql) or ""
                        log.info("[%s] A(nr) sense filtre d'exclusió, escalant a A(r)", consulta_id)
                        missatges.append(MissatgeAgent(rol="user", contingut=msg_exc))
                    elif _ordre_variacio_invertit(pregunta, sql_validada.sql) is not None:
                        msg_var = _ordre_variacio_invertit(pregunta, sql_validada.sql) or ""
                        log.info("[%s] A(nr) variacio_punts DESC invertit, escalant", consulta_id)
                        missatges.append(MissatgeAgent(rol="user", contingut=msg_var))
                    elif resultat.files_totals > 0 and not _falta_periode_multiany(
                        sql_validada.sql, resultat
                    ):
                        motiu_gran = coherent(
                            nivell_dem, nivell_resultat(resultat.columnes, resultat.files)
                        )
                        if motiu_gran is not None and not reintent_granularitat_fet:
                            reintent_granularitat_fet = True
                            respatller_granularitat = (resultat, sql_validada.sql, "alia-40b")
                            log.info(
                                "[%s] A(nr) nivell territorial incoherent, reintentant: %s",
                                consulta_id,
                                motiu_gran,
                            )
                            missatges.append(
                                MissatgeAgent(
                                    rol="user",
                                    contingut=(
                                        f"La SQL directa `{sql_validada.sql}` no quadra amb el "
                                        f"nivell territorial demanat: {motiu_gran} Corregeix-la "
                                        "i crida `executa_sql`."
                                    ),
                                )
                            )
                        else:
                            return ResultatAgent(
                                estat="ok",
                                resultat=resultat,
                                sql=sql_validada.sql,
                                motiu=None,
                                model="alia-40b",
                                intents=intents,
                            )
                    elif resultat.files_totals > 0:
                        log.info(
                            "[%s] A(nr) sobre taula multi-any sense `periode`, escalant",
                            consulta_id,
                        )
                        missatges.append(
                            MissatgeAgent(
                                rol="user",
                                contingut=(
                                    f"La SQL directa `{sql_validada.sql}` consulta una taula "
                                    "multi-any sense filtrar per `periode` (suma o repeteix anys "
                                    "diferents). Filtra pel darrer any disponible amb "
                                    "`WHERE periode = (SELECT MAX(periode) FROM taula)` i "
                                    "executa la consulta definitiva amb `executa_sql`."
                                ),
                            )
                        )
                    else:
                        intents_zero_files += 1
                        ultim_resultat_buit = resultat
                        log.info("[%s] A(nr) ha retornat 0 files, escalant", consulta_id)
                        missatges.append(
                            MissatgeAgent(
                                rol="user",
                                contingut=(
                                    f"La SQL directa `{sql_validada.sql}` ha retornat 0 files. "
                                    f"{_MISSATGE_ZERO_FILES}"
                                ),
                            )
                        )

    # -------------------------------------------------------- Niveles 1 y 2: escalado a A(r)
    # Si A(nr) falló en una pregunta trivial o vino directo de complexa, vamos directo a A(r)
    # para no gastar un turno extra intermedio en P(r) (L2).
    nivell_actual: NivellSQL = (
        "complexa" if nivell_inicial in ("complexa", "trivial") else "estandard"
    )
    fallades_pr = 0
    torns = 0

    while intents < MAX_INTENTS and torns < MAX_TORNS_BUCLE:
        torns += 1
        try:
            pas = await llm.generar_sql(pregunta, esquema, missatges, nivell=nivell_actual)
        except Exception as exc:
            intents += 1
            if _es_error_xarxa(exc):
                errors_xarxa += 1
            log.warning(
                "[%s] Error LLM a nivell=%s (intent %d/%d): %s",
                consulta_id,
                nivell_actual,
                intents,
                MAX_INTENTS,
                exc,
            )
            if nivell_actual == "estandard":
                fallades_pr += 1
                log.info("[%s] Escalant de P(r) a A(r) per error/timeout", consulta_id)
                nivell_actual = "complexa"
            continue

        ultim_model = pas.model

        # Control de finish_reason=="length" sin contenido ni herramientas (docs/08 §4)
        if not pas.crides and pas.motiu_fi == "length" and not pas.text:
            intents += 1
            log.warning("[%s] %s ha exhaurit tokens de raonament", consulta_id, pas.model)
            if nivell_actual == "estandard":
                nivell_actual = "complexa"
                continue
            break

        if not pas.crides:
            intents += 1
            if nivell_actual == "estandard":
                fallades_pr += 1
                nivell_actual = "complexa"
            if pas.text:
                missatges.append(MissatgeAgent(rol="assistant", contingut=pas.text))
            missatges.append(
                MissatgeAgent(
                    rol="user",
                    contingut=(
                        "Fes servir l'eina `executa_sql` per consultar DuckDB o "
                        "`declarar_fora_cobertura` si la dada no existeix a la BD."
                    ),
                )
            )
            continue

        missatges.append(
            MissatgeAgent(rol="assistant", contingut=pas.text or "", crides=pas.crides)
        )

        for crida in pas.crides:
            if crida.nom == "declarar_fora_cobertura":
                motiu = crida.arguments.get("motiu", "").strip() or _MOTIU_FORA_COBERTURA_DEFECTE
                if (
                    intents < MAX_INTENTS
                    and "atur_municipis" in motiu.lower()
                    and "atur" not in pregunta.lower()
                ):
                    intents += 1
                    missatges.append(
                        MissatgeAgent(
                            rol="tool",
                            contingut=(
                                "L'usuari no ha demanat `atur_municipis`. Per a evolucions "
                                "de població (2009–2025) fes servir `poblacio_municipis` i "
                                "crida `executa_sql`."
                            ),
                            crida_id=crida.id,
                        )
                    )
                    continue
                return ResultatAgent(
                    estat="fora_cobertura",
                    resultat=None,
                    sql=ultima_sql,
                    motiu=motiu,
                    model=pas.model,
                    intents=max(intents, 1),
                )

            if crida.nom == "descriu_taula":
                nom = crida.arguments.get("nom", "").strip()
                try:
                    desc = _formatar_taula(cataleg.descriu(nom))
                except NoTrobat:
                    valides = ", ".join(cataleg.taules())
                    desc = f"La taula `{nom}` no existeix. Taules disponibles: {valides}."
                missatges.append(MissatgeAgent(rol="tool", contingut=desc, crida_id=crida.id))
                continue

            if crida.nom == "executa_sql":
                if intents >= MAX_INTENTS:
                    break
                intents += 1
                intents_sql_provats += 1
                sql_bruta = crida.arguments.get("sql", "").strip()
                try:
                    sql_validada = guarda.validar(sql_bruta, consulta_id)
                except SqlBloquejada as exc:
                    intents_bloquejats += 1
                    ultima_bloquejada = exc
                    if nivell_actual == "estandard":
                        fallades_pr += 1
                    missatges.append(
                        MissatgeAgent(
                            rol="tool",
                            contingut=(
                                f"SQL bloquejada per seguretat: {exc.motiu}. "
                                "Només s'admet una sentència SELECT sobre les taules del catàleg."
                            ),
                            crida_id=crida.id,
                        )
                    )
                    continue

                if intents < MAX_INTENTS and _te_select_asterisc(sql_validada.sql):
                    if nivell_actual == "estandard":
                        fallades_pr += 1
                    missatges.append(
                        MissatgeAgent(
                            rol="tool",
                            contingut=(
                                "Prohibit `SELECT *`. Selecciona explícitament les columnes "
                                "necessàries i agrega per comarca (`GROUP BY codi_comarca, "
                                "comarca`) si la pregunta és per comarques."
                            ),
                            crida_id=crida.id,
                        )
                    )
                    continue

                if intents < MAX_INTENTS and _te_agregacio_ratio_invalida(sql_validada.sql):
                    if nivell_actual == "estandard":
                        fallades_pr += 1
                    missatges.append(
                        MissatgeAgent(
                            rol="tool",
                            contingut=_MISSATGE_RATIO_INVALIDA,
                            crida_id=crida.id,
                        )
                    )
                    continue

                if intents < MAX_INTENTS and _te_filtre_codi_inventat(pregunta, sql_validada.sql):
                    if nivell_actual == "estandard":
                        fallades_pr += 1
                    log.info(
                        "[%s] SQL amb filtre de codi inventat rebutjada (intent %d)",
                        consulta_id,
                        intents,
                    )
                    missatges.append(
                        MissatgeAgent(
                            rol="tool",
                            contingut=_MISSATGE_CODI_INVENTAT,
                            crida_id=crida.id,
                        )
                    )
                    continue

                try:
                    resultat = await consulta.executar(sql_validada)
                except ErrorVida as exc:
                    if nivell_actual == "estandard":
                        fallades_pr += 1
                    detall = _detall_error_sql(exc)
                    log.info("[%s] Error DuckDB (intent %d): %s", consulta_id, intents, detall)
                    missatges.append(
                        MissatgeAgent(
                            rol="tool",
                            contingut=(
                                f"Error SQL a DuckDB: {detall}. "
                                "Corregeix la consulta i torna a cridar `executa_sql`."
                            ),
                            crida_id=crida.id,
                        )
                    )
                    continue

                ultima_sql = sql_validada.sql
                if _es_resultat_tot_nul(resultat):
                    intents_zero_files += 1
                    ultim_resultat_buit = resultat
                    if intents_zero_files > MAX_VERIFICACIONS_ZERO:
                        return ResultatAgent(
                            estat="sense_dades",
                            resultat=resultat,
                            sql=sql_validada.sql,
                            motiu=_MOTIU_ZERO_FILES,
                            model=pas.model,
                            intents=intents,
                        )
                    missatges.append(
                        MissatgeAgent(
                            rol="tool",
                            contingut=(
                                f"La consulta ha retornat NULL (cap fila coincident). "
                                f"{_MISSATGE_ZERO_FILES}"
                            ),
                            crida_id=crida.id,
                        )
                    )
                    continue

                if _es_count_zero_fals(pregunta, sql_validada.sql, resultat):
                    intents_zero_files += 1
                    ultim_resultat_buit = resultat
                    if intents_zero_files > MAX_VERIFICACIONS_ZERO:
                        return ResultatAgent(
                            estat="sense_dades",
                            resultat=resultat,
                            sql=sql_validada.sql,
                            motiu=_MOTIU_ZERO_FILES,
                            model=pas.model,
                            intents=intents,
                        )
                    missatges.append(
                        MissatgeAgent(
                            rol="tool",
                            contingut=(
                                "La consulta `COUNT(*)` ha retornat 0. No facis `COUNT(*)` per "
                                "comprovar existència: consulta la columna de dades o crida "
                                "`declarar_fora_cobertura` si l'any o municipi no existeix."
                            ),
                            crida_id=crida.id,
                        )
                    )
                    continue

                if resultat.files_totals > 0:
                    msg_aux = (
                        _es_consulta_auxiliar(sql_validada.sql, resultat, pregunta)
                        if intents < MAX_INTENTS
                        else None
                    )
                    if (
                        msg_aux is None
                        and intents < MAX_INTENTS
                        and _filtra_per_codi_inventat(pregunta, sql_validada.sql)
                    ):
                        msg_aux = _MISSATGE_FILTRE_CODI
                    if msg_aux is not None:
                        missatges.append(
                            MissatgeAgent(rol="tool", contingut=msg_aux, crida_id=crida.id)
                        )
                        continue
                    if intents < MAX_INTENTS and _atur_evolucio_incompleta(
                        pregunta, sql_validada.sql, resultat
                    ):
                        missatges.append(
                            MissatgeAgent(
                                rol="tool",
                                contingut=(
                                    "`atur_municipis` només té dades de 2023 i 2024. Per a "
                                    "l'evolució de diversos anys (2009–2025) consulta "
                                    "`poblacio_municipis` (o `renda_municipis` si es demana "
                                    "renda) i torna a cridar `executa_sql`."
                                ),
                                crida_id=crida.id,
                            )
                        )
                        continue
                    msg_rang_loop = (
                        _falta_rang_anys(pregunta, sql_validada.sql)
                        if intents < MAX_INTENTS
                        else None
                    )
                    if msg_rang_loop is not None:
                        missatges.append(
                            MissatgeAgent(rol="tool", contingut=msg_rang_loop, crida_id=crida.id)
                        )
                        continue
                    msg_ent_loop = (
                        _falta_filtre_entitat(pregunta, sql_validada.sql, resultat)
                        if intents < MAX_INTENTS
                        else None
                    )
                    if msg_ent_loop is not None:
                        missatges.append(
                            MissatgeAgent(rol="tool", contingut=msg_ent_loop, crida_id=crida.id)
                        )
                        continue
                    msg_exc_loop = (
                        _falta_exclusio(pregunta, sql_validada.sql)
                        if intents < MAX_INTENTS
                        else None
                    )
                    if msg_exc_loop is not None:
                        missatges.append(
                            MissatgeAgent(rol="tool", contingut=msg_exc_loop, crida_id=crida.id)
                        )
                        continue
                    msg_var_loop = (
                        _ordre_variacio_invertit(pregunta, sql_validada.sql)
                        if intents < MAX_INTENTS
                        else None
                    )
                    if msg_var_loop is not None:
                        missatges.append(
                            MissatgeAgent(rol="tool", contingut=msg_var_loop, crida_id=crida.id)
                        )
                        continue
                    # R2: nunca aceptar sumas multi-año sin `periode` (ni en el último intento).
                    if _falta_periode_multiany(sql_validada.sql, resultat):
                        missatges.append(
                            MissatgeAgent(
                                rol="tool",
                                contingut=(
                                    "La consulta sobre una taula multi-any no filtra per "
                                    "`periode` (retorna anys barrejats o repetits). Afegeix "
                                    "`WHERE periode = (SELECT MAX(periode) FROM taula)` i "
                                    "torna a cridar `executa_sql`."
                                ),
                                crida_id=crida.id,
                            )
                        )
                        continue
                    motiu_gran = coherent(
                        nivell_dem, nivell_resultat(resultat.columnes, resultat.files)
                    )
                    if (
                        motiu_gran is not None
                        and not reintent_granularitat_fet
                        and intents < MAX_INTENTS
                    ):
                        reintent_granularitat_fet = True
                        respatller_granularitat = (resultat, sql_validada.sql, pas.model)
                        if nivell_actual == "estandard":
                            fallades_pr += 1
                        log.info(
                            "[%s] Nivell territorial incoherent (intent %d), reintentant: %s",
                            consulta_id,
                            intents,
                            motiu_gran,
                        )
                        missatges.append(
                            MissatgeAgent(
                                rol="tool",
                                contingut=(
                                    f"{motiu_gran} Corregeix la consulta i torna a cridar "
                                    "`executa_sql`."
                                ),
                                crida_id=crida.id,
                            )
                        )
                        continue
                    log.info(
                        "[%s] SQL resolta amb %s en %d intent(s) (%d files)",
                        consulta_id,
                        pas.model,
                        intents,
                        resultat.files_totals,
                    )
                    return ResultatAgent(
                        estat="ok",
                        resultat=resultat,
                        sql=sql_validada.sql,
                        motiu=None,
                        model=pas.model,
                        intents=intents,
                    )

                intents_zero_files += 1
                ultim_resultat_buit = resultat
                if intents_zero_files > MAX_VERIFICACIONS_ZERO:
                    return ResultatAgent(
                        estat="sense_dades",
                        resultat=resultat,
                        sql=sql_validada.sql,
                        motiu=_MOTIU_ZERO_FILES,
                        model=pas.model,
                        intents=intents,
                    )

                if nivell_actual == "estandard":
                    fallades_pr += 1
                missatges.append(
                    MissatgeAgent(
                        rol="tool",
                        contingut=f"{_MISSATGE_ZERO_FILES}\n{_formatar_mostra_eina(resultat)}",
                        crida_id=crida.id,
                    )
                )

        if nivell_actual == "estandard" and fallades_pr >= 1:
            log.info("[%s] Fallada a P(r), escalant a A(r)", consulta_id)
            nivell_actual = "complexa"

    if respatller_granularitat is not None:
        res_bk, sql_bk, mod_bk = respatller_granularitat
        log.info(
            "[%s] Reintent territorial sense millora; seguint amb el resultat previ",
            consulta_id,
        )
        return ResultatAgent(
            estat="ok",
            resultat=res_bk,
            sql=sql_bk,
            motiu=None,
            model=mod_bk,
            intents=intents,
        )

    # G10 (1): si todos los intentos SQL se bloquean, nunca mostrar error SQL_BLOQUEJADA al usuario;
    # las SQL rechazadas ya quedan registradas en GuardaSQLPort.bloquejades().
    if ultima_bloquejada is not None and intents_bloquejats == intents_sql_provats:
        log.warning(
            "[%s] Totes les SQL bloquejades (%d); degradant a sense_dades",
            consulta_id,
            intents_bloquejats,
        )
        return ResultatAgent(
            estat="sense_dades",
            resultat=None,
            sql=None,
            motiu=_MOTIU_BLOQUEJADA_AGENT,
            model=ultim_model,
            intents=intents,
        )

    # F7: si todos los intentos fallaron por error de red/timeout con Aina sin ejecutar SQL,
    # propagar ModelNoDisponible (503) en vez de enmascararlo como sense_dades.
    if intents > 0 and errors_xarxa == intents and intents_sql_provats == 0:
        raise ModelNoDisponible(
            "No s'ha pogut connectar amb el servei d'IA d'Aina. Torna-ho a provar en uns segons.",
            consulta_id=consulta_id,
        )

    return ResultatAgent(
        estat="sense_dades",
        resultat=ultim_resultat_buit,
        sql=ultima_sql,
        motiu=_MOTIU_SENSE_DADES_EXHAURIT,
        model=ultim_model,
        intents=intents,
    )


# ---------------------------------------------------------------- compatibilidad transicional G6


@dataclass
class ResultatAgentLegacy:
    """Envoltorio temporal para `respondre_pregunta.py` hasta su migración en G6."""

    resultat: Resultat
    sql: str
    model: str
    iteracions: int


async def executar_agent(
    pregunta: str,
    historial: list[MissatgeAgent],
    llm: AgentLLMPort,
    cataleg: CatalegPort,
    guarda: GuardaSQLPort,
    consulta: ConsultaDadesPort,
    consulta_id: str,
) -> ResultatAgentLegacy:
    """Firma legacy usada por `respondre_pregunta.py` hasta G6."""
    res = await executar_agent_escalonat(
        pregunta=pregunta,
        historial=historial,
        llm=llm,
        cataleg=cataleg,
        guarda=guarda,
        consulta=consulta,
        consulta_id=consulta_id,
        nivell_inicial="estandard",
    )
    if res.resultat is not None and res.sql is not None:
        return ResultatAgentLegacy(
            resultat=res.resultat,
            sql=res.sql,
            model=res.model,
            iteracions=res.intents,
        )
    raise SenseDades(res.motiu or _MOTIU_SENSE_DADES_EXHAURIT, consulta_id=consulta_id)
