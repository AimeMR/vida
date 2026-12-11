"""Traducción de errores a `{"error": {"codi", "missatge"}}` con el mensaje en catalán."""

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

from vida.adapters.inbound.http.limit import LimitPeticionsSuperat


def error_json(
    status: int, codi: str, missatge: str, consulta_id: str | None = None
) -> JSONResponse:
    return JSONResponse(
        status_code=status,
        content={"error": {"codi": codi, "missatge": missatge, "consulta_id": consulta_id}},
    )


async def _limit_peticions(request: Request, exc: Exception) -> JSONResponse:
    return error_json(
        429,
        "LIMIT_PETICIONS",
        "Has fet massa peticions en poc temps. Espera un moment i torna-ho a provar.",
    )


def registrar_errors(app: FastAPI) -> None:
    app.add_exception_handler(LimitPeticionsSuperat, _limit_peticions)
