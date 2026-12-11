"""Validador estructural y ensamblador determinista de visualizaciones (Gerard, G5 / D58, D60).

Recibe las `PropostaVisualitzacio` devueltas por el agente post-SQL (`alia-40b` rápido),
verifica existencia y compatibilidad de columnas contra `Resultat`, delega los cálculos
numéricos/geo a `estadistica.py`, `mostreig.py` y `geo.py`, y devuelve una `Visualitzacio`
lista para el frontend (con fallback determinista a `taula` si ninguna propuesta sobrevive).
"""

from collections import defaultdict

from vida.domain import estadistica, geo, mostreig
from vida.domain.errors import NoImplementat
from vida.domain.models import (
    Camp,
    ChartSpec,
    Codificacio,
    Dades,
    Fila,
    Mostreig,
    OpcionsGrafic,
    PropostaVisualitzacio,
    Resultat,
    TipusGrafic,
    Valor,
    Visualitzacio,
)
from vida.domain.perfil import Perfil

MAX_FILES_SPEC = 2000
MAX_ALTERNATIVES = 3
MAX_CATEGORIES_BARRES = 30
MIN_FILES_HISTOGRAMA = 30
MIN_FILES_CAIXA_GRUP = 5
_MESURES = frozenset({"enter", "decimal", "percentatge"})
_TEMPS = frozenset({"any", "data"})


def _num(v: Valor) -> float | None:
    if isinstance(v, bool) or v is None:
        return None
    if isinstance(v, int | float):
        return float(v)
    return None


def _es_mesura(c: Camp) -> bool:
    return c.tipus in _MESURES


def _es_geo(c: Camp) -> bool:
    nom = c.camp.lower()
    return c.tipus == "codi_geo" or nom in ("codi_comarca", "codi_municipi")


def _clau_ordre(v: Valor) -> tuple[int, float, str]:
    n = _num(v)
    if n is not None:
        return (0, n, "")
    if v is None:
        return (2, 0.0, "")
    return (1, 0.0, str(v).lower())


def spec_taula(
    resultat: Resultat,
    titol: str,
    *,
    spec_id: str = "c_taula",
    subtitol: str | None = None,
    puntuacio: float = 0.3,
    motiu: str = "Taula amb totes les columnes",
) -> ChartSpec:
    return ChartSpec(
        id=spec_id,
        tipus="taula",
        titol=titol,
        subtitol=subtitol,
        puntuacio=round(min(max(puntuacio, 0.0), 1.0), 2),
        motiu=motiu,
        codificacio=Codificacio(),
        dades=Dades(columnes=resultat.columnes, files=resultat.files[:MAX_FILES_SPEC]),
    )


def _resol_codificacio(
    proposta: PropostaVisualitzacio, cols: dict[str, Camp]
) -> Codificacio | None:
    """Verifica que las columnas existan en `Resultat` y que `y`/`mida` sean numéricas."""
    cp = proposta.codificacio
    x = cols.get(cp.x) if cp.x else None
    if cp.x and x is None:
        return None

    y: list[Camp] = []
    for nom in cp.y:
        camp = cols.get(nom)
        if camp is None or not _es_mesura(camp):
            return None
        y.append(camp)

    serie = cols.get(cp.serie) if cp.serie else None
    if cp.serie and serie is None:
        return None

    mida = cols.get(cp.mida) if cp.mida else None
    if cp.mida and (mida is None or not _es_mesura(mida)):
        return None

    jerarquia: list[Camp] = []
    for nom in cp.jerarquia:
        camp = cols.get(nom)
        if camp is None:
            return None
        jerarquia.append(camp)

    return Codificacio(x=x, y=y, serie=serie, mida=mida, jerarquia=jerarquia)


def _projectar_files(files: list[Fila], camps: list[Camp]) -> Dades:
    noms = [c.camp for c in camps]
    projectades = [{n: f.get(n) for n in noms} for f in files[:MAX_FILES_SPEC]]
    return Dades(columnes=camps, files=projectades)


