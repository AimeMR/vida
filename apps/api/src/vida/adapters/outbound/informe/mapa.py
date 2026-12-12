"""Mapa coroplètic estàtic per a l'informe PDF (E14, amb permís d'Aimé).

Pinta el `Geo` d'una resposta sobre les mateixes geometries TopoJSON que fa servir el frontend
(`apps/web/public/geo/`), amb les 5 classes per quantils i la rampa del mapa de l'aplicació
(`answer/map/escala.ts`). Al costat, un rànquing curt perquè al paper es llegeixin els valors.

No calcula dades noves: els valors venen tal qual a `spec.geo`; aquí només es decideix com es
pinten (classes de color), igual que fa el frontend. La resolució de capa i l'equivalència de codis
són una còpia simplificada de `answer/map/geometries.ts`.
"""

from __future__ import annotations

import json
import math
from functools import lru_cache
from pathlib import Path
from typing import Any

from matplotlib.axes import Axes
from matplotlib.collections import PolyCollection
from matplotlib.patches import Patch

from vida.domain.models import CapaGeo, Geo

GEO_DIR = Path(__file__).resolve().parents[6] / "web" / "public" / "geo"

# Rampa del mapa de l'aplicació (escala.ts · PALETA_MAPA_NORMAL), de valor baix a alt.
PALETA_MAPA = ["#6a33a0", "#b13a84", "#e2575f", "#f79a45", "#fde68a"]
SENSE_DADA = "#e6e8eb"
VORA = "#ffffff"
MAX_RANQUING = 10

_FITXERS: dict[str, tuple[str, str]] = {
    "catalunya_comarques": ("comarques.topo.json", "comarques"),
    "catalunya_municipis": ("municipis.topo.json", "municipis"),
    "espanya_ccaa": ("espanya-ccaa.topo.json", "ccaa"),
    "espanya_provincies": ("espanya-provincies.topo.json", "provincies"),
    "espanya_comarques": ("espanya-comarques.topo.json", "comarques"),
    "espanya_municipis": ("espanya-municipis.topo.json", "municipis"),
}

_PREFIXOS_CATALUNYA = {"08", "17", "25", "43"}
_ISO_CCAA = {
    "ES-AN": "01", "ES-AR": "02", "ES-AS": "03", "ES-IB": "04", "ES-CN": "05",
    "ES-CB": "06", "ES-CL": "07", "ES-CM": "08", "ES-CT": "09", "ES-VC": "10",
    "ES-EX": "11", "ES-GA": "12", "ES-MD": "13", "ES-MC": "14", "ES-NC": "15",
    "ES-PV": "16", "ES-RI": "17", "ES-CE": "18", "ES-ML": "19",
}  # fmt: skip
# Les Canàries s'acosten a la Península (com al frontend: geometries.ts · TRASLACIO_CANARIES).
_CANARIES_DX, _CANARIES_DY = 7.1, 5.9

Anell = list[tuple[float, float]]


# ── TopoJSON ────────────────────────────────────────────────────────────────


def _arcs_absoluts(topo: dict[str, Any]) -> list[Anell]:
    transform = topo.get("transform")
    arcs: list[Anell] = []
    for arc in topo["arcs"]:
        if transform:
            (sx, sy), (tx, ty) = transform["scale"], transform["translate"]
            x = y = 0
            punts: Anell = []
            for dx, dy, *_ in arc:
                x += dx
                y += dy
                punts.append((x * sx + tx, y * sy + ty))
            arcs.append(punts)
        else:
            arcs.append([(p[0], p[1]) for p in arc])
    return arcs


def _anell(indexs: list[int], arcs: list[Anell]) -> Anell:
    punts: Anell = []
    for i in indexs:
        arc = arcs[i] if i >= 0 else arcs[~i][::-1]
        punts.extend(arc[1:] if punts else arc)
    return punts


@lru_cache(maxsize=8)
def _territoris(capa: str) -> tuple[tuple[str, str, tuple[Anell, ...]], ...]:
    """(codi, nom, anells) de cada territori de la capa. Els forats es pinten com un anell més."""
    fitxer, objecte = _FITXERS[capa]
    topo = json.loads((GEO_DIR / fitxer).read_text(encoding="utf-8"))
    arcs = _arcs_absoluts(topo)
    sortida = []
    for g in topo["objects"][objecte]["geometries"]:
        props = g.get("properties") or {}
        codi = str(props.get("codi", g.get("id", "")))
        poligons = [g["arcs"]] if g["type"] == "Polygon" else g.get("arcs", [])
        anells = tuple(_anell(a, arcs) for p in poligons for a in p[:1])
        if capa.startswith("espanya") and _es_canaries(codi, capa):
            anells = tuple([(x + _CANARIES_DX, y + _CANARIES_DY) for x, y in a] for a in anells)
        sortida.append((codi, str(props.get("nom", codi)), anells))
    return tuple(sortida)


