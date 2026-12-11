"""Gráficos estáticos con matplotlib para el informe PDF (Aimé, P14-1; cedido por Gerard).

Traduce un `ChartSpec` ya ensamblado por el dominio a un dibujo de matplotlib. No calcula nada:
los valores vienen tal cual en `spec.dades` (o en `spec.geo` para los mapas). Los colores son los
de la paleta de la web (`theme/format.ts`).

Tipos con dibujo propio: `kpi`, `barres`, `barres_agrupades`, `linia`, `area`, `pastis`,
`piramide`, `dispersio` y `mapa` (en el PDF, como rànquing de territoris: la geometría del mapa
interactivo vive en el frontend). El resto devuelve `False` y el informe muestra solo la tabla.
"""

from collections.abc import Sequence
from pathlib import Path

import matplotlib

matplotlib.use("Agg")  # sin ventana: se dibuja en memoria, también en un servidor

import matplotlib.pyplot as plt
from matplotlib.axes import Axes
from matplotlib.ticker import FuncFormatter

from vida.domain.models import Camp, ChartSpec, Fila, Valor

SERIES = ["#5ac496", "#6eaeeb", "#f29b72", "#eab308", "#84dfba", "#ffc87a"]
TEXT = "#1f2328"
TEXT_SUAU = "#5b6470"
GRAELLA = "#e6e8eb"
MAX_CATEGORIES = 15


# ── format en català ────────────────────────────────────────────────────────


def format_valor(valor: Valor, camp: Camp | None = None) -> str:
    """Número a la catalana (1.234,5), con la unidad del campo si la tiene."""
    if valor is None:
        return "—"
    if isinstance(valor, bool) or not isinstance(valor, int | float):
        return str(valor)
    if camp is not None and camp.tipus == "any":
        return str(int(valor))
    decimals = 0 if float(valor).is_integer() or abs(valor) >= 1000 else 2
    text = f"{valor:,.{decimals}f}".replace(",", "§").replace(".", ",").replace("§", ".")
    if decimals and "," in text:
        text = text.rstrip("0").rstrip(",")
    unitat = camp.unitat if camp is not None else None
    if unitat == "%":
        return f"{text} %"
    if unitat in ("€", "euros"):
        return f"{text} €"
    return text


def _num(v: Valor) -> float | None:
    if isinstance(v, bool) or v is None:
        return None
    if isinstance(v, int | float):
        return float(v)
    try:
        return float(str(v).replace(",", "."))
    except ValueError:
        return None


def _formatador(camp: Camp | None) -> FuncFormatter:
    return FuncFormatter(lambda v, _pos: format_valor(v, camp))


def _estil(ax: Axes) -> None:
    for costat in ("top", "right"):
        ax.spines[costat].set_visible(False)
    for costat in ("left", "bottom"):
        ax.spines[costat].set_color(GRAELLA)
    ax.tick_params(colors=TEXT_SUAU, labelsize=8)
    ax.grid(axis="both", color=GRAELLA, linewidth=0.6)
    ax.set_axisbelow(True)


def _etiqueta(v: Valor) -> str:
    return "—" if v is None else str(v)


def _pivotar(
    files: Sequence[Fila], x: str, serie: str, y: str
) -> tuple[list[str], dict[str, list[float | None]]]:
    """Filas largas (x, serie, y) → categorías de x y una lista de valores por serie."""
    categories: list[str] = []
    series: dict[str, dict[str, float | None]] = {}
    for f in files:
        cx, cs = _etiqueta(f.get(x)), _etiqueta(f.get(serie))
        if cx not in categories:
            categories.append(cx)
        series.setdefault(cs, {})[cx] = _num(f.get(y))
    return categories, {s: [vals.get(c) for c in categories] for s, vals in series.items()}


def _zero(v: float | None) -> float:
    return 0.0 if v is None else v


# ── tipus ───────────────────────────────────────────────────────────────────


def _kpi(ax: Axes, spec: ChartSpec) -> bool:
    if not spec.dades.files or not spec.codificacio.y:
        return False
    fila = spec.dades.files[0]
    ax.axis("off")
    ys = spec.codificacio.y[:3]
    for i, camp in enumerate(ys):
        x = (i + 0.5) / len(ys)
        ax.text(
            x,
            0.58,
            format_valor(fila.get(camp.camp), camp),
            ha="center",
            va="center",
            fontsize=26,
            fontweight="bold",
            color=TEXT,
            transform=ax.transAxes,
        )
        ax.text(
            x,
            0.3,
            camp.etiqueta,
            ha="center",
            va="center",
            fontsize=10,
            color=TEXT_SUAU,
            transform=ax.transAxes,
        )
    return True