def _columnes_uniques(camps: list[Camp | None]) -> list[Camp]:
    vistes: set[str] = set()
    resultat: list[Camp] = []
    for c in camps:
        if c is not None and c.camp not in vistes:
            vistes.add(c.camp)
            resultat.append(c)
    return resultat


def _muntar_mapa(
    resultat: Resultat,
    proposta: PropostaVisualitzacio,
    cod: Codificacio,
    spec_id: str,
) -> ChartSpec | None:
    camp_codi: str | None = None
    if cod.x is not None and _es_geo(cod.x):
        camp_codi = cod.x.camp
    else:
        for c in resultat.columnes:
            if _es_geo(c):
                camp_codi = c.camp
                break
    if camp_codi is None:
        return None

    camps_valor = [c.camp for c in cod.y]
    if not camps_valor:
        camps_valor = [c.camp for c in resultat.columnes if _es_mesura(c) and not _es_geo(c)][:2]
    if not camps_valor:
        return None

    spec = geo.spec_mapa(
        resultat,
        camp_codi=camp_codi,
        camps_valor=camps_valor,
        titol=proposta.titol,
        motiu=proposta.motiu,
        puntuacio=proposta.puntuacio,
    )
    if spec is None or spec.geo is None:
        return None

    mode_solicitat = proposta.opcions.mode_mapa
    mode_final = spec.opcions.mode_mapa
    if mode_solicitat is not None:
        if mode_solicitat == "comparativa" and len(spec.geo.capes) < 2:
            mode_final = "coropleta"
        else:
            mode_final = mode_solicitat

    return spec.model_copy(
        update={
            "id": spec_id,
            "subtitol": proposta.subtitol or spec.subtitol,
            "opcions": spec.opcions.model_copy(update={"mode_mapa": mode_final}),
        }
    )


def _es_home(valor: Valor) -> bool | None:
    text = str(valor or "").strip().lower()
    if text in ("homes", "home", "h", "masculi", "masculí", "m"):
        return True
    if text in ("dones", "dona", "d", "femeni", "femení", "f"):
        return False
    return None


def _muntar_piramide(
    resultat: Resultat,
    proposta: PropostaVisualitzacio,
    cod: Codificacio,
    cols: dict[str, Camp],
    spec_id: str,
) -> ChartSpec | None:
    camp_grup = cod.x or cols.get("grup_edat")
    camp_sexe = cod.serie or cols.get("sexe")
    mesura = cod.y[0] if cod.y else cols.get("poblacio")
    if camp_grup is None or camp_sexe is None or mesura is None or not _es_mesura(mesura):
        return None

    agrupats: dict[str, list[float]] = {}  # grup -> [homes, dones]
    ordre_grup: dict[str, float] = {}
    te_home = False
    te_dona = False
    for idx, f in enumerate(resultat.files):
        grup = str(f.get(camp_grup.camp) or "").strip()
        es_h = _es_home(f.get(camp_sexe.camp))
        val = _num(f.get(mesura.camp))
        if not grup or es_h is None or val is None:
            continue
        parell = agrupats.setdefault(grup, [0.0, 0.0])
        if es_h:
            parell[0] += abs(val)
            te_home = True
        else:
            parell[1] += abs(val)
            te_dona = True
        if grup not in ordre_grup:
            inici = _num(f.get("edat_inici_grup"))
            ordre_grup[grup] = inici if inici is not None else float(idx)

    if not (te_home and te_dona and agrupats):
        return None

    grups_ordenats = sorted(agrupats, key=lambda g: ordre_grup[g])
    camp_homes = Camp(camp="homes", etiqueta="Homes", tipus=mesura.tipus, unitat=mesura.unitat)
    camp_dones = Camp(camp="dones", etiqueta="Dones", tipus=mesura.tipus, unitat=mesura.unitat)
    camp_grup_out = Camp(camp="grup_edat", etiqueta=camp_grup.etiqueta, tipus="text")

    def _arrodonir(v: float) -> Valor:
        return round(v) if mesura.tipus == "enter" else round(v, 2)

    files: list[Fila] = [
        {
            "grup_edat": g,
            "homes": -abs(_arrodonir(agrupats[g][0]) or 0),  # type: ignore[arg-type]
            "dones": abs(_arrodonir(agrupats[g][1]) or 0),  # type: ignore[arg-type]
        }
        for g in grups_ordenats[:MAX_FILES_SPEC]
    ]
    return ChartSpec(
        id=spec_id,
        tipus="piramide",
        titol=proposta.titol,
        subtitol=proposta.subtitol,
        puntuacio=round(proposta.puntuacio, 2),
        motiu=proposta.motiu,
        codificacio=Codificacio(x=camp_grup_out, y=[camp_homes, camp_dones], serie=camp_sexe),
        opcions=proposta.opcions,
        dades=Dades(columnes=[camp_grup_out, camp_homes, camp_dones], files=files),
    )


