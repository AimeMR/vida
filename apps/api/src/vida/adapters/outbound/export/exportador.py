"""ExportadorPort: elige el escritor según el formato (Aimé, P12)."""

import asyncio
import secrets
from dataclasses import dataclass
from pathlib import Path
from typing import Protocol

from vida.adapters.outbound.export.csv import CsvExporter
from vida.adapters.outbound.export.parquet import ParquetExporter
from vida.adapters.outbound.export.xlsx import XlsxExporter
from vida.domain.models import FormatExport, Resposta, Resultat


class _Escriptor(Protocol):
    def escriure(
        self, resultat: Resultat, titol: str, desti: Path, resposta: Resposta | None
    ) -> None: ...


@dataclass
class Exportador:
    carpeta: Path

    async def exportar(
        self,
        resultat: Resultat,
        format: FormatExport,
        titol: str,
        resposta: Resposta | None = None,
    ) -> Path:
        escriptors: dict[FormatExport, _Escriptor] = {
            "xlsx": XlsxExporter(),
            "csv": CsvExporter(),
            "parquet": ParquetExporter(),
        }
        self.carpeta.mkdir(parents=True, exist_ok=True)
        desti = self.carpeta / f"export_{secrets.token_urlsafe(8)}.{format}"
        await asyncio.to_thread(escriptors[format].escriure, resultat, titol, desti, resposta)
        return desti
