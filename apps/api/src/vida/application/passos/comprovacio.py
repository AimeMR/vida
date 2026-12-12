"""Modo comprobador en el caso de uso (Aimé A28 · optimización rendimiento docs/25).

Extrae la afirmación (A27), resuelve ámbito/nivel/atajos sin datos, ejecuta SQL determinista
cuando aplica (población, atur y renta de Catalunya + población y renta de España, respetando
`a.any`) y, si la ciudad también es provincia, calcula la provincia con SQL determinista.
El veredicto lo decide `domain/comprovacio.py`.
"""

import logging

from vida.application.ports import AgentLLMPort, ConsultaDadesPort, GuardaSQLPort
from vida.domain.comprovacio import (
    NivellPregunta,
    corregir,
    es_ambigu,
    normalitzar_territori_espanya,
)
from vida.domain.errors import ErrorVida, ModelNoDisponible
from vida.domain.models import Afirmacio, Resultat

log = logging.getLogger(__name__)

_MESURES_POBLACIO = ("poblacio", "habitants", "població", "persones", "gent")
_MESURES_RENDA = ("renda", "sou", "salari", "ingres", "ingrés", "cobra", "rfdb")
_MESURES_ATUR = ("atur", "desocupacio", "desocupació", "paro")
_MESURES_EDAT = ("edat", "piramide", "piràmide")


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
_NOMS_ESPANYA = ("espanya", "españa", "spain")


def _q(nom: str) -> str:
    return nom.replace("'", "''")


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
        net = _q(nom)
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


async def _tots_a_columna_espanya(
    territoris: list[str],
    columna: str,
    *,
    guarda: GuardaSQLPort,
    consulta: ConsultaDadesPort,
    consulta_id: str,
) -> bool:
    """True si todos los territorios de la afirmación existen en `columna` (`ccaa`/`provincia`)."""
    for raw in territoris:
        nom = _q(normalitzar_territori_espanya(raw))
        cond = (
            f"{columna} = '{nom}' OR {columna} LIKE '% de {nom}' "
            f"OR {columna} LIKE '{nom}/%' OR {columna} LIKE '%/{nom}'"
        )
        sql = f"SELECT COUNT(*) AS n FROM dim_territori_espanya WHERE {cond}"
        try:
            r = await consulta.executar(guarda.validar(sql, consulta_id))
        except ErrorVida:
            return False
        if not (r.files and r.files[0].get("n")):
            return False
    return True


async def nivell_de(
    a: Afirmacio,
    frase: str,
    espanya: bool,
    *,
    guarda: GuardaSQLPort,
    consulta: ConsultaDadesPort,
    consulta_id: str,
) -> NivellPregunta | None:
    """`provincies` si la frase lo dice; en España, si todos los territorios casan como
    comunidad autónoma o como provincia (resuelve simetría Madrid↔Catalunya, `FC03`)."""
    baix = frase.lower()
    if "provinci" in baix or "provínci" in baix:
        return "provincies"
    if "comunitat" in baix or "comunidad" in baix:
        return "comunitats"
    # La población de España está por municipio: solo la renta obliga a otro nivel.
    if not espanya or not a.territoris or not _es_renda(a):
        return None
    for columna, nivell in (("ccaa", "comunitats"), ("provincia", "provincies")):
        if await _tots_a_columna_espanya(
            a.territoris, columna, guarda=guarda, consulta=consulta, consulta_id=consulta_id
        ):
            return "comunitats" if nivell == "comunitats" else "provincies"
    return None


def _es_renda(a: Afirmacio) -> bool:
    if a.mesura is not None:
        return any(m in a.mesura.lower() for m in _MESURES_RENDA)
    return a.unitat in ("€", "euros", "eur")


def _es_poblacio(a: Afirmacio) -> bool:
    if not a.mesura:
        return True
    return any(m in a.mesura.lower() for m in _MESURES_POBLACIO)


def _es_atur(a: Afirmacio) -> bool:
    if a.unitat == "%":
        return not a.mesura or any(m in a.mesura.lower() for m in _MESURES_ATUR)
    return a.mesura is not None and any(m in a.mesura.lower() for m in _MESURES_ATUR)


