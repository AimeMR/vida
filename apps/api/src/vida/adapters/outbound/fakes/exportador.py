"""Fake de ExportadorPort: un CSV mínim, sigui quin sigui el format (Aimé)."""

import tempfile
from pathlib import Path

from vida.domain.models import FormatExport, Resposta, Resultat


class FakeExportador:
    async def exportar(
        self,
        resultat: Resultat,
        format: FormatExport,
        titol: str,
        resposta: Resposta | None = None,
    ) -> Path:
        camps = [c.camp for c in resultat.columnes]
        linies = [";".join(camps)] + [
            ";".join("" if f.get(c) is None else str(f.get(c)) for c in camps)
            for f in resultat.files
        ]
        with tempfile.NamedTemporaryFile(
            "w", suffix=".csv", delete=False, encoding="utf-8-sig"
        ) as f:
            f.write("\n".join(linies))
            return Path(f.name)
