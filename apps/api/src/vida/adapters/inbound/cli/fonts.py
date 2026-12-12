"""Descarga de los datos abiertos a `data/raw/` (P3-1). Solo se usa offline, con `make ingest`.

Cada fuente se guarda tal cual (JSON o, las del INE, CSV) y no se vuelve a descargar si ya
existe, salvo `--force`. Las fuentes del INE están explicadas en `docs/21-datos-ine.md` (A19).
"""

import json
import logging
import ssl
from collections.abc import Callable
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import httpx

log = logging.getLogger(__name__)

SOCRATA = "https://analisi.transparenciacatalunya.cat/resource/"
IDESCAT_TAULES = "https://api.idescat.cat/taules/v2/"
INE_CSV = "https://www.ine.es/jaxiT3/files/t/es/csv_bdsc/"
PAGINA = 50_000


@dataclass(frozen=True)
class Font:
    nom: str  # fichero en data/raw/<nom>.<extensio>
    descripcio: str
    descarregar: Callable[[httpx.Client], Any]
    extensio: str = "json"  # "csv": `descarregar` devuelve el texto tal cual


def _socrata(client: httpx.Client, dataset: str, **params: str) -> list[dict[str, Any]]:
    files: list[dict[str, Any]] = []
    while True:
        resposta = client.get(
            f"{SOCRATA}{dataset}.json",
            params={**params, "$limit": str(PAGINA), "$offset": str(len(files)), "$order": ":id"},
        )
        resposta.raise_for_status()
        lot: list[dict[str, Any]] = resposta.json()
        files.extend(lot)
        log.info("  %s: %d files", dataset, len(files))
        if len(lot) < PAGINA:
            return files


def _municipis(client: httpx.Client) -> Any:
    return _socrata(client, "9aju-tpwc")


def _padro(client: httpx.Client) -> Any:
    return _socrata(client, "t8qj-f8j4")


def _piramide(client: httpx.Client) -> Any:
    """Registre central de població del CatSalut, per edat simple: només l'últim any."""
    resposta = client.get(f"{SOCRATA}7yq2-acdk.json", params={"$select": "max(any) as ultim"})
    resposta.raise_for_status()
    ultim = resposta.json()[0]["ultim"]
    return _socrata(client, "7yq2-acdk", **{"$where": f"any='{ultim}'"})


def _indicadors(client: httpx.Client) -> Any:
    """Indicadors territorials de l'Observatori del Territori (taxa d'atur registral)."""
    return _socrata(
        client,
        "8aaj-ypcb",
        **{"$select": "codi_municipi,any,_19_socioeco_tar,_01_pob_total"},
    )


def _renda(client: httpx.Client) -> Any:
    """Idescat RFDB municipal (JSON-stat). Por bloques de años: entera da timeout."""
    base = f"{IDESCAT_TAULES}rfdbc/21181/25017/mun"
    meta = client.get(base, params={"lang": "ca"})
    meta.raise_for_status()
    anys: list[str] = meta.json()["dimension"]["YEAR"]["category"]["index"]
    blocs = []
    for i in range(0, len(anys), 4):
        tros = ",".join(anys[i : i + 4])
        resposta = client.get(f"{base}/data", params={"lang": "ca", "YEAR": tros})
        resposta.raise_for_status()
        blocs.append(resposta.json())
        log.info("  rfdbc: anys %s", tros)
    return blocs


def _ine_csv(taula: int) -> Callable[[httpx.Client], Any]:
    """CSV completo de una tabla del INE (separador ';', UTF-8 con BOM). Sin clave."""

    def descarregar(_client: httpx.Client) -> Any:
        # El certificado del INE lo emite la FNMT, que no está en certifi: se usa el almacén
        # de certificados del sistema (Windows y macOS la tienen) solo para estas descargas.
        with httpx.Client(timeout=180, verify=ssl.create_default_context()) as client:
            resposta = client.get(f"{INE_CSV}{taula}.csv")
        resposta.raise_for_status()
        return resposta.content.decode("utf-8-sig")

    return descarregar


FONTS: tuple[Font, ...] = (
    Font("municipis", "Municipis de Catalunya (codis Idescat)", _municipis),
    Font("padro", "Padró municipal d'habitants per municipi, any i sexe", _padro),
    Font("piramide", "Població per municipi, edat i sexe (CatSalut)", _piramide),
    Font("indicadors", "Indicadors territorials (taxa d'atur registral)", _indicadors),
    Font("renda", "Renda familiar disponible bruta municipal (Idescat)", _renda),
    Font(
        "ine_padro",
        "INE · Padró per municipi i sexe, Espanya (taula 29005)",
        _ine_csv(29005),
        "csv",
    ),
    Font(
        "ine_renda",
        "INE · Renda mitjana per CCAA i província (taula 53689)",
        _ine_csv(53689),
        "csv",
    ),
)


def descarregar(carpeta: Path, force: bool = False, nomes: str | None = None) -> None:
    carpeta.mkdir(parents=True, exist_ok=True)
    with httpx.Client(timeout=180, follow_redirects=True) as client:
        for font in FONTS:
            if nomes and font.nom != nomes:
                continue
            desti = carpeta / f"{font.nom}.{font.extensio}"
            if desti.exists() and not force:
                log.info("%s: ja descarregat (%s)", font.nom, desti.name)
                continue
            log.info("%s: descarregant %s…", font.nom, font.descripcio)
            dades = font.descarregar(client)
            text = dades if font.extensio == "csv" else json.dumps(dades, ensure_ascii=False)
            desti.write_text(text, encoding="utf-8", newline="")  # sin \r de más en Windows


def llegir(carpeta: Path, nom: str) -> Any:
    return json.loads((carpeta / f"{nom}.json").read_text(encoding="utf-8"))


def ruta_csv(carpeta: Path, nom: str) -> Path:
    return carpeta / f"{nom}.csv"
