"""Injecció dels casos d'ús als routers (`bootstrap.py` els deixa a `app.state`)."""

from typing import Annotated

from fastapi import Depends, Request

from vida.application.casos_us import CasosUs


def _casos(request: Request) -> CasosUs:
    casos: CasosUs = request.app.state.casos
    return casos


Casos = Annotated[CasosUs, Depends(_casos)]
