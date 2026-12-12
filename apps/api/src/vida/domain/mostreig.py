"""Reducció determinista: LTTB per a sèries llargues i `top_n` + "Altres" (Jose, J7 / P7-1)."""

import math
from datetime import UTC, datetime

from vida.domain.models import Fila, Valor

LLINDAR_LTTB = 2000
ETIQUETA_ALTRES = "Altres"
_EPOCH = datetime(1970, 1, 1)


def _a_float(valor: Valor) -> float | None:
    if isinstance(valor, bool) or valor is None:
        return None
    if isinstance(valor, int | float):
        res = float(valor)
        return res if math.isfinite(res) else None
    return None


def _parsejar_x(valor: Valor) -> float | None:
    num = _a_float(valor)
    if num is not None:
        return num
    if isinstance(valor, str):
        text = valor.strip()
        if not text:
            return None
        try:
            res = float(text)
            return res if math.isfinite(res) else None
        except ValueError:
            pass
        try:
            dt = datetime.fromisoformat(text.replace("Z", "+00:00"))
            if dt.tzinfo is not None:
                dt = dt.astimezone(UTC).replace(tzinfo=None)
            return (dt - _EPOCH).total_seconds()
        except ValueError:
            return None
    return None


def _extreure_xs(files: list[Fila], camp_x: str) -> list[float]:
    parsejades: list[float] = []
    for fila in files:
        val = _parsejar_x(fila.get(camp_x))
        if val is None:
            return [float(i) for i in range(len(files))]
        parsejades.append(val)
    return parsejades


def lttb(files: list[Fila], camp_x: str, camp_y: str, n: int = LLINDAR_LTTB) -> list[Fila]:
    """Largest-Triangle-Three-Buckets: redueix una sèrie preservant-ne la forma visual."""
    total = len(files)
    if n <= 0 or total == 0:
        return []
    if total <= n:
        return list(files)
    if n == 1:
        return [files[0]]
    if n == 2:
        return [files[0], files[-1]]

    xs = _extreure_xs(files, camp_x)
    ys = [_a_float(f.get(camp_y)) or 0.0 for f in files]

    mida_bucket = (total - 2) / (n - 2)
    seleccionats: list[Fila] = [files[0]]
    a_idx = 0

    for i in range(n - 2):
        inici = math.floor(i * mida_bucket) + 1
        fi = min(math.floor((i + 1) * mida_bucket) + 1, total - 1)
        if inici >= fi:
            inici = max(1, fi - 1)

        seg_inici = math.floor((i + 1) * mida_bucket) + 1
        seg_fi = min(math.floor((i + 2) * mida_bucket) + 1, total)
        if seg_inici >= seg_fi:
            avg_x = xs[total - 1]
            avg_y = ys[total - 1]
        else:
            count_seg = seg_fi - seg_inici
            avg_x = sum(xs[seg_inici:seg_fi]) / count_seg
            avg_y = sum(ys[seg_inici:seg_fi]) / count_seg

        ax = xs[a_idx]
        ay = ys[a_idx]
        millor_area = -1.0
        millor_idx = inici

        for j in range(inici, fi):
            area = abs((ax - avg_x) * (ys[j] - ay) - (ax - xs[j]) * (avg_y - ay))
            if area > millor_area:
                millor_area = area
                millor_idx = j

        seleccionats.append(files[millor_idx])
        a_idx = millor_idx

    seleccionats.append(files[-1])
    return seleccionats


def top_n(files: list[Fila], camp_categoria: str, camp_valor: str, n: int) -> list[Fila]:
    """Conserva les `n` files amb valor més alt i agrupa la resta en una fila "Altres"."""
    if n <= 0 or not files:
        return []
    if len(files) <= n:
        return list(files)

    ordenades = sorted(
        files,
        key=lambda f: (
            (v := _a_float(f.get(camp_valor))) is not None,
            v if v is not None else float("-inf"),
        ),
        reverse=True,
    )

    principals = ordenades[:n]
    resta = ordenades[n:]

    valors_resta = [f.get(camp_valor) for f in resta]
    tots_enters = True
    suma = 0.0
    for val in valors_resta:
        num = _a_float(val)
        if num is None:
            continue
        if not isinstance(val, int) or isinstance(val, bool):
            tots_enters = False
        suma += num

    valor_altres: Valor = round(suma) if tots_enters else round(suma, 4)
    fila_altres: Fila = dict.fromkeys(files[0], None)
    fila_altres[camp_categoria] = ETIQUETA_ALTRES
    fila_altres[camp_valor] = valor_altres

    return [*principals, fila_altres]
