"""Bucle del agente SQL (Gerard, P4-3). Esqueleto creado en P1.

Máximo 4 iteraciones; tras 2 fallos seguidos, `respatller=True` (alia-40b).
Toda SQL pasa por `GuardaSQLPort` antes de `ConsultaDadesPort`.
"""

from pydantic import BaseModel

from vida.application.ports import (
    AgentLLMPort,
    CatalegPort,
    ConsultaDadesPort,
    GuardaSQLPort,
)
from vida.domain.errors import SenseDades
from vida.domain.models import MissatgeAgent, Resultat

MAX_ITERACIONS = 4


class ResultatAgent(BaseModel):
    resultat: Resultat
    sql: str
    model: str
    iteracions: int


async def executar_agent(
    pregunta: str,
    historial: list[MissatgeAgent],
    llm: AgentLLMPort,
    cataleg: CatalegPort,
    guarda: GuardaSQLPort,
    consulta: ConsultaDadesPort,
    consulta_id: str,
) -> ResultatAgent:
    """Esqueleto: ejecuta la primera `executa_sql` que pida el LLM. P4-3 hace el bucle real."""
    pas = await llm.generar_sql(pregunta, cataleg.resum(), historial)
    for crida in pas.crides:
        if crida.nom == "executa_sql":
            sql = guarda.validar(crida.arguments["sql"], consulta_id)
            resultat = await consulta.executar(sql)
            return ResultatAgent(resultat=resultat, sql=sql.sql, model=pas.model, iteracions=1)
    raise SenseDades(consulta_id=consulta_id)