def _es_canaries(codi: str, capa: str) -> bool:
    if capa == "espanya_ccaa":
        return codi == "05"
    return codi[:2] in {"35", "38"}


# ── capa i codis (còpia simplificada de geometries.ts) ─────────────────────


def _capa_geografica(geo: Geo) -> str:
    if geo.nivell == "provincia":
        return "espanya_provincies"
    if geo.nivell == "ccaa":
        return "espanya_ccaa"
    codis = [c.strip() for capa in geo.capes for c in capa.valors if c.strip()]
    ambit = geo.ambit
    if ambit is None:
        if any(len(c) == 4 and c.isdigit() for c in codis):
            return "espanya_comarques"
        ine5 = any(len(c) == 5 and c.isdigit() for c in codis)
        fora = any(len(c) == 6 and c[:2] not in _PREFIXOS_CATALUNYA for c in codis)
        ambit = "espanya" if ine5 or fora else "catalunya"
    if ambit == "catalunya":
        return "catalunya_municipis" if geo.nivell == "municipi" else "catalunya_comarques"
    return "espanya_municipis" if geo.nivell == "municipi" else "espanya_comarques"


def _claus(codi: str, capa: str) -> list[str]:
    """Claus de la geometria amb què pot coincidir un codi de les dades."""
    c = codi.strip()
    claus = [c]
    if capa == "espanya_ccaa":
        if c.upper() in _ISO_CCAA:
            claus.append(_ISO_CCAA[c.upper()])
        if c.isdigit() and len(c) <= 2:
            claus.append(c.zfill(2))
    elif capa == "espanya_provincies" and c.isdigit() and len(c) <= 2:
        claus.append(c.zfill(2))
    elif capa == "catalunya_comarques" and c.isdigit():
        if len(c) <= 2:
            claus.append(c.zfill(2))
        elif len(c) == 4 and c[:2] in _PREFIXOS_CATALUNYA and 1 <= int(c[2:]) <= 43:
            claus.append(c[2:])
    elif capa == "espanya_comarques" and c.isdigit() and 3 <= len(c) <= 4:
        claus.append(c.zfill(4))
    elif capa == "espanya_municipis" and c.isdigit():
        if 4 <= len(c) <= 5:
            claus.append(c.zfill(5))
        elif len(c) == 6 and c[:2] in _PREFIXOS_CATALUNYA:
            claus.append(c[:5])
    return claus


def _index_valors(capa_geo: CapaGeo, capa: str) -> dict[str, float]:
    index: dict[str, float] = {}
    for codi, valor in capa_geo.valors.items():
        if valor is None or not math.isfinite(valor):
            continue
        for clau in _claus(codi, capa):
            index.setdefault(clau, valor)
    return index


def _valor(index: dict[str, float], codi: str, capa: str) -> float | None:
    if codi in index:
        return index[codi]
    if capa == "catalunya_municipis" and len(codi) == 6:
        return index.get(codi[:5])
    return None


# ── classes (com escala.ts · crearEscala) ───────────────────────────────────


def _quantil(ordenats: list[float], q: float) -> float:
    pos = (len(ordenats) - 1) * q
    baix, alt = math.floor(pos), math.ceil(pos)
    return ordenats[baix] + (ordenats[alt] - ordenats[baix]) * (pos - baix)


def _talls(valors: list[float]) -> list[float]:
    ordenats = sorted(valors)
    talls: list[float] = []
    for i in range(1, len(PALETA_MAPA)):
        tall = _quantil(ordenats, i / len(PALETA_MAPA))
        if tall > ordenats[0] and (not talls or tall > talls[-1]):
            talls.append(tall)
    return talls


def _classe(valor: float, talls: list[float]) -> int:
    return sum(1 for t in talls if valor >= t)


# ── dibuix ──────────────────────────────────────────────────────────────────