def _barres(ax: Axes, spec: ChartSpec) -> bool:
    cod = spec.codificacio
    if cod.x is None or not cod.y:
        return False
    y = cod.y[0]
    files = spec.dades.files[:MAX_CATEGORIES]
    noms = [_etiqueta(f.get(cod.x.camp)) for f in files]
    valors = [_zero(_num(f.get(y.camp))) for f in files]
    horitzontal = spec.opcions.orientacio == "horitzontal" or len(noms) > 6
    if horitzontal:
        posicions = list(range(len(noms)))[::-1]  # la primera fila, a dalt
        ax.barh(posicions, valors, color=SERIES[0])
        ax.set_yticks(posicions, noms)
        ax.xaxis.set_major_formatter(_formatador(y))
        ax.set_xlabel(y.etiqueta, color=TEXT_SUAU, fontsize=8)
        ax.grid(axis="y", visible=False)
    else:
        ax.bar(noms, valors, color=SERIES[0])
        ax.yaxis.set_major_formatter(_formatador(y))
        ax.set_ylabel(y.etiqueta, color=TEXT_SUAU, fontsize=8)
        ax.grid(axis="x", visible=False)
        plt.setp(ax.get_xticklabels(), rotation=30 if len(noms) > 4 else 0, ha="right")
    return True


def _barres_agrupades(ax: Axes, spec: ChartSpec) -> bool:
    cod = spec.codificacio
    if cod.x is None or not cod.y:
        return False
    files = spec.dades.files
    if cod.serie is not None:
        categories, series = _pivotar(files, cod.x.camp, cod.serie.camp, cod.y[0].camp)
        camp_valor = cod.y[0]
    else:
        categories = [_etiqueta(f.get(cod.x.camp)) for f in files]
        series = {c.etiqueta: [_num(f.get(c.camp)) for f in files] for c in cod.y}
        camp_valor = cod.y[0]
    categories = categories[:MAX_CATEGORIES]
    amplada = 0.8 / max(len(series), 1)
    base = [0.0] * len(categories)
    for i, (nom, valors) in enumerate(series.items()):
        vals = [_zero(v) for v in valors[: len(categories)]]
        if spec.opcions.apilat:
            ax.bar(categories, vals, bottom=base, color=SERIES[i % len(SERIES)], label=nom)
            base = [b + v for b, v in zip(base, vals, strict=True)]
        else:
            pos = [j + (i - (len(series) - 1) / 2) * amplada for j in range(len(categories))]
            ax.bar(pos, vals, width=amplada, color=SERIES[i % len(SERIES)], label=nom)
    if not spec.opcions.apilat:
        ax.set_xticks(range(len(categories)), categories)
    ax.yaxis.set_major_formatter(_formatador(camp_valor))
    ax.grid(axis="x", visible=False)
    ax.legend(fontsize=8, frameon=False)
    plt.setp(ax.get_xticklabels(), rotation=30 if len(categories) > 4 else 0, ha="right")
    return True


