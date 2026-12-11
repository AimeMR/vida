"""Ingesta de datos abiertos a DuckDB + catálogo YAML (Aimé, P3-1).

La descarga y la limpieza con Polars viven en `adapters/inbound/cli/ingest.py`; aquí solo
la orquestación cuando haga falta. Esqueleto de P1.
"""

from vida.domain.errors import NoImplementat


class IngerirDataset:
    def executar(self, dataset: str) -> None:
        raise NoImplementat
