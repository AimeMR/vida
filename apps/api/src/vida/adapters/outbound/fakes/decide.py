"""Fake de DecisioPort: siempre `dades` y complejidad `estandard` (Gerard)."""

from vida.domain.models import Comanda, NivellSQL, TornPrevi, TriatgeConsulta


class FakeDecisio:
    async def triar(
        self,
        pregunta: str,
        resum_cobertura: str,
        torn_previ: TornPrevi | None = None,
    ) -> TriatgeConsulta:
        return TriatgeConsulta(
            intencio="dades",
            confianca=0.99,
            decidit=True,
            nomes_explicacio_previa=False,
            decidit_explicacio=False,
        )

    async def puntuar_complexitat(
        self,
        pregunta: str,
        taules: str,
        historial_sql: list[str],
    ) -> NivellSQL:
        return "estandard"

    async def comanda(self, text: str) -> Comanda:
        return Comanda(accio="desconeguda")

    async def classificar(self, text: str) -> str:
        return "dades"
