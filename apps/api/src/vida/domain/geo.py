"""Códigos Idescat, `geo.capes` y puntuación del tipo `mapa` (Aimé, P11-1).

Firma fijada en P1: `visualitzacio.py` la llama y no depende de nada más.
"""

from vida.domain.models import ChartSpec, Resultat
from vida.domain.perfil import Perfil


def puntuar_mapa(perfil: Perfil, resultat: Resultat) -> ChartSpec | None:
    """Spec de mapa si hay una columna `codi_geo` y una medida; si no, None. P11-1."""
    return None
