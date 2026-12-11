"""Traducción de errores a `{"error": {"codi", "missatge"}}` con el mensaje en catalán.

Es el único sitio que convierte excepciones en respuestas HTTP.
"""

import logging

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from vida.adapters.inbound.http.limit import LimitPeticionsSuperat
from vida.domain.errors import ErrorVida, NoImplementat
from vida.domain.models import CodiError

log = logging.getLogger(__name__)

STATUS: dict[CodiError, int] = {
    "PETICIO_INVALIDA": 400,
    "AUDIO_INVALID": 400,
    "AUDIO_MASSA_LLARG": 413,
    "NO_TROBAT": 404,
    "SQL_BLOQUEJADA": 400,
    "FORA_ABAST": 422,
    "SENSE_DADES": 404,
    "MODEL_NO_DISPONIBLE": 503,
    "TEMPS_ESGOTAT": 504,
    "LIMIT_PETICIONS": 429,
    "ERROR_INTERN": 500,
}


def error_json(
    status: int, codi: CodiError, missatge: str, consulta_id: str | None = None
) -> JSONResponse:
    return JSONResponse(
        status_code=status,
        content={"error": {"codi": codi, "missatge": missatge, "consulta_id": consulta_id}},
    )


async def _error_vida(request: Request, exc: Exception) -> JSONResponse:
    assert isinstance(exc, ErrorVida)
    status = 501 if isinstance(exc, NoImplementat) else STATUS[exc.codi]
    return error_json(status, exc.codi, exc.missatge, exc.consulta_id)


async def _validacio(request: Request, exc: Exception) -> JSONResponse:
    return error_json(
        400, "PETICIO_INVALIDA", "La petició no és vàlida. Revisa les dades enviades."
    )


async def _http(request: Request, exc: Exception) -> JSONResponse:
    """Errores que genera FastAPI/Starlette (ruta inexistente, cuerpo ilegible…)."""
    assert isinstance(exc, StarletteHTTPException)
    if exc.status_code == 404:
        return error_json(404, "NO_TROBAT", "Aquesta adreça no existeix.")
    if exc.status_code < 500:
        return error_json(
            exc.status_code,
            "PETICIO_INVALIDA",
            "La petició no és vàlida. Revisa les dades enviades.",
        )
    return error_json(
        exc.status_code, "ERROR_INTERN", "Hi ha hagut un error intern. Torna-ho a provar."
    )


async def _limit_peticions(request: Request, exc: Exception) -> JSONResponse:
    return error_json(
        429,
        "LIMIT_PETICIONS",
        "Has fet massa peticions en poc temps. Espera un moment i torna-ho a provar.",
    )


async def _inesperat(request: Request, exc: Exception) -> JSONResponse:
    log.exception("Error inesperat a %s", request.url.path)
    return error_json(500, "ERROR_INTERN", "Hi ha hagut un error intern. Torna-ho a provar.")


def registrar_errors(app: FastAPI) -> None:
    app.add_exception_handler(ErrorVida, _error_vida)
    app.add_exception_handler(RequestValidationError, _validacio)
    app.add_exception_handler(StarletteHTTPException, _http)
    app.add_exception_handler(LimitPeticionsSuperat, _limit_peticions)
    app.add_exception_handler(Exception, _inesperat)
