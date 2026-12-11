"""CatalegPort a partir de `data/catalog/*.yaml` (Aimé, P3-3)."""

from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

import yaml

from vida.domain.errors import NoTrobat
from vida.domain.models import Font, TaulaCataleg


def carregar_cataleg(carpeta: Path) -> dict[str, TaulaCataleg]:
    taules: dict[str, TaulaCataleg] = {}
    for fitxer in sorted(carpeta.glob("*.yaml")):
        cru: dict[str, Any] = yaml.safe_load(fitxer.read_text(encoding="utf-8"))
        taula = TaulaCataleg(
            nom=cru["taula"],
            descripcio=cru["descripcio"],
            font=Font(**cru["font"], taules=[cru["taula"]]),
            columnes=cru["columnes"],
            exemples=cru.get("exemples", []),
        )
        taules[taula.nom] = taula
    return taules


@dataclass
class YamlCataleg:
    carpeta: Path
    _taules: dict[str, TaulaCataleg] = field(init=False)

    def __post_init__(self) -> None:
        self._taules = carregar_cataleg(self.carpeta)

    def resum(self) -> str:
        linies = []
        for t in self._taules.values():
            cols = ", ".join(c.camp for c in t.columnes)
            linies.append(f"- {t.nom}: {t.descripcio} (columnes: {cols}; font: {t.font.nom})")
        return "\n".join(linies)

    def descriu(self, taula: str) -> TaulaCataleg:
        if taula not in self._taules:
            raise NoTrobat(f"No conec la taula «{taula}».")
        return self._taules[taula]

    def fonts(self) -> list[Font]:
        per_id: dict[str, Font] = {}
        for t in self._taules.values():
            f = per_id.setdefault(t.font.id, t.font.model_copy(update={"taules": []}))
            f.taules.append(t.nom)
        return list(per_id.values())

    def taules(self) -> list[str]:
        return list(self._taules)
