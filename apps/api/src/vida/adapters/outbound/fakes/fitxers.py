"""Fake de FitxersPort: desa en memòria i escriu en un temporal en obrir-lo (Enric)."""

import secrets
import tempfile
from dataclasses import dataclass, field
from pathlib import Path

from vida.domain.errors import NoTrobat


@dataclass
class FakeFitxers:
    _fitxers: dict[str, tuple[bytes, str]] = field(default_factory=dict)

    async def desar(self, dades: bytes, ext: str) -> str:
        fitxer_id = secrets.token_urlsafe(12)
        self._fitxers[fitxer_id] = (dades, ext.lstrip("."))
        return fitxer_id

    async def obrir(self, fitxer_id: str) -> Path:
        if fitxer_id not in self._fitxers:
            raise NoTrobat("No he trobat el fitxer.")
        dades, ext = self._fitxers[fitxer_id]
        with tempfile.NamedTemporaryFile(suffix=f".{ext}", delete=False) as f:
            f.write(dades)
            return Path(f.name)