def _linia(ax: Axes, spec: ChartSpec, area: bool = False) -> bool:
    cod = spec.codificacio
    if cod.x is None or not cod.y:
        return False
    files = spec.dades.files
    if cod.serie is not None:
        categories, series = _pivotar(files, cod.x.camp, cod.serie.camp, cod.y[0].camp)
    else:
        categories = [_etiqueta(f.get(cod.x.camp)) for f in files]
        series = {c.etiqueta: [_num(f.get(c.camp)) for f in files] for c in cod.y}
    for i, (nom, valors) in enumerate(series.items()):
        color = SERIES[i % len(SERIES)]
        vals = [_zero(v) for v in valors]
        ax.plot(categories, vals, color=color, linewidth=2, marker="o", markersize=3, label=nom)
        if area:
            ax.fill_between(categories, vals, color=color, alpha=0.18)
    ax.yaxis.set_major_formatter(_formatador(cod.y[0]))
    if len(series) > 1:
        ax.legend(fontsize=8, frameon=False)
    if len(categories) > 12:
        pas = max(1, len(categories) // 10)
        ax.set_xticks(range(0, len(categories), pas), categories[::pas])
    return True


def _pastis(ax: Axes, spec: ChartSpec) -> bool:
    cod = spec.codificacio
    if cod.x is None or not cod.y:
        return False
    files = spec.dades.files[:8]
    valors = [max(_zero(_num(f.get(cod.y[0].camp))), 0.0) for f in files]
    if not any(valors):
        return False
    ax.pie(
        valors,
        labels=[_etiqueta(f.get(cod.x.camp)) for f in files],
        colors=SERIES,
        autopct=lambda p: f"{p:.0f} %".replace(".", ","),
        textprops={"fontsize": 8},
        wedgeprops={"linewidth": 1, "edgecolor": "white"},
    )
    ax.axis("equal")
    return True


def _piramide(ax: Axes, spec: ChartSpec) -> bool:
    cod = spec.codificacio
    if cod.x is None or not cod.y:
        return False
    columnes = {c.camp for c in spec.dades.columnes}
    if len(cod.y) >= 2 and all(c.camp in columnes for c in cod.y[:2]):
        # Formato ancho del ensamblador: una columna por sexo (`homes` ya en negativo).
        grups = [_etiqueta(f.get(cod.x.camp)) for f in spec.dades.files]
        series = {c.etiqueta: [_num(f.get(c.camp)) for f in spec.dades.files] for c in cod.y[:2]}
    elif cod.serie is not None:
        grups, series = _pivotar(spec.dades.files, cod.x.camp, cod.serie.camp, cod.y[0].camp)
    else:
        return False
    for i, (nom, valors) in enumerate(series.items()):
        vals = [_zero(v) for v in valors]
        # El dominio ya pone un sexo en negativo; si no, se pone el primero a la izquierda.
        if i == 0 and all(v >= 0 for v in vals):
            vals = [-v for v in vals]
        ax.barh(grups, vals, color=SERIES[i % len(SERIES)], label=nom, height=0.9)
    ax.xaxis.set_major_formatter(FuncFormatter(lambda v, _p: format_valor(abs(v), cod.y[0])))
    ax.axvline(0, color=TEXT_SUAU, linewidth=0.6)
    ax.grid(axis="y", visible=False)
    ax.legend(fontsize=8, frameon=False, loc="upper right")
    return True


def _dispersio(ax: Axes, spec: ChartSpec) -> bool:
    cod = spec.codificacio
    if cod.x is None or not cod.y:
        return False
    xs = [_num(f.get(cod.x.camp)) for f in spec.dades.files]
    ys = [_num(f.get(cod.y[0].camp)) for f in spec.dades.files]
    punts = [(a, b) for a, b in zip(xs, ys, strict=True) if a is not None and b is not None]
    if not punts:
        return False
    ax.scatter([p[0] for p in punts], [p[1] for p in punts], color=SERIES[1], s=14, alpha=0.8)
    ax.set_xlabel(cod.x.etiqueta, color=TEXT_SUAU, fontsize=8)
    ax.set_ylabel(cod.y[0].etiqueta, color=TEXT_SUAU, fontsize=8)
    ax.xaxis.set_major_formatter(_formatador(cod.x))
    ax.yaxis.set_major_formatter(_formatador(cod.y[0]))
    return True


def _mapa(ax: Axes, spec: ChartSpec) -> bool:
    """En el PDF, el mapa se muestra como rànquing de territoris de la primera capa."""
    if spec.geo is None or not spec.geo.capes:
        return False
    capa = spec.geo.capes[0]
    parelles = [(spec.geo.etiquetes.get(c, c), v) for c, v in capa.valors.items() if v is not None]
    parelles.sort(key=lambda p: p[1], reverse=True)
    parelles = parelles[:MAX_CATEGORIES]
    if not parelles:
        return False
    posicions = list(range(len(parelles)))[::-1]
    camp = Camp(camp=capa.camp_valor, etiqueta=capa.etiqueta, tipus="decimal", unitat=capa.unitat)
    ax.barh(posicions, [p[1] for p in parelles], color=SERIES[0])
    ax.set_yticks(posicions, [p[0] for p in parelles])
    ax.xaxis.set_major_formatter(_formatador(camp))
    ax.set_xlabel(capa.etiqueta, color=TEXT_SUAU, fontsize=8)
    ax.grid(axis="y", visible=False)
    return True


def dibuixar_grafic(ax: Axes, spec: ChartSpec) -> bool:
    """Dibuja `spec` en `ax`. Devuelve `False` si el tipo no tiene dibujo en el PDF."""
    if spec.tipus == "kpi":
        return _kpi(ax, spec)
    _estil(ax)
    match spec.tipus:
        case "barres":
            return _barres(ax, spec)
        case "barres_agrupades":
            return _barres_agrupades(ax, spec)
        case "linia":
            return _linia(ax, spec)
        case "area":
            return _linia(ax, spec, area=True)
        case "pastis":
            return _pastis(ax, spec)
        case "piramide":
            return _piramide(ax, spec)
        case "dispersio" | "bombolla":
            return _dispersio(ax, spec)
        case "mapa":
            return _mapa(ax, spec)
    return False


def renderitzar_grafic(spec: ChartSpec, desti: Path) -> Path | None:
    """El gráfico solo, como PNG (por si se quiere aparte del PDF). `None` si no se dibuja."""
    fig, ax = plt.subplots(figsize=(7, 3.6))
    try:
        if not dibuixar_grafic(ax, spec):
            return None
        fig.tight_layout()
        fig.savefig(desti, dpi=150)
        return desti
    finally:
        plt.close(fig)
