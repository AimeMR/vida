"""FitxersPort en la carpeta temporal, IDs con `secrets.token_urlsafe` (Enric, P8-3).

Seguridad (docs/09): el usuario solo ve IDs aleatorios y nunca da una ruta.
- `desar` solo acepta extensiones de la lista blanca y crea el fichero sin sobrescribir.
- `obrir` solo acepta IDs con el formato de `token_urlsafe`; nada de `../`, `/` ni `.`.
- La ruta final se comprueba que siga dentro de la carpeta.
- Los ficheros de más de `ANTIGUITAT_MAXIMA_S` se borran al guardar uno nuevo.
"""

import asyncio
import re
import secrets
import time
from dataclasses import dataclass
from pathlib import Path

from vida.domain.errors import NoTrobat

EXTENSIONS_PERMESES = frozenset(
    {"wav", "mp3", "webm", "ogg", "parquet", "xlsx", "csv", "pdf", "png", "svg", "json", "pbids"}
)
MIDA_MAXIMA = 50 * 1024 * 1024  # 50 MB
ANTIGUITAT_MAXIMA_S = 24 * 3600
_BYTES_ID = 16  # token_urlsafe(16) → 22 caracteres
_FORMAT_ID = re.compile(r"[A-Za-z0-9_-]{16,64}")


@dataclass
class FitxersTemporals:
    carpeta: Path

    def __post_init__(self) -> None:
        self._dir = (self.carpeta / "fitxers").resolve()

    async def desar(self, dades: bytes, ext: str) -> str:
        ext = ext.lstrip(".").lower()
        if ext not in EXTENSIONS_PERMESES:
            raise ValueError(f"Extensió no permesa: {ext!r}")
        if len(dades) > MIDA_MAXIMA:
            raise ValueError("Fitxer massa gran")
        fitxer_id = secrets.token_urlsafe(_BYTES_ID)
        await asyncio.to_thread(self._escriure, fitxer_id, ext, dades)
        return fitxer_id

    async def obrir(self, fitxer_id: str) -> Path:
        if not _FORMAT_ID.fullmatch(fitxer_id):
            raise NoTrobat("No he trobat el fitxer.")
        path = await asyncio.to_thread(self._buscar, fitxer_id)
        if path is None:
            raise NoTrobat("No he trobat el fitxer.")
        return path

    # ── disco (en un hilo) ──────────────────────────────────────────────────

    def _escriure(self, fitxer_id: str, ext: str, dades: bytes) -> None:
        self._dir.mkdir(parents=True, exist_ok=True, mode=0o700)
        self._netejar()
        with (self._dir / f"{fitxer_id}.{ext}").open("xb") as f:  # x: nunca sobrescribe
            f.write(dades)

    def _buscar(self, fitxer_id: str) -> Path | None:
        if not self._dir.is_dir():
            return None
        for ext in EXTENSIONS_PERMESES:
            path = (self._dir / f"{fitxer_id}.{ext}").resolve()
            if path.parent == self._dir and path.is_file():
                return path
        return None

    def _netejar(self) -> None:
        limit = time.time() - ANTIGUITAT_MAXIMA_S
        for path in self._dir.iterdir():
            try:
                if path.is_file() and path.stat().st_mtime < limit:
                    path.unlink()
            except OSError:
                pass  # otro proceso lo ha borrado o no se puede: no es crítico