def _es_edat(a: Afirmacio) -> bool:
    return a.mesura is not None and any(m in a.mesura.lower() for m in _MESURES_EDAT)


def _filtre_periode(taula: str, any_demanat: int | None) -> str:
    if any_demanat is not None:
        return f"periode = {any_demanat}"
    return f"periode = (SELECT MAX(periode) FROM {taula})"


def _sql_poblacio(
    territori: str,
    espanya: bool,
    nivell: NivellPregunta | None,
    any_demanat: int | None = None,
) -> str:
    """Un SELECT `territori, periode, poblacio` del año pedido o del último disponible."""
    nom = normalitzar_territori_espanya(territori) if espanya else territori.strip()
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
            n = _q(nom)
            cond = f"(municipi = '{n}' OR comarca = '{n}')"
    periode = _filtre_periode(t, any_demanat)
    return (
        f"SELECT '{_q(territori.strip())}' AS territori, periode, SUM(poblacio) AS poblacio "
        f"FROM {t} WHERE {cond} AND {periode} GROUP BY periode"
    )


def _sql_renda_espanya(
    a: Afirmacio, territori: str, nivell: NivellPregunta, any_demanat: int | None = None
) -> str:
    """Un SELECT `territori, periode, renda_…` (INE, comunidad o provincia)."""
    col = "renda_bruta_persona" if a.mesura and "brut" in a.mesura.lower() else "renda_neta_persona"
    t, camp = (
        ("renda_ccaa_espanya", "ccaa")
        if nivell == "comunitats"
        else ("renda_provincies_espanya", "provincia")
    )
    nom_oficial = _q(normalitzar_territori_espanya(territori))
    etiqueta = _q(territori.strip())
    cond = (
        f"({camp} = '{nom_oficial}' OR {camp} LIKE '% de {nom_oficial}' "
        f"OR {camp} LIKE '{nom_oficial}/%' OR {camp} LIKE '%/{nom_oficial}')"
    )
    periode = _filtre_periode(t, any_demanat)
    return f"SELECT '{etiqueta}' AS territori, periode, {col} FROM {t} WHERE {cond} AND {periode}"


def _sql_atur_cat(territori: str, any_demanat: int | None = None) -> str:
    """Un SELECT `territori, periode, taxa_atur` de Catalunya (municipi)."""
    n = _q(territori.strip())
    periode = _filtre_periode("atur_municipis", any_demanat)
    return (
        f"SELECT '{n}' AS territori, periode, taxa_atur "
        f"FROM atur_municipis WHERE municipi = '{n}' AND {periode}"
    )


def _sql_renda_cat(territori: str, any_demanat: int | None = None) -> str:
    """Un SELECT `territori, periode, rfdb_per_habitant` de Catalunya (municipi > 5.000 hab.)."""
    n = _q(territori.strip())
    periode = _filtre_periode("renda_municipis", any_demanat)
    return (
        f"SELECT '{n}' AS territori, periode, rfdb_per_habitant "
        f"FROM renda_municipis WHERE municipi = '{n}' AND {periode}"
    )


async def _executar_directe(
    selects: list[str],
    n_esperat: int,
    *,
    guarda: GuardaSQLPort,
    consulta: ConsultaDadesPort,
    consulta_id: str,
) -> Resultat | None:
    sql = " UNION ALL ".join(selects) + " ORDER BY 3 DESC"
    try:
        r = await consulta.executar(guarda.validar(sql, consulta_id))
    except ErrorVida as e:
        log.info("[%s] dada directa no disponible: %s", consulta_id, e)
        return None
    if len(r.files) != n_esperat:
        return None
    return r


