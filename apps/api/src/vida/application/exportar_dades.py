"""Exportar el resultado guardado de una consulta (Aimé, P12). Nunca repite la consulta."""

from dataclasses import dataclass
from pathlib import Path
from typing import Any

from vida.application.ports import ExportadorPort, FitxersPort
from vida.domain.errors import NoImplementat
from vida.domain.models import FormatExport


@dataclass
class ExportarDades:
    exportador: ExportadorPort
    fitxers: FitxersPort

    async def consulta(self, consulta_id: str, format: FormatExport) -> Path:
        raise NoImplementat

    async def conversa(self, conversa_id: str) -> Path:
        """Excel con una hoja por consulta (Extra)."""
        raise NoImplementat

    def pbids(self, url_csv: str) -> dict[str, Any]:
        """Fichero `.pbids` de Power BI que apunta a `dades.csv` (Extra)."""
        return {
            "version": "0.1",
            "connections": [
                {"details": {"protocol": "http", "address": {"url": url_csv}}, "mode": "Import"}
            ],
        }
