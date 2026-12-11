"""Excel con tabla con nombre + gráfico nativo, con XlsxWriter (Aimé, P12-1). Esqueleto."""

from pathlib import Path

from vida.domain.errors import NoImplementat
from vida.domain.models import Resultat


class XlsxExporter:
    def escriure(self, resultat: Resultat, titol: str, desti: Path) -> None:
        raise NoImplementat
