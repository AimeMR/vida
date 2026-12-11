"""Fake de AgentLLMPort: pide la SQL del fixture y redacta el texto del fixture (Gerard)."""

from vida.adapters.outbound.fakes._fixtures import resposta_fixture
from vida.domain.models import Aclariment, CridaEina, Fet, MissatgeAgent, PasAgent, Redaccio


class FakeLLM:
    async def generar_sql(
        self,
        pregunta: str,
        cataleg: str,
        historial: list[MissatgeAgent],
        respatller: bool = False,
    ) -> PasAgent:
        r = resposta_fixture()
        assert r.consulta is not None
        if any(m.rol == "tool" for m in historial):
            return PasAgent(text="Fet.", model="fake")
        crida = CridaEina(id="crida_1", nom="executa_sql", arguments={"sql": r.consulta.sql})
        return PasAgent(crides=[crida], model="fake")

    async def redactar(self, fets: list[Fet], pregunta: str, sql: str) -> Redaccio:
        r = resposta_fixture()
        return Redaccio(
            text_resposta=r.text_resposta,
            explicacio=r.consulta.explicacio if r.consulta else None,
            frases=[
                "Terrassa i Sabadell encapçalen la llista.",
                "Totes dues superen els dos-cents mil habitants.",
            ],
        )

    async def resumir(self, fets: list[Fet]) -> str:
        return "Resum de mostra generat pel fake (Dades de mostra)."

    async def aclarir(self, pregunta: str, cataleg: str) -> Aclariment:
        aclariment = resposta_fixture("resposta_aclariment.json").aclariment
        assert aclariment is not None
        return aclariment
