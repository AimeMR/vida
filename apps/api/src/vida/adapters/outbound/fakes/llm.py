"""Fake de AgentLLMPort: devuelve SQL, síntesis y propuestas del fixture (Gerard)."""

from vida.adapters.outbound.fakes._fixtures import resposta_fixture
from vida.domain.models import (
    Aclariment,
    Camp,
    ChartSpec,
    CodificacioProposta,
    CridaEina,
    Fet,
    Fila,
    MissatgeAgent,
    NivellSQL,
    PasAgent,
    PropostaVisualitzacio,
    Redaccio,
    RespostaSqlDirecta,
    SintesiResposta,
    TipusGrafic,
)


def _spec_a_proposta(spec: ChartSpec) -> PropostaVisualitzacio:
    return PropostaVisualitzacio(
        tipus=spec.tipus,
        titol=spec.titol,
        subtitol=spec.subtitol,
        puntuacio=spec.puntuacio,
        motiu=spec.motiu,
        codificacio=CodificacioProposta(
            x=spec.codificacio.x.camp if spec.codificacio.x else None,
            y=[c.camp for c in spec.codificacio.y],
            serie=spec.codificacio.serie.camp if spec.codificacio.serie else None,
            mida=spec.codificacio.mida.camp if spec.codificacio.mida else None,
            jerarquia=[c.camp for c in spec.codificacio.jerarquia],
        ),
        opcions=spec.opcions,
    )


class FakeLLM:
    async def generar_sql_directa(
        self,
        pregunta: str,
        esquema: str,
        historial: list[MissatgeAgent],
    ) -> RespostaSqlDirecta:
        r = resposta_fixture()
        assert r.consulta is not None
        return RespostaSqlDirecta(estat="sql", sql=r.consulta.sql)

    async def generar_sql(
        self,
        pregunta: str,
        esquema: str,
        historial: list[MissatgeAgent],
        nivell: NivellSQL = "estandard",
    ) -> PasAgent:
        r = resposta_fixture()
        assert r.consulta is not None
        if any(m.rol == "tool" for m in historial):
            return PasAgent(text="Fet.", model="fake")
        crida = CridaEina(id="crida_1", nom="executa_sql", arguments={"sql": r.consulta.sql})
        return PasAgent(crides=[crida], model="fake")

    async def sintetitzar_resposta(
        self,
        pregunta: str,
        sql: str | None,
        esquema_resultat: list[Camp],
        fets: list[Fet],
        mostra: list[Fila],
        tipus_preferit: TipusGrafic | None = None,
    ) -> SintesiResposta:
        r = resposta_fixture()
        propostes: list[PropostaVisualitzacio] = []
        if r.visualitzacio is not None:
            propostes.append(_spec_a_proposta(r.visualitzacio.principal))
            propostes.extend(_spec_a_proposta(alt) for alt in r.visualitzacio.alternatives)
        return SintesiResposta(
            text_resposta=r.text_resposta,
            explicacio=r.consulta.explicacio if r.consulta else None,
            frases_veu=[
                "Terrassa i Sabadell encapçalen la llista.",
                "Totes dues superen els dos-cents mil habitants.",
            ],
            visualitzacions=propostes,
        )

    async def aclarir(self, pregunta: str, cobertura: str) -> Aclariment:
        aclariment = resposta_fixture("resposta_aclariment.json").aclariment
        assert aclariment is not None
        return aclariment

    async def resumir(self, fets: list[Fet]) -> str:
        return "Resum de mostra generat pel fake (Dades de mostra)."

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
