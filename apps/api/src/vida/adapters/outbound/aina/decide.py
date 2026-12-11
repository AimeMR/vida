"""DecisioPort con `catdecide-1` vía `/chat/completions` (Gerard, P4-3). Esqueleto G2."""

from dataclasses import dataclass

from vida.domain.errors import NoImplementat
from vida.domain.models import Comanda, NivellSQL, TornPrevi, TriatgeConsulta


@dataclass
class AinaDecisio:
    base_url: str
    api_key: str

    async def triar(
        self,
        pregunta: str,
        resum_cobertura: str,
        torn_previ: TornPrevi | None = None,
    ) -> TriatgeConsulta:
        raise NoImplementat

    async def puntuar_complexitat(
        self,
        pregunta: str,
        taules: str,
        historial_sql: list[str],
    ) -> NivellSQL:
        raise NoImplementat

    async def comanda(self, text: str) -> Comanda:
        raise NoImplementat

    async def classificar(self, text: str) -> str:
        raise NoImplementat
