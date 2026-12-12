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
    "La consulta és vàlida però ha retornat 0 files. Comprova accents, majúscules "
    "(fes servir ILIKE), codis amb zeros o si el període/municipi no existeix a la cobertura."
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


_TAULES_MULTIANY = ("poblacio_municipis", "atur_municipis", "renda_municipis")


_TAULES_DADES = (
    "poblacio_municipis",
    "atur_municipis",
    "renda_municipis",
    "piramide_edats",
    "v_poblacio_any",
    "v_atur_comarques",
    "v_piramide_edats",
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


def _es_consulta_auxiliar(sql: str, resultat: Resultat, pregunta: str = "") -> str | None:
    """Detecta consultas exploratorias (`dim_territori` o `SELECT MAX(periode)`) sin datos."""
    sql_min = sql.lower()
    if (
        "dim_territori" in sql_min
        and not _RE_PREGUNTA_TERRITORI.search(pregunta)
        and "count(" not in sql_min
        and not any(t in sql_min for t in _TAULES_DADES)
    ):
        return (
            f"Resultat auxiliar sobre dim_territori:\n{_formatar_mostra_eina(resultat)}\n"
            "Ara executa la consulta definitiva sobre la taula de dades amb `executa_sql`."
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
    esquema = cataleg.esquema_complet()
    missatges: list[MissatgeAgent] = [*historial, MissatgeAgent(rol="user", contingut=pregunta)]

    intents = 0
    intents_sql_provats = 0
    intents_bloquejats = 0
    intents_zero_files = 0
    ultima_bloquejada: SqlBloquejada | None = None
    ultima_sql: str | None = None
    ultim_resultat_buit: Resultat | None = None
    ultim_model = "alia-40b" if nivell_inicial != "estandard" else "prelude-9b"
    nivell_dem = nivell_demanat(pregunta)
    reintent_granularitat_fet = False
    respatller_granularitat: tuple[Resultat, str, str] | None = None
    # F7 de G13: si Aina está caída, «no hay datos» engaña; se cuenta y al final se propaga.
    errors_connexio = 0

    # ------------------------------------------------------------ Nivel 0: A(nr) 1-shot
    if nivell_inicial == "trivial":
        intents += 1
        try:
            directa = await llm.generar_sql_directa(pregunta, esquema, historial)
        except Exception as exc:
            if isinstance(exc, ModelNoDisponible):
                errors_connexio += 1
            log.warning("[%s] A(nr) 1-shot fallit, escalant a P(r): %s", consulta_id, exc)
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
                # A(nr) sin razonamiento puede falsamente descartar cobertura; confirmamos con P(r).
                log.info(
                    "[%s] A(nr) suggereix fora_cobertura, verificant amb P(r): %s",
                    consulta_id,
                    directa.motiu,
                )
                missatges.append(
                    MissatgeAgent(
                        rol="user",
                        contingut=(
                            "Comprova atentament l'esquema i la cobertura real (recorda que "
                            "`v_piramide_edats` té tots els municipis i comarques del 2026). "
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
                    if _filtra_per_codi_inventat(pregunta, sql_validada.sql):
                        log.info("[%s] A(nr) filtra per un codi literal, escalant", consulta_id)
                        missatges.append(
                            MissatgeAgent(
                                rol="user",
                                contingut=f"La SQL `{sql_validada.sql}`: {_MISSATGE_FILTRE_CODI}",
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
                    elif (
                        resultat.files_totals > 0
                        and not _falta_periode_multiany(sql_validada.sql, resultat)
                        and not _recompte_zero_no_demanat(pregunta, sql_validada.sql, resultat)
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
                        ultim_resultat_buit = resultat
                        log.info("[%s] A(nr) ha retornat 0 files, escalant", consulta_id)
                        missatges.append(
                            MissatgeAgent(
                                rol="user",
                                contingut=(
                                    f"La SQL directa `{sql_validada.sql}` ha retornat 0 files. "
                                    "Revisa els noms de columna (`comarca` vs `codi_comarca`), "
                                    "accents i el `periode`, i resol-ho amb les eines."
                                ),
                            )
                        )

    # ------------------------------------------------------------ Niveles 1 y 2: P(r) → A(r)
    # Si A(nr) falló en una pregunta de nivel trivial o vino directo de complexa, vamos a A(r)
    # tras 1 fallo de P(r) para mantener latencias < 30 s (G10).
    nivell_actual: NivellSQL = "complexa" if nivell_inicial == "complexa" else "estandard"
    fallades_pr = 0
    torns = 0

    while intents < MAX_INTENTS and torns < MAX_TORNS_BUCLE:
        torns += 1
        try:
            pas = await llm.generar_sql(pregunta, esquema, missatges, nivell=nivell_actual)
        except Exception as exc:
            intents += 1
            if isinstance(exc, ModelNoDisponible):
                errors_connexio += 1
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
                if resultat.files_totals > 0 and not _recompte_zero_no_demanat(
                    pregunta, sql_validada.sql, resultat
                ):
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
                    if intents < MAX_INTENTS and _falta_periode_multiany(
                        sql_validada.sql, resultat
                    ):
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

    if intents_sql_provats == 0 and errors_connexio > 0 and errors_connexio == intents:
        log.warning("[%s] Aina no respon (%d errors de connexió)", consulta_id, errors_connexio)
        raise ModelNoDisponible()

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
