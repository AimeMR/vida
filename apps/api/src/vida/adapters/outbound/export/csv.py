"""CSV UTF-8 con BOM (Aimé, P12)."""

import csv
from pathlib import Path

from vida.domain.models import Resposta, Resultat


class CsvExporter:
    def escriure(
        self, resultat: Resultat, titol: str, desti: Path, resposta: Resposta | None
    ) -> None:
        camps = [c.camp for c in resultat.columnes]
        with desti.open("w", encoding="utf-8-sig", newline="") as f:
            writer = csv.DictWriter(f, fieldnames=camps, extrasaction="ignore")
            writer.writerow({c.camp: c.etiqueta for c in resultat.columnes})
            writer.writerows(resultat.files)