def _muntar_histograma(
    resultat: Resultat,
    proposta: PropostaVisualitzacio,
    cod: Codificacio,
    spec_id: str,
) -> ChartSpec | None:
    mesura = cod.y[0] if cod.y else (cod.x if cod.x and _es_mesura(cod.x) else None)
    if mesura is None:
        return None
    valors = [v for f in resultat.files if (v := _num(f.get(mesura.camp))) is not None]
    if len(valors) < MIN_FILES_HISTOGRAMA:
        return None
    try:
        bins = estadistica.bins_histograma(valors)
    except NoImplementat:
        return None
    if not bins:
        return None

    c_inici = Camp(camp="interval_inici", etiqueta="Inici", tipus="decimal", unitat=mesura.unitat)
    c_fi = Camp(camp="interval_fi", etiqueta="Fi", tipus="decimal", unitat=mesura.unitat)
    c_freq = Camp(camp="freq", etiqueta="Freqüència", tipus="enter")
    files: list[Fila] = [
        {"interval_inici": b.inici, "interval_fi": b.fi, "freq": b.n} for b in bins
    ]
    return ChartSpec(
        id=spec_id,
        tipus="histograma",
        titol=proposta.titol,
        subtitol=proposta.subtitol,
        puntuacio=round(proposta.puntuacio, 2),
        motiu=proposta.motiu,
        codificacio=Codificacio(x=c_inici, y=[c_freq]),
        opcions=proposta.opcions,
        dades=Dades(columnes=[c_inici, c_fi, c_freq], files=files),
    )


def _muntar_caixa(
    resultat: Resultat,
    proposta: PropostaVisualitzacio,
    cod: Codificacio,
    spec_id: str,
) -> ChartSpec | None:
    if cod.x is None or not cod.y:
        return None
    mesura = cod.y[0]
    grups: dict[str, list[float]] = defaultdict(list)
    for f in resultat.files:
        g = str(f.get(cod.x.camp) or "").strip()
        v = _num(f.get(mesura.camp))
        if g and v is not None:
            grups[g].append(v)

    files: list[Fila] = []
    for g, vals in grups.items():
        if len(vals) < MIN_FILES_CAIXA_GRUP:
            continue
        try:
            q = estadistica.quartils(vals)
        except NoImplementat:
            return None
        files.append(
            {
                "grup": g,
                "min": q.minim,
                "q1": q.q1,
                "mediana": q.mediana,
                "q3": q.q3,
                "max": q.maxim,
            }
        )
    if not files:
        return None

    c_grup = Camp(camp="grup", etiqueta=cod.x.etiqueta, tipus="text")
    c_stats = [
        Camp(camp=k, etiqueta=et, tipus="decimal", unitat=mesura.unitat)
        for k, et in (
            ("min", "Mínim"),
            ("q1", "Q1"),
            ("mediana", "Mediana"),
            ("q3", "Q3"),
            ("max", "Màxim"),
        )
    ]
    return ChartSpec(
        id=spec_id,
        tipus="caixa",
        titol=proposta.titol,
        subtitol=proposta.subtitol,
        puntuacio=round(proposta.puntuacio, 2),
        motiu=proposta.motiu,
        codificacio=Codificacio(x=c_grup, y=[c_stats[2]]),
        opcions=proposta.opcions,
        dades=Dades(columnes=[c_grup, *c_stats], files=files[:MAX_FILES_SPEC]),
    )


