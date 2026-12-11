"""Gráficos estáticos con matplotlib para el PDF (Gerard, P14-1). Esqueleto de P1."""

from pathlib import Path

from vida.domain.errors import NoImplementat
from vida.domain.models import ChartSpec


def renderitzar_grafic(spec: ChartSpec, desti: Path) -> Path:
    raise NoImplementat