async def resultat_directe(
    a: Afirmacio,
    *,
    espanya: bool,
    nivell: NivellPregunta | None,
    guarda: GuardaSQLPort,
    consulta: ConsultaDadesPort,
    consulta_id: str,
) -> Resultat | None:
    """Consulta determinista para población, paro y renta (Catalunya y España), o `None`.

    Solo `valor` y `comparacio`. Respeta `a.any` y, si ese año no existe (p. ej. 2018 o 2026),
    reintenta con `MAX(periode)` para que `comprovar()` informe en `motiu` (`FC02`).
    """
    if a.tipus not in ("valor", "comparacio") or not a.territoris:
        return None

    def _construir_selects(any_obj: int | None) -> list[str] | None:
        if _es_renda(a):
            if espanya and nivell is not None:
                return [_sql_renda_espanya(a, t, nivell, any_obj) for t in a.territoris]
            if not espanya and nivell is None:
                return [_sql_renda_cat(t, any_obj) for t in a.territoris]
            return None
        if _es_atur(a) and not espanya and nivell is None:
            return [_sql_atur_cat(t, any_obj) for t in a.territoris]
        if _es_poblacio(a) and nivell != "comunitats":
            return [_sql_poblacio(t, espanya, nivell, any_obj) for t in a.territoris]
        return None

    anys_a_provar: list[int | None] = [a.any, None] if a.any is not None else [None]
    for any_obj in anys_a_provar:
        selects = _construir_selects(any_obj)
        if selects is None:
            return None
        r = await _executar_directe(
            selects, len(a.territoris), guarda=guarda, consulta=consulta, consulta_id=consulta_id
        )
        if r is not None:
            log.info(
                "[%s] dada directa (%d territoris, any=%s)", consulta_id, len(r.files), any_obj
            )
            return r
    return None


async def municipi_sense_renda_cat(
    a: Afirmacio,
    espanya: bool,
    *,
    guarda: GuardaSQLPort,
    consulta: ConsultaDadesPort,
    consulta_id: str,
) -> str | None:
    """Detecta en < 10 ms si un municipi català existeix però no té renda (< 5.000 hab., `FC07`)."""
    if espanya or not _es_renda(a) or not a.territoris:
        return None
    for t in a.territoris:
        n = _q(t.strip())
        sql_dim = f"SELECT COUNT(*) AS n FROM dim_territori WHERE municipi = '{n}'"
        sql_ren = f"SELECT COUNT(*) AS n FROM renda_municipis WHERE municipi = '{n}'"
        try:
            r_dim = await consulta.executar(guarda.validar(sql_dim, consulta_id))
            if not (r_dim.files and r_dim.files[0].get("n")):
                continue
            r_ren = await consulta.executar(guarda.validar(sql_ren, consulta_id))
            if not (r_ren.files and r_ren.files[0].get("n")):
                return (
                    f"No tinc dades de renda de {t.strip()}: a Catalunya només hi ha renda "
                    "per a municipis de més de 5.000 habitants."
                )
        except ErrorVida:
            continue
    return None


def fora_de_dades(a: Afirmacio, espanya: bool) -> str | None:
    """Motivo de cortocircuito inmediato si el tipo o la medida no están cubiertos (`FC07`).

    Evita gastar 15–60 s en el agente SQL para tipos fuera de v1 (`ranquing`/`tendencia`),
    medidas sin datos en España (paro/edad) o medidas ajenas al catálogo en Catalunya
    (opiniones, vivienda, calidad de vida).
    """
    if a.tipus not in ("valor", "comparacio"):
        return "Encara no sé comprovar aquest tipus d'afirmació."
    if espanya:
        if _es_poblacio(a) or _es_renda(a):
            return None
        return "D'Espanya només tinc la població i la renda (INE)."
    if _es_poblacio(a) or _es_renda(a) or _es_atur(a) or _es_edat(a):
        return None
    return "No tinc dades sobre aquesta mesura (només població, edat, atur i renda)."


def falta(a: Afirmacio) -> str | None:
    """La pregunta de aclaración si falta el territorio o la cifra, o `None`."""
    if not a.territoris:
        return "De quin territori parles? Per exemple: Barcelona, el Vallès Occidental o Catalunya."
    if a.tipus == "valor" and a.valor is None:
        return "Quina xifra vols que comprovi?"
    return None


def _sql_provincia(territori: str, sql_base: str, any_dades: int | None) -> str | None:
    nom = _q(territori)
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
