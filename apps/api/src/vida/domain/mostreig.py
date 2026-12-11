"""LTTB para series largas y `top_n` + "Altres" para categorías (Jose, P7-3). Esqueleto de P1."""

from vida.domain.errors import NoImplementat
from vida.domain.models import Fila

LLINDAR_LTTB = 2000


def lttb(files: list[Fila], camp_x: str, camp_y: str, n: int = LLINDAR_LTTB) -> list[Fila]:
    raise NoImplementat


def top_n(files: list[Fila], camp_categoria: str, camp_valor: str, n: int) -> list[Fila]:
    """Las `n` mayores y el resto sumado en una fila "Altres"."""
    raise NoImplementat
