"""Modo comprobador en el caso de uso (Aimé, A28, `docs/23`, D65).

Extrae la afirmación (A27), pide al agente de Fase 3 el dato real y, si la ciudad también
es provincia, calcula la provincia con SQL determinista. El veredicto lo decide
`domain/comprovacio.py`.
"""

import logging

from vida.application.ports import AgentLLMPort, ConsultaDadesPort, GuardaSQLPort
from vida.domain.comprovacio import NivellPregunta, corregir, es_ambigu
from vida.domain.errors import ErrorVida, ModelNoDisponible
from vida.domain.models import Afirmacio, Resultat

log = logging.getLogger(__name__)

_MESURES_POBLACIO = ("poblacio", "habitants", "població")


async def extreure(frase: str, llm: AgentLLMPort, consulta_id: str) -> Afirmacio | None:
    """La afirmación corregida en Python, o `None` si el modelo no da un JSON válido.

    Con `None` la frase sigue por el camino normal, como una pregunta.
    """
    try:
        afirmacio = await llm.extreure_afirmacio(frase)
    except ModelNoDisponible:
        raise
    except (ValueError, TimeoutError, ErrorVida) as e:
        log.warning("[%s] extracció de l'afirmació fallida: %s", consulta_id, str(e)[:200])
        return None
    return corregir(afirmacio, frase)


_NOMS_CATALUNYA = ("catalunya", "cataluña", "catalonia")


async def es_de_espanya(
    a: Afirmacio, *, guarda: GuardaSQLPort, consulta: ConsultaDadesPort, consulta_id: str
) -> bool:
    """True si algún territorio no es de Catalunya (ni municipio, ni comarca, ni provincia).

    Se mira en `dim_territori` con SQL determinista. «Espanya» o una comunidad cuentan como
    España.
    """
    for t in a.territoris:
        nom = t.strip()
        if nom.lower() in _NOMS_CATALUNYA:
            continue
        net = nom.replace("'", "''")
        sql = (
            "SELECT COUNT(*) AS n FROM dim_territori "
            f"WHERE municipi = '{net}' OR comarca = '{net}' OR provincia = '{net}'"
        )
        try:
            r = await consulta.executar(guarda.validar(sql, consulta_id))
        except ErrorVida as e:
            log.info("[%s] àmbit de «%s» desconegut: %s", consulta_id, nom, e)
            continue
        n = r.files[0].get("n") if r.files else 0
        if not n:
            return True
    return False


async def nivell_de(
    a: Afirmacio,
    frase: str,
    espanya: bool,
    *,
    guarda: GuardaSQLPort,
    consulta: ConsultaDadesPort,
    consulta_id: str,
) -> NivellPregunta | None:
    """`provincies` si la frase lo dice; en España, si el primer territorio es una comunidad
    o una provincia (la renta de España solo existe a esos niveles)."""
    baix = frase.lower()
    if "provinci" in baix or "provínci" in baix:
        return "provincies"
    if "comunitat" in baix or "comunidad" in baix:
        return "comunitats"
    # La población de España está por municipio: solo la renta obliga a otro nivel.
    if not espanya or not a.territoris or not _es_renda(a):
        return None
    nom = a.territoris[0].strip().replace("'", "''")
    for columna, nivell in (("ccaa", "comunitats"), ("provincia", "provincies")):
        sql = (
            f"SELECT COUNT(*) AS n FROM dim_territori_espanya WHERE {columna} = '{nom}' "
            f"OR {columna} LIKE '{nom}/%' OR {columna} LIKE '%/{nom}'"
        )
        try:
            r = await consulta.executar(guarda.validar(sql, consulta_id))
        except ErrorVida:
            continue
        if r.files and r.files[0].get("n"):
            return "comunitats" if nivell == "comunitats" else "provincies"
    return None


def _es_renda(a: Afirmacio) -> bool:
    return a.unitat == "euros" or (a.mesura is not None and "renda" in a.mesura.lower())


def _es_poblacio(a: Afirmacio) -> bool:
    return not a.mesura or any(m in a.mesura.lower() for m in _MESURES_POBLACIO)


_NOMS_ESPANYA = ("espanya", "españa", "spain")


def _q(nom: str) -> str:
    return nom.replace("'", "''")


def _sql_poblacio(territori: str, espanya: bool, nivell: NivellPregunta | None) -> str:
    """Un SELECT `territori, periode, poblacio` del último año para un territorio."""
    nom = territori.strip()
    baix = nom.lower()
    if espanya:
        t = "poblacio_municipis_espanya"
        if baix in _NOMS_ESPANYA:
            cond = "TRUE"
        elif baix in _NOMS_CATALUNYA:
            cond = "ccaa = 'Catalunya'"
        elif baix.startswith(("comunidad", "comunitat", "región", "regió", "principado")):
            cond = f"ccaa = '{_q(nom)}'"
        else:
            col = "provincia" if nivell == "provincies" else "municipi"
            n = _q(nom)
            cond = f"({col} = '{n}' OR {col} LIKE '{n}/%' OR {col} LIKE '%/{n}')"
    else:
        t = "poblacio_municipis"
        if baix in _NOMS_CATALUNYA:
            cond = "TRUE"
        elif nivell == "provincies":
            cond = (
                "codi_municipi IN (SELECT codi_municipi FROM dim_territori "
                f"WHERE provincia = '{_q(nom)}')"
            )
        else:
            cond = f"municipi = '{_q(nom)}'"
    return (
        f"SELECT '{_q(nom)}' AS territori, periode, SUM(poblacio) AS poblacio FROM {t} "
        f"WHERE {cond} AND periode = (SELECT MAX(periode) FROM {t}) GROUP BY periode"
    )


