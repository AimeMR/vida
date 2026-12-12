"""CatalegPort a partir de `data/catalog/*.yaml` (Aimé, P3-3)."""

from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

import yaml

from vida.domain.errors import NoTrobat
from vida.domain.models import (
    ColumnaCataleg,
    Font,
    MesuraCataleg,
    NivellsCataleg,
    TaulaCataleg,
)

_FORA = (
    "Qualsevol altre tema (habitatge, sanitat, educació, turisme, economia d'empreses…) "
    "o qualsevol any o territori fora d'aquests límits no és a la base de dades."
)


def _primera_frase(text: str) -> str:
    frase = " ".join(text.split()).split(". ")[0]
    return frase if frase.endswith(".") else frase + "."


def text_cobertura(taules: list[TaulaCataleg]) -> str:
    """Resumen breve para `catdecide-1` (Fase 2A): qué hay, dónde y de qué años."""
    linies = ["Dades obertes de Catalunya disponibles:"]
    for t in taules:
        if t.cobertura is None or t.nom.startswith("v_") or t.nom.startswith("dim_"):
            continue
        c = t.cobertura
        linies.append(f"- {_primera_frase(t.descripcio)} Àmbit: {c.ambit}. Període: {c.periode}.")
    linies.append(_FORA)
    return "\n".join(linies)


def _columna(c: ColumnaCataleg) -> str:
    extres = [c.tipus] + [x for x in (c.unitat, c.nivell and f"nivell {c.nivell}") if x]
    return f"  - {c.camp} ({', '.join(extres)}): {c.etiqueta}"


def text_esquema(taules: list[TaulaCataleg]) -> str:
    """Esquema con cobertura para el agente SQL (D56, barrera 2). DuckDB, solo lectura."""
    blocs = []
    for t in taules:
        linies = [f"### {t.nom}", " ".join(t.descripcio.split())]
        if t.cobertura is not None:
            c = t.cobertura
            linies.append(f"Cobertura: {c.ambit} · període: {c.periode}.")
            if c.restriccions:
                linies.append(f"Límits: {c.restriccions}")
        linies.append("Columnes:")
        linies += [_columna(c) for c in t.columnes]
        if t.pistes:
            linies.append("Com consultar-la:")
            linies += [f"  - {' '.join(p.split())}" for p in t.pistes]
        blocs.append("\n".join(linies))
    peu = (
        "Codis territorials en VARCHAR amb zeros a l'esquerra (codi_municipi de 6 dígits, "
        "codi_comarca de 2). L'any és la columna periode. " + _FORA
    )
    return "\n\n".join(blocs) + "\n\n" + peu


def carregar_cataleg(carpeta: Path) -> dict[str, TaulaCataleg]:
    taules: dict[str, TaulaCataleg] = {}
    for fitxer in sorted(carpeta.glob("*.yaml")):
        cru: dict[str, Any] = yaml.safe_load(fitxer.read_text(encoding="utf-8"))
        taula = TaulaCataleg.des_de_yaml(cru)
        taules[taula.nom] = taula
    return taules


@dataclass
class YamlCataleg:
    carpeta: Path
    taules_existents: frozenset[str] | None = None
    _taules: dict[str, TaulaCataleg] = field(init=False)

    def __post_init__(self) -> None:
        totes = carregar_cataleg(self.carpeta)
        if self.taules_existents is not None:
            self._taules = {k: v for k, v in totes.items() if k in self.taules_existents}
        else:
            self._taules = totes

    def resum(self) -> str:
        linies = []
        for t in self._taules.values():
            cols = ", ".join(c.camp for c in t.columnes)
            linies.append(f"- {t.nom}: {t.descripcio} (columnes: {cols}; font: {t.font.nom})")
        return "\n".join(linies)

    def cobertura(self) -> str:
        return text_cobertura(list(self._taules.values()))

    def esquema_complet(self) -> str:
        return text_esquema(list(self._taules.values()))

    def descriu(self, taula: str) -> TaulaCataleg:
        if taula not in self._taules:
            raise NoTrobat(f"No conec la taula «{taula}».")
        return self._taules[taula]

    def nivells(self, taula: str) -> NivellsCataleg:
        return self.descriu(taula).nivells

    def mesures(self, taula: str) -> dict[str, MesuraCataleg]:
        return self.descriu(taula).mesures

    def fonts(self) -> list[Font]:
        per_id: dict[str, Font] = {}
        for t in self._taules.values():
            f = per_id.setdefault(t.font.id, t.font.model_copy(update={"taules": []}))
            f.taules.append(t.nom)
        return list(per_id.values())

    def taules(self) -> list[str]:
        return list(self._taules)
