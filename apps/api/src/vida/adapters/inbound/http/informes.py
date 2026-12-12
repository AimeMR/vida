"""Informes PDF: crear, consultar l'estat i descarregar (Gerard, P14-2). Esquelet de P1."""

from fastapi import APIRouter
from fastapi.responses import FileResponse

from vida.adapters.inbound.http.dependencies import Casos
from vida.domain.models import EstatInforme, InformeCreat, NouInforme

router = APIRouter(tags=["informes"])


@router.post("/informes", status_code=202, response_model=InformeCreat, operation_id="crearInforme")
async def crear_informe(peticio: NouInforme, casos: Casos) -> InformeCreat:
    return await casos.informe.crear(peticio)


@router.get("/informes/{informe_id}", response_model=EstatInforme, operation_id="getInforme")
async def get_informe(informe_id: str, casos: Casos) -> EstatInforme:
    return await casos.informe.estat(informe_id)


@router.get("/informes/{informe_id}/fitxer", operation_id="descarregarInforme")
async def descarregar_informe(informe_id: str, casos: Casos) -> FileResponse:
    path = await casos.informe.fitxer(informe_id)
    return FileResponse(path, media_type="application/pdf", filename=f"{informe_id}.pdf")