def _sql_renda(a: Afirmacio, territori: str, nivell: NivellPregunta) -> str:
    """Un SELECT `territori, periode, renda_…` del último año (INE, comunidad o provincia)."""
    col = "renda_bruta_persona" if a.mesura and "brut" in a.mesura.lower() else "renda_neta_persona"
    t, camp = (
        ("renda_ccaa_espanya", "ccaa")
        if nivell == "comunitats"
        else ("renda_provincies_espanya", "provincia")
    )
    n = _q(territori.strip())
    cond = (
        f"({camp} = '{n}' OR {camp} LIKE '% de {n}' OR {camp} LIKE '{n}/%' OR {camp} LIKE '%/{n}')"
    )
    return (
        f"SELECT '{n}' AS territori, periode, {col} FROM {t} "
        f"WHERE {cond} AND periode = (SELECT MAX(periode) FROM {t})"
    )


async def resultat_directe(
    a: Afirmacio,
    *,
    espanya: bool,
    nivell: NivellPregunta | None,
    guarda: GuardaSQLPort,
    consulta: ConsultaDadesPort,
    consulta_id: str,
) -> Resultat | None:
    """La población (o la renta de España) de los territorios con SQL determinista, o `None`.

    Solo `valor` y `comparacio`. Si falta algún territorio (una comarca, un
    nombre que no casa), `None` y la pregunta va al agente.
    """
    if a.tipus not in ("valor", "comparacio") or not a.territoris:
        return None
    if _es_renda(a) and espanya and nivell is not None:
        selects = [_sql_renda(a, t, nivell) for t in a.territoris]
    elif _es_poblacio(a) and nivell != "comunitats":
        selects = [_sql_poblacio(t, espanya, nivell) for t in a.territoris]
    else:
        return None
    sql = " UNION ALL ".join(selects) + " ORDER BY 3 DESC"
    try:
        r = await consulta.executar(guarda.validar(sql, consulta_id))
    except ErrorVida as e:
        log.info("[%s] població directa no disponible: %s", consulta_id, e)
        return None
    if len(r.files) != len(a.territoris):
        return None
    log.info("[%s] dada directa (%d territoris)", consulta_id, len(r.files))
    return r


def fora_de_dades(a: Afirmacio, espanya: bool) -> str | None:
    """El motivo si la afirmación es de España y no de población ni de renta, o `None`.

    De España solo hay padrón y renta del INE (`docs/22`): sin esto el agente reintenta
    hasta agotar el tiempo (A31: «L'atur d'Espanya és del 20 %» tardaba 30 s).
    """
    if not espanya or _es_poblacio(a) or _es_renda(a):
        return None
    return "D'Espanya només tinc la població i la renda (INE)."


def falta(a: Afirmacio) -> str | None:
    """La pregunta de aclaración si falta el territorio o la cifra, o `None`."""
    if not a.territoris:
        return "De quin territori parles? Per exemple: Barcelona, el Vallès Occidental o Catalunya."
    if a.tipus == "valor" and a.valor is None:
        return "Quina xifra vols que comprovi?"
    return None


def _sql_provincia(territori: str, sql_base: str, any_dades: int | None) -> str | None:
    nom = territori.replace("'", "''")
    periode = f"periode = {any_dades}" if any_dades else "periode = (SELECT MAX(periode) FROM {t})"
    if "poblacio_municipis_espanya" in sql_base:
        t = "poblacio_municipis_espanya"
        return (
            f"SELECT SUM(poblacio) AS poblacio FROM {t} "
            f"WHERE (provincia = '{nom}' OR provincia LIKE '{nom}/%' OR provincia LIKE '%/{nom}') "
            f"AND {periode.format(t=t)}"
        )
    if "poblacio_municipis" in sql_base or "v_poblacio_any" in sql_base:
        t = "poblacio_municipis"
        return (
            f"SELECT SUM(p.poblacio) AS poblacio FROM {t} p "
            "JOIN dim_territori d ON d.codi_municipi = p.codi_municipi "
            f"WHERE d.provincia = '{nom}' AND p.{periode.format(t=t)}"
        )
    return None


async def valor_provincia(
    a: Afirmacio,
    resultat: Resultat,
    any_dades: int | None,
    *,
    guarda: GuardaSQLPort,
    consulta: ConsultaDadesPort,
    consulta_id: str,
) -> float | None:
    """Población de la provincia homónima («Barcelona» ciudad → provincia), o `None`.

    Solo para población y ciudades que también son provincia (`docs/23` §4 y §10.3).
    """
    if a.tipus != "valor" or not a.territoris or not es_ambigu(a.territoris[0]):
        return None
    if a.mesura and not any(m in a.mesura.lower() for m in _MESURES_POBLACIO):
        return None
    sql = _sql_provincia(a.territoris[0], resultat.sql, any_dades)
    if sql is None:
        return None
    try:
        r = await consulta.executar(guarda.validar(sql, consulta_id))
    except ErrorVida as e:
        log.info("[%s] població de la província no disponible: %s", consulta_id, e)
        return None
    valor = r.files[0].get("poblacio") if r.files else None
    return float(valor) if isinstance(valor, int | float) and not isinstance(valor, bool) else None
