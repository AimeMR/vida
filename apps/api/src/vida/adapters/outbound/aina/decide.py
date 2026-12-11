"""DecisioPort con catdecide-1 por httpx (`/systemone`) (Gerard, P4-2). Esqueleto de P1."""

from dataclasses import dataclass

from vida.domain.errors import NoImplementat
from vida.domain.models import Comanda, Intencio


@dataclass
class AinaDecisio:
    base_url: str
    api_key: str

    async def classificar(self, text: str) -> Intencio:
        raise NoImplementat

    async def comanda(self, text: str) -> Comanda:
        raise NoImplementat
