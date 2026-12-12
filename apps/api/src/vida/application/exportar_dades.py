"""Exportar el resultat desat d'una consulta (Aimé, P12). No repeteix mai la consulta."""

from dataclasses import dataclass
from pathlib import Path
from typing import Any

from vida.application.ports import ConversesPort, ExportadorPort, FitxersPort
from vida.domain.errors import NoImplementat, NoTrobat
from vida.domain.models import FormatExport


@dataclass
class ExportarDades:
    exportador: ExportadorPort
    fitxers: FitxersPort
    converses: ConversesPort

    async def consulta(self, consulta_id: str, format: FormatExport) -> Path:
        """El `Resultat` desat (Parquet) + la `Resposta` (SQLite) → fitxer."""
        resultat = await self.converses.resultat(consulta_id)
        try:
            resposta = await self.converses.resposta(consulta_id)
        except NoTrobat:
            resposta = None
        titol = "Dades de VIDA"
        if resposta is not None:
            vis = resposta.visualitzacio
            titol = vis.principal.titol if vis else resposta.pregunta
        return await self.exportador.exportar(resultat, format, titol, resposta)

    async def conversa(self, conversa_id: str) -> Path:
        """Excel amb un full per consulta (Extra)."""
        raise NoImplementat

    def pbids(self, url_csv: str) -> dict[str, Any]:
        """Fitxer `.pbids` de Power BI que apunta a `dades.csv` (Extra)."""
        return {
            "version": "0.1",
            "connections": [
                {"details": {"protocol": "http", "address": {"url": url_csv}}, "mode": "Import"}
            ],
        }
