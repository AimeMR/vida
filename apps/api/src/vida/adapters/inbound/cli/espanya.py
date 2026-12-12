"""Datos de España del INE (A19, `docs/21-datos-ine.md`): territorio, padrón y renta.

Códigos INE como texto: municipio con 5 dígitos (`"08019"`), provincia y CCAA con 2. Son los
mismos que llevan las geometrías de `apps/web/public/geo/espanya-*.topo.json`, y los nombres
de provincia y CCAA son también los de esas geometrías.
"""

import io
from pathlib import Path

import polars as pl

from vida.adapters.inbound.cli.fonts import ruta_csv

# codi INE de provincia → (nom, codi de CCAA)
PROVINCIES: dict[str, tuple[str, str]] = {
    "01": ("Araba/Álava", "16"),
    "02": ("Albacete", "08"),
    "03": ("Alacant/Alicante", "10"),
    "04": ("Almería", "01"),
    "05": ("Ávila", "07"),
    "06": ("Badajoz", "11"),
    "07": ("Illes Balears", "04"),
    "08": ("Barcelona", "09"),
    "09": ("Burgos", "07"),
    "10": ("Cáceres", "11"),
    "11": ("Cádiz", "01"),
    "12": ("Castelló/Castellón", "10"),
    "13": ("Ciudad Real", "08"),
    "14": ("Córdoba", "01"),
    "15": ("A Coruña", "12"),
    "16": ("Cuenca", "08"),
    "17": ("Girona", "09"),
    "18": ("Granada", "01"),
    "19": ("Guadalajara", "08"),
    "20": ("Gipuzkoa", "16"),
    "21": ("Huelva", "01"),
    "22": ("Huesca", "02"),
    "23": ("Jaén", "01"),
    "24": ("León", "07"),
    "25": ("Lleida", "09"),
    "26": ("La Rioja", "17"),
    "27": ("Lugo", "12"),
    "28": ("Madrid", "13"),
    "29": ("Málaga", "01"),
    "30": ("Murcia", "14"),
    "31": ("Navarra", "15"),
    "32": ("Ourense", "12"),
    "33": ("Asturias", "03"),
    "34": ("Palencia", "07"),
    "35": ("Las Palmas", "05"),
    "36": ("Pontevedra", "12"),
    "37": ("Salamanca", "07"),
    "38": ("Santa Cruz de Tenerife", "05"),
    "39": ("Cantabria", "06"),
    "40": ("Segovia", "07"),
    "41": ("Sevilla", "01"),
    "42": ("Soria", "07"),
    "43": ("Tarragona", "09"),
    "44": ("Teruel", "02"),
    "45": ("Toledo", "08"),
    "46": ("València/Valencia", "10"),
    "47": ("Valladolid", "07"),
    "48": ("Bizkaia", "16"),
    "49": ("Zamora", "07"),
    "50": ("Zaragoza", "02"),
    "51": ("Ceuta", "18"),
    "52": ("Melilla", "19"),
}

CCAA: dict[str, str] = {
    "01": "Andalucía",
    "02": "Aragón",
    "03": "Principado de Asturias",
    "04": "Illes Balears",
    "05": "Canarias",
    "06": "Cantabria",
    "07": "Castilla y León",
    "08": "Castilla-La Mancha",
    "09": "Catalunya",
    "10": "Comunitat Valenciana",
    "11": "Extremadura",
    "12": "Galicia",
    "13": "Comunidad de Madrid",
    "14": "Región de Murcia",
    "15": "Comunidad Foral de Navarra",
    "16": "País Vasco/Euskadi",
    "17": "La Rioja",
    "18": "Ceuta",
    "19": "Melilla",
}

# Nombres tal como vienen en el CSV de renta del INE (tabla 53689) → código
_PROVINCIA_INE: dict[str, str] = {
    "Alicante/Alacant": "03",
    "Balears, Illes": "07",
    "Castellón/Castelló": "12",
    "Coruña, A": "15",
    "Rioja, La": "26",
    "Palmas, Las": "35",
    "Valencia/València": "46",
} | {nom: codi for codi, (nom, _) in PROVINCIES.items()}

_CCAA_INE: dict[str, str] = {
    "Asturias, Principado de": "03",
    "Balears, Illes": "04",
    "Castilla - La Mancha": "08",
    "Cataluña": "09",
    "Madrid, Comunidad de": "13",
    "Murcia, Región de": "14",
    "Navarra, Comunidad Foral de": "15",
    "País Vasco": "16",
    "Rioja, La": "17",
} | {nom: codi for codi, nom in CCAA.items()}

_INDICADORS_RENDA: dict[str, str] = {
    "Renta neta media por persona": "renda_neta_persona",
    "Renta neta media por hogar": "renda_neta_llar",
    "Media de la renta por unidad de consumo": "renda_mitjana_uc",
    "Mediana de la renta por unidad de consumo": "renda_mediana_uc",
    "Renta bruta media por persona": "renda_bruta_persona",
    "Renta bruta media por hogar": "renda_bruta_llar",
}

COLS_TERRITORI = ["codi_municipi", "municipi", "codi_provincia", "provincia", "codi_ccaa", "ccaa"]


