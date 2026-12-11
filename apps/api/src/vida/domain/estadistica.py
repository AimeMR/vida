"""Cálculos estadísticos puros del dominio: histograma, cuartiles y pirámide (Jose, J7 / P7-1)."""

import math

from pydantic import BaseModel

from vida.domain.models import Fila, Valor

MIN_BINS = 5
MAX_BINS = 30


class Bin(BaseModel):
    inici: float
    fi: float
    n: int


class Quartils(BaseModel):
    minim: float
    q1: float
    mediana: float
    q3: float
    maxim: float
    atipics: list[float] = []


def _percentil(ordenats: list[float], p: float) -> float:
    """Interpolación lineal (método R-7 / NumPy) sobre una lista ordenada no vacía."""
    if len(ordenats) == 1:
        return ordenats[0]
    pos = p * (len(ordenats) - 1)
    lo = math.floor(pos)
    hi = math.ceil(pos)
    if lo == hi:
        return ordenats[lo]
    frac = pos - lo
    return ordenats[lo] + frac * (ordenats[hi] - ordenats[lo])


def _a_float(valor: Valor) -> float | None:
    if isinstance(valor, bool) or valor is None:
        return None
    if isinstance(valor, int | float):
        res = float(valor)
        return res if math.isfinite(res) else None
    return None


def _es_home(valor: Valor) -> bool | None:
    text = str(valor or "").strip().lower()
    if text in ("homes", "home", "h", "masculi", "masculí", "m"):
        return True
    if text in ("dones", "dona", "d", "femeni", "femení", "f"):
        return False
    return None


def bins_histograma(valors: list[float]) -> list[Bin]:
    """Calcula bins mediante la regla de Freedman–Diaconis, acotados entre 5 y 30."""
    nets = sorted(v for v in valors if math.isfinite(v))
    if not nets:
        return []

    vmin = nets[0]
    vmax = nets[-1]
    rang = vmax - vmin
    if rang == 0.0:
        return [Bin(inici=round(vmin, 4), fi=round(vmax, 4), n=len(nets))]

    q1 = _percentil(nets, 0.25)
    q3 = _percentil(nets, 0.75)
    iqr = q3 - q1

    if iqr > 0.0:
        ample = 2.0 * iqr / (len(nets) ** (1.0 / 3.0))
        num_bins = math.ceil(rang / ample) if ample > 0.0 else MAX_BINS
    else:
        num_bins = math.ceil(math.log2(len(nets)) + 1.0)

    k = max(MIN_BINS, min(MAX_BINS, num_bins))
    pas = rang / k
    comptes = [0] * k

    for v in nets:
        idx = int((v - vmin) / pas)
        idx = max(0, min(k - 1, idx))
        comptes[idx] += 1

    bins: list[Bin] = []
    for i in range(k):
        inici = vmin + i * pas
        fi = vmax if i == k - 1 else vmin + (i + 1) * pas
        bins.append(Bin(inici=round(inici, 4), fi=round(fi, 4), n=comptes[i]))
    return bins


def quartils(valors: list[float]) -> Quartils:
    """Calcula cuartiles, bigotes a 1,5 × IQR y valores atípicos."""
    nets = sorted(v for v in valors if math.isfinite(v))
    if not nets:
        raise ValueError("Cal almenys un valor numèric per calcular els quartils.")

    q1 = _percentil(nets, 0.25)
    mediana = _percentil(nets, 0.50)
    q3 = _percentil(nets, 0.75)
    iqr = q3 - q1

    limit_inf = q1 - 1.5 * iqr
    limit_sup = q3 + 1.5 * iqr

    dins = [v for v in nets if limit_inf <= v <= limit_sup]
    atipics = [round(v, 4) for v in nets if v < limit_inf or v > limit_sup]

    minim = min(dins[0], q1) if dins else nets[0]
    maxim = max(dins[-1], q3) if dins else nets[-1]

    return Quartils(
        minim=round(minim, 4),
        q1=round(q1, 4),
        mediana=round(mediana, 4),
        q3=round(q3, 4),
        maxim=round(maxim, 4),
        atipics=atipics,
    )


def piramide(
    files: list[Fila],
    camp_grup: str = "grup_edat",
    camp_sexe: str = "sexe",
    camp_valor: str = "poblacio",
    *,
    enter: bool = True,
) -> list[Fila]:
    """Agrupa filas en pirámide poblacional (`homes` en negativo, `dones` en positivo)."""
    agrupats: dict[str, list[float]] = {}
    ordre: dict[str, float] = {}

    for idx, fila in enumerate(files):
        grup = str(fila.get(camp_grup) or "").strip()
        es_h = _es_home(fila.get(camp_sexe))
        val = _a_float(fila.get(camp_valor))
        if not grup or es_h is None or val is None:
            continue
        parell = agrupats.setdefault(grup, [0.0, 0.0])
        if es_h:
            parell[0] += abs(val)
        else:
            parell[1] += abs(val)
        if grup not in ordre:
            inici = _a_float(fila.get("edat_inici_grup"))
            ordre[grup] = inici if inici is not None else float(idx)

    grups_ordenats = sorted(agrupats, key=lambda g: ordre[g])
    sortida: list[Fila] = []
    for grup in grups_ordenats:
        homes_abs = agrupats[grup][0]
        dones_abs = agrupats[grup][1]
        homes: Valor = -round(homes_abs) if enter else -round(homes_abs, 2)
        dones: Valor = round(dones_abs) if enter else round(dones_abs, 2)
        sortida.append({"grup_edat": grup, "homes": homes, "dones": dones})
    return sortida
