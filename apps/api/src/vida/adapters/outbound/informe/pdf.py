"""RenderInformePort con Jinja2 + WeasyPrint (Gerard, P14-1). Esqueleto de P1."""

from dataclasses import dataclass
from pathlib import Path

from vida.domain.errors import NoImplementat
from vida.domain.models import DadesInforme


@dataclass
class PdfInforme:
    carpeta: Path

    async def render(self, informe: DadesInforme) -> Path:
        raise NoImplementat