def _aplicar_mostreig_linia(
    files: list[Fila], camp_x: str, camp_y: str
) -> tuple[list[Fila], Mostreig | None]:
    if len(files) <= MAX_FILES_SPEC:
        return files, None
    originals = len(files)
    try:
        reduides = mostreig.lttb(files, camp_x, camp_y, n=MAX_FILES_SPEC)
    except NoImplementat:
        return files[:MAX_FILES_SPEC], None
    return (
        reduides[:MAX_FILES_SPEC],
        Mostreig(metode="lttb", files_originals=originals, files_enviades=len(reduides)),
    )


def _aplicar_top_n(
    files: list[Fila], camp_cat: str, camp_val: str, limit: int
) -> tuple[list[Fila], Mostreig | None]:
    if len(files) <= limit:
        return files, None
    originals = len(files)
    try:
        reduides = mostreig.top_n(files, camp_cat, camp_val, n=limit)
    except NoImplementat:
        return files[: min(limit, MAX_FILES_SPEC)], None
    return (
        reduides[:MAX_FILES_SPEC],
        Mostreig(metode="top_n", files_originals=originals, files_enviades=len(reduides)),
    )


def _muntar_proposta(
    resultat: Resultat,
    proposta: PropostaVisualitzacio,
    cols: dict[str, Camp],
    spec_id: str,
) -> ChartSpec | None:
    if not resultat.files:
        return None
    if proposta.tipus == "taula":
        return spec_taula(
            resultat,
            proposta.titol,
            spec_id=spec_id,
            subtitol=proposta.subtitol,
            puntuacio=proposta.puntuacio,
            motiu=proposta.motiu,
        )

    cod = _resol_codificacio(proposta, cols)
    if cod is None:
        return None

    tipus = proposta.tipus

    if tipus == "mapa":
        return _muntar_mapa(resultat, proposta, cod, spec_id)
    if tipus == "piramide":
        return _muntar_piramide(resultat, proposta, cod, cols, spec_id)
    if tipus == "histograma":
        return _muntar_histograma(resultat, proposta, cod, spec_id)
    if tipus == "caixa":
        return _muntar_caixa(resultat, proposta, cod, spec_id)

    if tipus == "kpi":
        if len(resultat.files) != 1 or not (1 <= len(cod.y) <= 3):
            return None
        camps = _columnes_uniques([*cod.y, cod.x])
        return ChartSpec(
            id=spec_id,
            tipus="kpi",
            titol=proposta.titol,
            subtitol=proposta.subtitol,
            puntuacio=round(proposta.puntuacio, 2),
            motiu=proposta.motiu,
            codificacio=cod,
            opcions=proposta.opcions,
            dades=_projectar_files(resultat.files, camps),
        )

    if tipus == "barres":
        if cod.x is None or len(cod.y) != 1:
            return None
        files = list(resultat.files)
        if proposta.opcions.ordre in ("asc", "desc"):
            files.sort(
                key=lambda f: _clau_ordre(f.get(cod.y[0].camp)),
                reverse=(proposta.opcions.ordre == "desc"),
            )
        files, m_info = _aplicar_top_n(files, cod.x.camp, cod.y[0].camp, MAX_CATEGORIES_BARRES)
        camps = _columnes_uniques([cod.x, cod.y[0]])
        return ChartSpec(
            id=spec_id,
            tipus="barres",
            titol=proposta.titol,
            subtitol=proposta.subtitol,
            puntuacio=round(proposta.puntuacio, 2),
            motiu=proposta.motiu,
            codificacio=cod,
            opcions=proposta.opcions,
            dades=_projectar_files(files, camps),
            mostreig=m_info,
        )

    if tipus == "barres_agrupades":
        if cod.x is None or not cod.y:
            return None
        if len(cod.y) < 2 and cod.serie is None:
            return None
        camps = _columnes_uniques([cod.x, cod.serie, *cod.y[:4]])
        return ChartSpec(
            id=spec_id,
            tipus="barres_agrupades",
            titol=proposta.titol,
            subtitol=proposta.subtitol,
            puntuacio=round(proposta.puntuacio, 2),
            motiu=proposta.motiu,
            codificacio=cod,
            opcions=proposta.opcions,
            dades=_projectar_files(resultat.files, camps),
        )

    if tipus in ("linia", "area"):
        if cod.x is None or not (1 <= len(cod.y) <= 4):
            return None
        files = list(resultat.files)
        camp_x = cod.x.camp
        if cod.x.tipus in _TEMPS or _es_mesura(cod.x):
            files.sort(key=lambda f: _clau_ordre(f.get(camp_x)))
        m_info = None
        if cod.serie is None:
            files, m_info = _aplicar_mostreig_linia(files, camp_x, cod.y[0].camp)
        camps = _columnes_uniques([cod.x, cod.serie, *cod.y])
        opcions = (
            proposta.opcions.model_copy(update={"apilat": True})
            if tipus == "area"
            else proposta.opcions
        )
        return ChartSpec(
            id=spec_id,
            tipus=tipus,
            titol=proposta.titol,
            subtitol=proposta.subtitol,
            puntuacio=round(proposta.puntuacio, 2),
            motiu=proposta.motiu,
            codificacio=cod,
            opcions=opcions,
            dades=_projectar_files(files, camps),
            mostreig=m_info,
        )

    if tipus == "pastis":
        if cod.x is None or len(cod.y) != 1:
            return None
        if not (2 <= len(resultat.files) <= 6):
            return None
        valors = [_num(f.get(cod.y[0].camp)) for f in resultat.files]
        if any(v is None or v < 0 for v in valors):
            return None
        files = sorted(
            resultat.files,
            key=lambda f: _clau_ordre(f.get(cod.y[0].camp)),
            reverse=True,
        )
        camps = _columnes_uniques([cod.x, cod.y[0]])
        return ChartSpec(
            id=spec_id,
            tipus="pastis",
            titol=proposta.titol,
            subtitol=proposta.subtitol,
            puntuacio=round(proposta.puntuacio, 2),
            motiu=proposta.motiu,
            codificacio=cod,
            opcions=OpcionsGrafic(ordre="desc"),
            dades=_projectar_files(files, camps),
        )

    if tipus == "dispersio":
        if cod.x is None or not _es_mesura(cod.x) or not cod.y:
            return None
        camps = _columnes_uniques([cod.x, cod.y[0], cod.serie])
        return ChartSpec(
            id=spec_id,
            tipus="dispersio",
            titol=proposta.titol,
            subtitol=proposta.subtitol,
            puntuacio=round(proposta.puntuacio, 2),
            motiu=proposta.motiu,
            codificacio=cod,
            opcions=proposta.opcions,
            dades=_projectar_files(resultat.files, camps),
        )

    if tipus == "bombolla":
        if cod.x is None or not _es_mesura(cod.x) or not cod.y or cod.mida is None:
            return None
        camps = _columnes_uniques([cod.x, cod.y[0], cod.mida, cod.serie])
        return ChartSpec(
            id=spec_id,
            tipus="bombolla",
            titol=proposta.titol,
            subtitol=proposta.subtitol,
            puntuacio=round(proposta.puntuacio, 2),
            motiu=proposta.motiu,
            codificacio=cod,
            opcions=proposta.opcions,
            dades=_projectar_files(resultat.files, camps),
        )

    if tipus == "treemap":
        if not cod.y or (cod.x is None and not cod.jerarquia):
            return None
        valors = [_num(f.get(cod.y[0].camp)) for f in resultat.files]
        if any(v is None or v < 0 for v in valors):
            return None
        camps = _columnes_uniques([*cod.jerarquia, cod.x, cod.y[0]])
        return ChartSpec(
            id=spec_id,
            tipus="treemap",
            titol=proposta.titol,
            subtitol=proposta.subtitol,
            puntuacio=round(proposta.puntuacio, 2),
            motiu=proposta.motiu,
            codificacio=cod,
            opcions=proposta.opcions,
            dades=_projectar_files(resultat.files, camps),
        )

    if tipus == "dendrograma":
        if len(cod.jerarquia) < 2:
            return None
        camps = _columnes_uniques([*cod.jerarquia, *cod.y[:1]])
        return ChartSpec(
            id=spec_id,
            tipus="dendrograma",
            titol=proposta.titol,
            subtitol=proposta.subtitol,
            puntuacio=round(proposta.puntuacio, 2),
            motiu=proposta.motiu,
            codificacio=cod,
            opcions=proposta.opcions,
            dades=_projectar_files(resultat.files, camps),
        )

    if tipus == "marimekko":
        if cod.x is None or cod.serie is None or not cod.y:
            return None
        valors = [_num(f.get(cod.y[0].camp)) for f in resultat.files]
        if any(v is None or v < 0 for v in valors):
            return None
        camps = _columnes_uniques([cod.x, cod.serie, cod.y[0]])
        return ChartSpec(
            id=spec_id,
            tipus="marimekko",
            titol=proposta.titol,
            subtitol=proposta.subtitol,
            puntuacio=round(proposta.puntuacio, 2),
            motiu=proposta.motiu,
            codificacio=cod,
            opcions=proposta.opcions,
            dades=_projectar_files(resultat.files, camps),
        )

    return None