def dibuixar_mapa(
    ax_mapa: Axes,
    ax_ranquing: Axes,
    geo: Geo,
    format_valor: Any,
) -> bool:
    """Pinta el mapa a `ax_mapa` i el top de territoris a `ax_ranquing`. `False` si no es pot."""
    if not geo.capes:
        return False
    capa_geo = geo.capes[0]
    capa = _capa_geografica(geo)
    try:
        territoris = _territoris(capa)
    except (OSError, KeyError, ValueError):
        return False
    index = _index_valors(capa_geo, capa)
    valors = {codi: _valor(index, codi, capa) for codi, _nom, _a in territoris}
    amb_dada = [v for v in valors.values() if v is not None]
    if not amb_dada:
        return False
    talls = _talls(amb_dada)
    colors = PALETA_MAPA[: len(talls) + 1]

    anells: list[Anell] = []
    farcits: list[str] = []
    xs: list[float] = []
    ys: list[float] = []
    for codi, _nom, anells_t in territoris:
        v = valors[codi]
        color = SENSE_DADA if v is None else colors[_classe(v, talls)]
        for a in anells_t:
            anells.append(a)
            farcits.append(color)
            xs.extend(p[0] for p in a)
            ys.extend(p[1] for p in a)
    ax_mapa.add_collection(
        PolyCollection(anells, facecolors=farcits, edgecolors=VORA, linewidths=0.3)
    )
    # Enquadra tota la capa (també els territoris sense dada), com el mapa de l'aplicació.
    mx, my = (max(xs) - min(xs)) * 0.04, (max(ys) - min(ys)) * 0.04
    ax_mapa.set_xlim(min(xs) - mx, max(xs) + mx)
    ax_mapa.set_ylim(min(ys) - my, max(ys) + my)
    # Projecció equirectangular amb correcció de latitud: proporcions semblants al mapa web.
    lat = math.radians((min(ys) + max(ys)) / 2)
    ax_mapa.set_aspect(1 / max(math.cos(lat), 0.2))
    ax_mapa.set_axis_off()

    llegenda = [
        Patch(
            facecolor=c,
            edgecolor="#9aa1ab",
            linewidth=0.4,
            label=_rang(i, talls, amb_dada, format_valor),
        )
        for i, c in enumerate(colors)
    ]
    llegenda.append(
        Patch(facecolor=SENSE_DADA, edgecolor="#9aa1ab", linewidth=0.4, label="Sense dada")
    )
    ax_ranquing.legend(
        handles=llegenda,
        loc="lower left",
        bbox_to_anchor=(0.0, 0.0),
        fontsize=6.5,
        frameon=False,
        handlelength=1.2,
        handleheight=0.9,
        title=capa_geo.etiqueta + (f" ({capa_geo.unitat})" if capa_geo.unitat else ""),
        title_fontsize=7,
        alignment="left",
    )

    _ranquing(ax_ranquing, territoris, valors, geo, talls, colors, format_valor)
    return True


def _rang(i: int, talls: list[float], valors: list[float], fmt: Any) -> str:
    baix = min(valors) if i == 0 else talls[i - 1]
    alt = max(valors) if i >= len(talls) else talls[i]
    return f"{fmt(baix)} – {fmt(alt)}"


def _ranquing(
    ax: Axes,
    territoris: tuple[tuple[str, str, tuple[Anell, ...]], ...],
    valors: dict[str, float | None],
    geo: Geo,
    talls: list[float],
    colors: list[str],
    fmt: Any,
) -> None:
    noms = {codi: nom for codi, nom, _a in territoris}
    top = sorted(
        ((c, v) for c, v in valors.items() if v is not None), key=lambda p: p[1], reverse=True
    )[:MAX_RANQUING]
    ax.set_axis_off()
    ax.set_xlim(0, 1)
    # La part de baix de l'eix es reserva per a la llegenda (la pinta `dibuixar_mapa`).
    ax.set_ylim(-7.5, MAX_RANQUING + 1)
    ax.text(0, MAX_RANQUING + 0.6, "Valors més alts", fontsize=7.5, fontweight="bold", va="top")
    for i, (codi, v) in enumerate(top):
        y = MAX_RANQUING - 0.4 - i
        nom = geo.etiquetes.get(codi) or noms.get(codi, codi)
        if len(nom) > 24:
            nom = nom[:23] + "…"
        ax.scatter(
            [0.03], [y], s=22, marker="s", color=colors[_classe(v, talls)],
            edgecolors="#9aa1ab", linewidths=0.4,
        )  # fmt: skip
        ax.text(0.09, y, f"{i + 1}. {nom}", fontsize=6.8, va="center")
        ax.text(1.0, y, fmt(v), fontsize=6.8, va="center", ha="right")
