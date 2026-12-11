"""Fake de DecisioPort: siempre `dades` (Gerard)."""

from vida.domain.models import Comanda, Intencio


class FakeDecisio:
    async def classificar(self, text: str) -> Intencio:
        return "dades"

    async def comanda(self, text: str) -> Comanda:
        return Comanda(accio="desconeguda")