def _csv(raw: Path, nom: str) -> pl.DataFrame:
    """Lee el CSV del INE tal como lo guarde la descarga o un navegador.

    Acepta la marca BOM y cualquier final de línea (`\n`, `\r\n` o `\r\r\n`).
    """
    text = ruta_csv(raw, nom).read_bytes().decode("utf-8-sig")
    linies = (linia.rstrip("\r") for linia in text.split("\n"))
    net = "\n".join(linia for linia in linies if linia)
    return pl.read_csv(io.BytesIO(net.encode("utf-8")), separator=";", infer_schema=False)


def _numero(col: str) -> pl.Expr:
    """`1.731.649` → 1731649 · `14.781,0` → 14781.0 (miles con punto, decimales con coma)."""
    return (
        pl.col(col).str.strip_chars().str.replace_all(".", "", literal=True).str.replace(",", ".")
    )


def _amb_provincia_i_ccaa(df: pl.DataFrame) -> pl.DataFrame:
    prov = pl.DataFrame(
        {
            "codi_provincia": list(PROVINCIES),
            "provincia": [nom for nom, _ in PROVINCIES.values()],
            "codi_ccaa": [ccaa for _, ccaa in PROVINCIES.values()],
        }
    ).with_columns(pl.col("codi_ccaa").replace_strict(CCAA).alias("ccaa"))
    return df.join(prov, on="codi_provincia", how="inner")


def _padro_net(raw: Path) -> pl.DataFrame:
    """Padrón en largo: periodo, código y nombre del municipio, sexo y población (sin vacíos)."""
    return (
        _csv(raw, "ine_padro")
        .filter(pl.col("Total").str.strip_chars().is_in(["", ".", ".."]).not_())
        .select(
            pl.col("Periodo").cast(pl.Int32).alias("periode"),
            pl.col("Municipios").str.slice(0, 5).alias("codi_municipi"),
            pl.col("Municipios").str.slice(6).str.strip_chars().alias("municipi"),
            pl.col("Sexo").alias("sexe"),
            _numero("Total").cast(pl.Int64).alias("valor"),
        )
    )


def dim_territori_espanya(raw: Path) -> pl.DataFrame:
    """Municipios vivos en el último año del padrón, con provincia y CCAA."""
    padro = _padro_net(raw)
    ultim = padro.get_column("periode").max()
    df = (
        padro.filter((pl.col("periode") == ultim) & (pl.col("sexe") == "Total"))
        .select("codi_municipi", "municipi")
        .unique("codi_municipi")
        .with_columns(pl.col("codi_municipi").str.slice(0, 2).alias("codi_provincia"))
    )
    return _amb_provincia_i_ccaa(df).select(COLS_TERRITORI).sort("codi_municipi")


def poblacio_municipis_espanya(raw: Path, dim: pl.DataFrame) -> pl.DataFrame:
    df = (
        _padro_net(raw)
        .drop("municipi")
        .pivot(on="sexe", index=["periode", "codi_municipi"], values="valor")
        .rename({"Total": "poblacio", "Hombres": "homes", "Mujeres": "dones"})
    )
    return (
        df.join(dim, on="codi_municipi", how="inner")
        .select("periode", *COLS_TERRITORI, "poblacio", "homes", "dones")
        .sort("periode", "codi_municipi")
    )


def _renda(raw: Path) -> pl.DataFrame:
    df = _csv(raw, "ine_renda")
    ccaa, prov, illa, indicador = df.columns[1:5]
    return df.select(
        pl.col(ccaa).fill_null("").alias("nom_ccaa"),
        pl.col(prov).fill_null("").alias("nom_provincia"),
        pl.col(illa).fill_null("").alias("illa"),
        pl.col(indicador).replace_strict(_INDICADORS_RENDA).alias("indicador"),
        pl.col("Periodo").cast(pl.Int32).alias("periode"),
        _numero("Total").cast(pl.Float64, strict=False).alias("valor"),
    ).filter(pl.col("illa") == "")


def _pivot_renda(df: pl.DataFrame, index: list[str]) -> pl.DataFrame:
    return df.pivot(on="indicador", index=index, values="valor").select(
        *index, *_INDICADORS_RENDA.values()
    )


def renda_provincies_espanya(raw: Path) -> pl.DataFrame:
    df = (
        _renda(raw)
        .filter(pl.col("nom_provincia") != "")
        .with_columns(
            pl.col("nom_provincia").replace_strict(_PROVINCIA_INE).alias("codi_provincia")
        )
    )
    return (
        _amb_provincia_i_ccaa(_pivot_renda(df, ["periode", "codi_provincia"]))
        .select(
            "periode",
            "codi_provincia",
            "provincia",
            "codi_ccaa",
            "ccaa",
            *_INDICADORS_RENDA.values(),
        )
        .sort("periode", "codi_provincia")
    )


def renda_ccaa_espanya(raw: Path) -> pl.DataFrame:
    df = (
        _renda(raw)
        .filter((pl.col("nom_ccaa") != "") & (pl.col("nom_provincia") == ""))
        .with_columns(pl.col("nom_ccaa").replace_strict(_CCAA_INE).alias("codi_ccaa"))
    )
    return (
        _pivot_renda(df, ["periode", "codi_ccaa"])
        .with_columns(pl.col("codi_ccaa").replace_strict(CCAA).alias("ccaa"))
        .select("periode", "codi_ccaa", "ccaa", *_INDICADORS_RENDA.values())
        .sort("periode", "codi_ccaa")
    )
