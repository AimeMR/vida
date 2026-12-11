"""Descarga de los datos abiertos a `data/raw/` (P3-1). Solo se usa offline, con `make ingest`.

Cada fuente se guarda tal cual (JSON) y no se vuelve a descargar si ya existe, salvo `--force`.
"""

import json
import logging
from collections.abc import Callable
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import httpx

log = logging.getLogger(__name__)

SOCRATA = "https://analisi.transparenciacatalunya.cat/resource/"
IDESCAT_TAULES = "https://api.idescat.cat/taules/v2/"
PAGINA = 50_000


@dataclass(frozen=True)
class Font:
    nom: str  # fichero en data/raw/<nom>.json
    descripcio: str
    descarregar: Callable[[httpx.Client], Any]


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


FONTS: tuple[Font, ...] = (
    Font("municipis", "Municipis de Catalunya (codis Idescat)", _municipis),
    Font("padro", "Padró municipal d'habitants per municipi, any i sexe", _padro),
    Font("piramide", "Població per municipi, edat i sexe (CatSalut)", _piramide),
    Font("indicadors", "Indicadors territorials (taxa d'atur registral)", _indicadors),
    Font("renda", "Renda familiar disponible bruta municipal (Idescat)", _renda),
)


def descarregar(carpeta: Path, force: bool = False, nomes: str | None = None) -> None:
    carpeta.mkdir(parents=True, exist_ok=True)
    with httpx.Client(timeout=180, follow_redirects=True) as client:
        for font in FONTS:
            if nomes and font.nom != nomes:
                continue
            desti = carpeta / f"{font.nom}.json"
            if desti.exists() and not force:
                log.info("%s: ja descarregat (%s)", font.nom, desti.name)
                continue
            log.info("%s: descarregant %s…", font.nom, font.descripcio)
            dades = font.descarregar(client)
            desti.write_text(json.dumps(dades, ensure_ascii=False), encoding="utf-8")


def llegir(carpeta: Path, nom: str) -> Any:
    return json.loads((carpeta / f"{nom}.json").read_text(encoding="utf-8"))
