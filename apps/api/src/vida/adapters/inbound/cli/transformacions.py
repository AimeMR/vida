"""Limpieza con Polars: tipos, códigos con ceros y nombres de `dim_territori` (P3-1).

Todas las tablas de hechos llevan `codi_municipi` (6 dígitos Idescat) y `codi_comarca`
(2 dígitos) que existen en `dim_territori`. La columna del año se llama `periode`
(`any` es palabra reservada en DuckDB).
"""

import itertools
from pathlib import Path
from typing import Any

import polars as pl

from vida.adapters.inbound.cli.fonts import llegir

PROVINCIES = {"08": "Barcelona", "17": "Girona", "25": "Lleida", "43": "Tarragona"}

# Artículos que Idescat e INE ponen detrás («Hospitalet de Llobregat, l'», «Rozas de Madrid,
# Las», «Vila Joiosa, la/Villajoyosa»). Solo se mueven estos: «Saus, Camallera i Llampaies»
# es un nombre con coma y se queda igual.
_ARTICLES = "l'|la|el|les|els|es|sa|ses|los|las|a|o|as|os"
_RE_ARTICLE_DARRERE = rf"(?i)^(.+), ({_ARTICLES})(/.*)?$"


def nom_natural(columna: str) -> pl.Expr:
    """«Hospitalet de Llobregat, l'» → «L'Hospitalet de Llobregat» (F4 de G13).

    El usuario y el agente escriben el nombre con el artículo delante; con el artículo
    detrás, `WHERE municipi = 'L''Hospitalet de Llobregat'` daba 0 filas.
    """
    c = pl.col(columna)
    nom = c.str.extract(_RE_ARTICLE_DARRERE, 1)
    article = c.str.extract(_RE_ARTICLE_DARRERE, 2)
    resta = c.str.extract(_RE_ARTICLE_DARRERE, 3).fill_null("")
    inicial = article.str.slice(0, 1).str.to_uppercase() + article.str.slice(1).str.to_lowercase()
    separador = pl.when(article.str.ends_with("'")).then(pl.lit("")).otherwise(pl.lit(" "))
    return (
        pl.when(nom.is_not_null())
        .then(inicial + separador + nom + resta)
        .otherwise(c)
        .alias(columna)
    )


COLS_TERRITORI = ["codi_municipi", "municipi", "codi_comarca", "comarca"]


def dim_territori(raw: Path) -> pl.DataFrame:
    df = pl.DataFrame(llegir(raw, "municipis"), infer_schema_length=None)
    return (
        df.filter(
            ~pl.col("codi_comarca").is_in(["98", "99"]) & (pl.col("codi").str.len_chars() == 6)
        )
        .select(
            pl.col("codi").alias("codi_municipi"),
            pl.col("nom").alias("municipi"),
            pl.col("codi_comarca"),
            pl.col("nom_comarca").alias("comarca"),
            pl.col("codi").str.slice(0, 2).alias("codi_provincia"),
            pl.col("codi").str.slice(0, 2).replace_strict(PROVINCIES).alias("provincia"),
            pl.col("latitud").cast(pl.Float64),
            pl.col("longitud").cast(pl.Float64),
        )
        .unique("codi_municipi")
        .sort("codi_municipi")
    )


def _amb_territori(df: pl.DataFrame, dim: pl.DataFrame) -> pl.DataFrame:
    """Añade nombres y comarca desde `dim_territori`; descarta códigos que no existen."""
    return df.join(dim.select(COLS_TERRITORI), on="codi_municipi", how="inner")


def _sense_anys_repetits(df: pl.DataFrame, llindar: float = 0.9) -> pl.DataFrame:
    """Descarta los años que la fuente publica copiando el anterior (pasa con 2018 y 2026)."""
    anterior = df.select(
        (pl.col("periode") + 1).alias("periode"), "codi_municipi", pl.col("poblacio").alias("ant")
    )
    repetits = (
        df.join(anterior, on=["periode", "codi_municipi"], how="left")
        .group_by("periode")
        .agg((pl.col("poblacio") == pl.col("ant")).mean().alias("iguals"))
        .filter(pl.col("iguals") > llindar)
        .get_column("periode")
    )
    return df.filter(~pl.col("periode").is_in(repetits.implode()))