def _clau_dedup(spec: ChartSpec) -> tuple[str, str | None, tuple[str, ...]]:
    return (
        spec.tipus,
        spec.codificacio.x.camp if spec.codificacio.x else None,
        tuple(c.camp for c in spec.codificacio.y),
    )


def ensamblar_visualitzacio(
    resultat: Resultat,
    propostes: list[PropostaVisualitzacio],
    titol_defecte: str,
    tipus_preferit: TipusGrafic | None = None,
) -> Visualitzacio:
    """Valida propuestas y ensambla `principal` + 0–3 `alternatives` (fallback `taula`)."""
    cols = {c.camp: c for c in resultat.columnes}
    specs: list[ChartSpec] = []
    vistes: set[tuple[str, str | None, tuple[str, ...]]] = set()

    for idx, proposta in enumerate(propostes, start=1):
        spec = _muntar_proposta(resultat, proposta, cols, spec_id=f"c{idx}")
        if spec is None:
            continue
        clau = _clau_dedup(spec)
        if clau in vistes:
            continue
        vistes.add(clau)
        specs.append(spec)
        if len(specs) >= 1 + MAX_ALTERNATIVES:
            break

    if not specs:
        return Visualitzacio(principal=spec_taula(resultat, titol_defecte), alternatives=[])

    if tipus_preferit is not None:
        preferit_idx = next((i for i, s in enumerate(specs) if s.tipus == tipus_preferit), None)
        if preferit_idx is not None and preferit_idx > 0:
            preferit = specs.pop(preferit_idx)
            specs.insert(0, preferit)
    elif specs[0].tipus == "taula" and len(specs) > 1:
        # Si el agente devolvió `taula` primero junto a un gráfico válido, prioriza el gráfico.
        grafic_idx = next((i for i, s in enumerate(specs) if s.tipus != "taula"), None)
        if grafic_idx is not None:
            grafic = specs.pop(grafic_idx)
            specs.insert(0, grafic)

    return Visualitzacio(principal=specs[0], alternatives=specs[1 : 1 + MAX_ALTERNATIVES])


# ---------------------------------------------------------------- transicional hasta G6


def triar_visualitzacio(
    resultat: Resultat,
    perfil: Perfil,
    titol: str,
    tipus_preferit: TipusGrafic | None = None,
) -> Visualitzacio:
    """Firma legacy usada por `respondre_pregunta.py` hasta su migración en G6."""
    return Visualitzacio(principal=spec_taula(resultat, titol), alternatives=[])
