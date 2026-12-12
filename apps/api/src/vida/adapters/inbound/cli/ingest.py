"""CLI de ingesta: `uv run vida-ingest todo` (Aimé, P3-1).

descarga (data/raw/) → Polars → data/vida.duckdb (tablas + vistas de data/sql/vistes.sql)
→ comprobación contra data/catalog/*.yaml.
"""

import logging
import os
import tempfile
from collections.abc import Callable
from pathlib import Path

import duckdb
import polars as pl
import typer
import yaml

from vida.adapters.inbound.cli import espanya, fonts, transformacions
from vida.application.ingerir_dataset import validar_cataleg
from vida.domain.models import TaulaCataleg
from vida.settings import get_settings

app = typer.Typer(help="Ingesta de dades obertes a data/vida.duckdb", no_args_is_help=True)
log = logging.getLogger("vida.ingest")

Transformacio = Callable[[Path, pl.DataFrame], pl.DataFrame]
TAULES: dict[str, Transformacio] = {
    "poblacio_municipis": transformacions.poblacio_municipis,
    "piramide_edats": transformacions.piramide_edats,
    "atur_municipis": transformacions.atur_municipis,
    "renda_municipis": transformacions.renda_municipis,
}


# España (A19, docs/21): sin `dim_territori` de Catalunya; con la suya propia.
TAULES_ESPANYA: dict[str, Callable[[Path], pl.DataFrame]] = {
    "renda_provincies_espanya": espanya.renda_provincies_espanya,
    "renda_ccaa_espanya": espanya.renda_ccaa_espanya,
}


def _rutes() -> tuple[Path, Path, Path, Path]:
    s = get_settings()
    db = s.duckdb_path.resolve()
    data = s.catalog_dir.parent
    return db, data / "raw", s.catalog_dir, data / "sql" / "vistes.sql"


def _crear_taula(conn: duckdb.DuckDBPyConnection, nom: str, df: pl.DataFrame, tmp: Path) -> None:
    """Polars → Parquet → DuckDB (así no hace falta pyarrow). Nombres de municipio naturales."""
    if "municipi" in df.columns:
        df = df.with_columns(transformacions.nom_natural("municipi"))
    parquet = tmp / f"{nom}.parquet"
    df.write_parquet(parquet)
    conn.execute(f"CREATE TABLE {nom} AS SELECT * FROM read_parquet('{parquet.as_posix()}')")
    log.info("%s: %d files", nom, df.height)


def _carregar(db: Path, raw: Path, vistes: Path) -> None:
    dim = transformacions.dim_territori(raw)
    temporal = db.with_suffix(".duckdb.tmp")
    temporal.unlink(missing_ok=True)
    with tempfile.TemporaryDirectory() as tmp, duckdb.connect(str(temporal)) as conn:
        _crear_taula(conn, "dim_territori", dim, Path(tmp))
        for nom, transformar in TAULES.items():
            _crear_taula(conn, nom, transformar(raw, dim), Path(tmp))
        dim_esp = espanya.dim_territori_espanya(raw)
        _crear_taula(conn, "dim_territori_espanya", dim_esp, Path(tmp))
        poblacio_esp = espanya.poblacio_municipis_espanya(raw, dim_esp)
        _crear_taula(conn, "poblacio_municipis_espanya", poblacio_esp, Path(tmp))
        for nom, llegir_taula in TAULES_ESPANYA.items():
            _crear_taula(conn, nom, llegir_taula(raw), Path(tmp))
        conn.execute(vistes.read_text(encoding="utf-8"))
    try:
        os.replace(temporal, db)
    except PermissionError:
        log.error("No puc substituir %s: tanca l'API (la té oberta) i torna-ho a provar.", db)
        raise typer.Exit(code=1) from None
    log.info("Base creada: %s", db)


def _comprovar(db: Path, cataleg_dir: Path) -> bool:
    with duckdb.connect(str(db), read_only=True) as conn:
        files = conn.execute(
            "SELECT table_name, column_name FROM information_schema.columns "
            "WHERE table_schema = 'main'"
        ).fetchall()
    esquema: dict[str, set[str]] = {}
    for taula, columna in files:
        esquema.setdefault(taula, set()).add(columna)
    cataleg: dict[str, TaulaCataleg] = {}
    for fitxer in sorted(cataleg_dir.glob("*.yaml")):
        taula = TaulaCataleg.des_de_yaml(yaml.safe_load(fitxer.read_text(encoding="utf-8")))
        cataleg[taula.nom] = taula
    problemes = validar_cataleg(cataleg, esquema)
    for p in problemes:
        log.warning("Catàleg: %s", p)
    if not problemes:
        log.info("Catàleg i base de dades quadren (%d taules i vistes).", len(esquema))
    return not problemes


@app.callback()
def _inici() -> None:
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")


@app.command()
def todo(
    force: bool = typer.Option(False, help="Torna a descarregar encara que ja hi sigui"),
) -> None:
    """Descarrega, carrega a DuckDB i comprova el catàleg."""
    db, raw, cataleg, vistes = _rutes()
    fonts.descarregar(raw, force)
    _carregar(db, raw, vistes)
    if not _comprovar(db, cataleg):
        raise typer.Exit(code=1)


@app.command()
def descarrega(
    font: str | None = typer.Argument(
        None, help="municipis, padro, piramide, indicadors, renda, ine_padro o ine_renda"
    ),
    force: bool = typer.Option(False, help="Torna a descarregar encara que ja hi sigui"),
) -> None:
    """Només descarrega a data/raw/."""
    fonts.descarregar(_rutes()[1], force, font)


@app.command()
def carrega() -> None:
    """Carrega data/raw/ a DuckDB sense descarregar res."""
    db, raw, cataleg, vistes = _rutes()
    _carregar(db, raw, vistes)
    if not _comprovar(db, cataleg):
        raise typer.Exit(code=1)


@app.command()
def comprova() -> None:
    """Comprova que el catàleg YAML i la base de dades quadren."""
    db, _, cataleg, _ = _rutes()
    if not _comprovar(db, cataleg):
        raise typer.Exit(code=1)
