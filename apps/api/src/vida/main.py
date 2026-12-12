"""Punt d'entrada: munta FastAPI amb CORS, límit de peticions i els routers."""

import logging

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from vida import __version__
from vida.adapters.inbound.http import api_router
from vida.adapters.inbound.http.errors import registrar_errors
from vida.adapters.inbound.http.limit import crear_limit
from vida.adapters.inbound.http.salut import EstatModel, EstatSistema
from vida.bootstrap import construir
from vida.settings import MODELS_PER_PORT, Settings, get_settings

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")


def _estat_sistema(settings: Settings) -> EstatSistema:
    fakes = settings.ports_en_fake()
    models: dict[str, EstatModel] = {}
    for port, noms in MODELS_PER_PORT.items():
        for nom in noms:
            # Fins que hi hagi sondeig real (P4): un model en fake o amb clau compta com a "ok".
            models[nom] = "ok" if port in fakes or settings.te_clau_aina() else "caigut"
    return EstatSistema(versio=__version__, fakes=fakes, models=models)


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or get_settings()
    app = FastAPI(
        title="VIDA API",
        version=__version__,
        docs_url="/api/v1/docs",
        openapi_url="/api/v1/openapi.json",
    )

    app.state.limit_peticions = crear_limit(settings.rate_limit)
    app.state.salut = _estat_sistema(settings)
    app.state.casos = construir(settings)

    app.add_middleware(
        CORSMiddleware,
        allow_origins=[settings.cors_origin],
        allow_methods=["*"],
        allow_headers=["*"],
    )
    registrar_errors(app)
    app.include_router(api_router)
    return app


app = create_app()
