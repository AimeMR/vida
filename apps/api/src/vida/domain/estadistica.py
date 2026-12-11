"""Bins de histograma, cuartiles y atípicos, pirámide (Jose, P7-3). Esqueleto creado en P1."""

from pydantic import BaseModel

from vida.domain.errors import NoImplementat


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


def bins_histograma(valors: list[float]) -> list[Bin]:
    """Freedman–Diaconis, de 5 a 30 bins."""
    raise NoImplementat


def quartils(valors: list[float]) -> Quartils:
    raise NoImplementat
