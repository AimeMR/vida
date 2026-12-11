"""Parquet con Polars (Aimé, P12). También lo usa `converses/sqlite.py` para el Parquet temporal."""

from pathlib import Path

import polars as pl

from vida.domain.models import Resposta, Resultat, TipusCamp, Valor

POLARS: dict[TipusCamp, type[pl.DataType]] = {
    "text": pl.String,
    "codi_geo": pl.String,
    "data": pl.String,
    "enter": pl.Int64,
    "any": pl.Int64,
    "decimal": pl.Float64,
    "percentatge": pl.Float64,
}


def _a_columna(valor: Valor, tipus: TipusCamp) -> Valor:
    """Ajusta un valor al tipo de su columna para que Polars no falle al construir."""
    if valor is None:
        return None
    dtype = POLARS[tipus]
    if dtype is pl.String:
        return str(valor)
    if isinstance(valor, bool):
        return int(valor)
    if dtype is pl.Int64:
        if isinstance(valor, float) and valor.is_integer():
            return int(valor)
        return valor if isinstance(valor, int) else None
    return float(valor) if isinstance(valor, (int, float)) else None


def escriure_parquet(resultat: Resultat, desti: Path) -> None:
    """Escribe en `desti` de forma atómica (fichero temporal + replace)."""
    schema = {c.camp: POLARS[c.tipus] for c in resultat.columnes}
    dades = {
        c.camp: [_a_columna(f.get(c.camp), c.tipus) for f in resultat.files]
        for c in resultat.columnes
    }
    tmp = desti.with_suffix(desti.suffix + ".tmp")
    pl.DataFrame(dades, schema=schema).write_parquet(tmp)
    tmp.replace(desti)


class ParquetExporter:
    def escriure(
        self, resultat: Resultat, titol: str, desti: Path, resposta: Resposta | None
    ) -> None:
        escriure_parquet(resultat, desti)
