"""Parquet con DuckDB `COPY` (Aimé, P12, Extra). Esqueleto."""

from pathlib import Path

from vida.domain.errors import NoImplementat
from vida.domain.models import Resultat


class ParquetExporter:
    def escriure(self, resultat: Resultat, titol: str, desti: Path) -> None:
        raise NoImplementat
