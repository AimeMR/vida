"""Descàrregues: exportació, CSV per a Power BI, .pbids i Excel de la conversa (Aimé)."""

from typing import Any, Literal

from fastapi import APIRouter, Request
from fastapi.responses import FileResponse

from vida.adapters.inbound.http.dependencies import Casos
from vida.domain.models import FormatExport

router = APIRouter(tags=["export"])

MIME: dict[str, str] = {
    "xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "csv": "text/csv; charset=utf-8",
    "parquet": "application/vnd.apache.parquet",
}


@router.get("/consultes/{consulta_id}/export", operation_id="exportarConsulta")
async def exportar_consulta(consulta_id: str, format: FormatExport, casos: Casos) -> FileResponse:
    path = await casos.exportar.consulta(consulta_id, format)
    return FileResponse(path, media_type=MIME[format], filename=f"vida_{consulta_id}.{format}")


@router.get("/consultes/{consulta_id}/dades.csv", operation_id="dadesCsvPowerBi")
async def dades_csv(consulta_id: str, casos: Casos) -> FileResponse:
    path = await casos.exportar.consulta(consulta_id, "csv")
    return FileResponse(path, media_type=MIME["csv"], filename=f"vida_{consulta_id}.csv")


@router.get("/consultes/{consulta_id}/powerbi.pbids", operation_id="powerBiPbids")
async def powerbi_pbids(consulta_id: str, request: Request, casos: Casos) -> dict[str, Any]:
    url = str(request.url_for("dades_csv", consulta_id=consulta_id))
    return casos.exportar.pbids(url)


@router.get("/converses/{conversa_id}/export", operation_id="exportarConversa")
async def exportar_conversa(
    conversa_id: str, format: Literal["xlsx"], casos: Casos
) -> FileResponse:
    path = await casos.exportar.conversa(conversa_id)
    return FileResponse(path, media_type=MIME["xlsx"], filename=f"vida_{conversa_id}.xlsx")