def poblacio_municipis(raw: Path, dim: pl.DataFrame) -> pl.DataFrame:
    df = pl.DataFrame(llegir(raw, "padro"), infer_schema_length=None).select(
        pl.col("any").cast(pl.Int32).alias("periode"),
        pl.col("codi_ens").str.zfill(10).str.slice(0, 6).alias("codi_municipi"),
        pl.col("total").cast(pl.Int64).alias("poblacio"),
        pl.col("homes").cast(pl.Int64),
        pl.col("dones").cast(pl.Int64),
    )
    return (
        _amb_territori(_sense_anys_repetits(df), dim)
        .select("periode", *COLS_TERRITORI, "poblacio", "homes", "dones")
        .sort("periode", "codi_municipi")
    )


def piramide_edats(raw: Path, dim: pl.DataFrame) -> pl.DataFrame:
    df = pl.DataFrame(llegir(raw, "piramide"), infer_schema_length=None).select(
        pl.col("any").cast(pl.Int32).alias("periode"),
        pl.col("codi_municipi").str.zfill(5).alias("codi_ine"),
        pl.col("genere").replace_strict({"Home": "Homes", "Dona": "Dones"}).alias("sexe"),
        pl.col("edat").cast(pl.Int32),
        pl.col("poblacio_oficial").cast(pl.Int64).alias("poblacio"),
    )
    claus = dim.select(pl.col("codi_municipi").str.slice(0, 5).alias("codi_ine"), "codi_municipi")
    inici = (pl.col("edat") // 5 * 5).clip(upper_bound=85)
    df = (
        df.join(claus, on="codi_ine", how="inner")
        .drop("codi_ine")
        .with_columns(
            inici.alias("edat_inici_grup"),
            pl.when(inici == 85)
            .then(pl.lit("85 i més"))
            .otherwise(inici.cast(pl.String) + "-" + (inici + 4).cast(pl.String))
            .alias("grup_edat"),
        )
    )
    return (
        _amb_territori(df, dim)
        .select(
            "periode", *COLS_TERRITORI, "sexe", "edat", "grup_edat", "edat_inici_grup", "poblacio"
        )
        .sort("codi_municipi", "sexe", "edat")
    )


def atur_municipis(raw: Path, dim: pl.DataFrame) -> pl.DataFrame:
    df = (
        pl.DataFrame(llegir(raw, "indicadors"), infer_schema_length=None)
        .filter(pl.col("codi_municipi").is_not_null())
        .select(
            pl.col("any").cast(pl.Int32).alias("periode"),
            pl.col("codi_municipi"),
            pl.col("_19_socioeco_tar").cast(pl.Float64).round(2).alias("taxa_atur"),
            pl.col("_01_pob_total").cast(pl.Int64).alias("poblacio"),
        )
    )
    return (
        _amb_territori(df, dim)
        .select("periode", *COLS_TERRITORI, "taxa_atur", "poblacio")
        .sort("periode", "codi_municipi")
    )


def _jsonstat_files(bloc: dict[str, Any]) -> list[dict[str, Any]]:
    """Aplana un dataset JSON-stat (valores en orden de fila según `id`)."""
    dims: list[str] = bloc["id"]
    index = [bloc["dimension"][d]["category"]["index"] for d in dims]
    valors = bloc["value"]
    if isinstance(valors, dict):
        valors = [valors.get(str(i)) for i in range(len(list(itertools.product(*index))))]
    return [
        dict(zip(dims, claus, strict=True)) | {"valor": v}
        for claus, v in zip(itertools.product(*index), valors, strict=True)
    ]


def renda_municipis(raw: Path, dim: pl.DataFrame) -> pl.DataFrame:
    files = [f for bloc in llegir(raw, "renda") for f in _jsonstat_files(bloc)]
    df = (
        pl.DataFrame(files, infer_schema_length=None)
        .pivot(on="INDICATOR", index=["YEAR", "MUN"], values="valor")
        .select(
            pl.col("YEAR").cast(pl.Int32).alias("periode"),
            pl.col("MUN").alias("codi_municipi"),
            pl.col("VALUE_EK").cast(pl.Float64).alias("rfdb_milers_eur"),
            pl.col("PER_CAPITA_EUR").cast(pl.Float64).alias("rfdb_per_habitant"),
            pl.col("PER_CAPITA_INDEX").cast(pl.Float64).alias("index_rfdb"),
        )
    )
    return (
        _amb_territori(df, dim)
        .select("periode", *COLS_TERRITORI, "rfdb_milers_eur", "rfdb_per_habitant", "index_rfdb")
        .sort("periode", "codi_municipi")
    )
