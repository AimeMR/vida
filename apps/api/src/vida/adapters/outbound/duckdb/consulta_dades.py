"""ConsultaDadesPort con DuckDB `read_only=True` (Aimé, P3-3). Esqueleto de P1."""

from dataclasses import dataclass
from pathlib import Path

from vida.domain.errors import NoImplementat
from vida.domain.models import Resultat, SqlValidada


@dataclass
class DuckDBConsultaDades:
    path: Path
    timeout_s: float

    async def executar(self, sql: SqlValidada) -> Resultat:
        raise NoImplementat
