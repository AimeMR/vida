"""FitxersPort en la carpeta temporal, IDs con `secrets.token_urlsafe` (Enric, P8-3). Esqueleto."""

from dataclasses import dataclass
from pathlib import Path

from vida.domain.errors import NoImplementat


@dataclass
class FitxersTemporals:
    carpeta: Path

    async def desar(self, dades: bytes, ext: str) -> str:
        raise NoImplementat

    async def obrir(self, fitxer_id: str) -> Path:
        raise NoImplementat
