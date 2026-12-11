"""Elige el gráfico principal y hasta 3 alternativas (Jose, P7-2/3). Esqueleto creado en P1.

Reglas en docs/06-visualizacion.md. `taula` siempre es compatible, con 0,3.
"""

from vida.domain.models import ChartSpec, Codificacio, Dades, Resultat, TipusGrafic, Visualitzacio
from vida.domain.perfil import Perfil

MAX_FILES_SPEC = 2000


def spec_taula(resultat: Resultat, titol: str) -> ChartSpec:
    return ChartSpec(
        id="c_taula",
        tipus="taula",
        titol=titol,
        puntuacio=0.3,
        motiu="Taula amb totes les columnes",
        codificacio=Codificacio(),
        dades=Dades(columnes=resultat.columnes, files=resultat.files[:MAX_FILES_SPEC]),
    )


def triar_visualitzacio(
    resultat: Resultat,
    perfil: Perfil,
    titol: str,
    tipus_preferit: TipusGrafic | None = None,
) -> Visualitzacio:
    """Esqueleto: siempre `taula`. P7-2 añade las reglas de cada tipo (y llama a `geo.py`)."""
    return Visualitzacio(principal=spec_taula(resultat, titol), alternatives=[])
