"""Hechos de un `Resultat`: máximo, mínimo, total, variación, rango (Aimé, P5-2).

Son los únicos números que puede citar el LLM.
"""

from vida.domain.models import Fet, Resultat


def calcular_fets(resultat: Resultat) -> list[Fet]:
    """Esqueleto (P1): solo el número de filas. P5-2 añade el resto."""
    return [
        Fet(
            clau="files",
            descripcio="Nombre de files del resultat",
            valor=resultat.files_totals,
        )
    ]
