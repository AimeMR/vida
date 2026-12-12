"""ConsultaDadesPort amb DuckDB `read_only=True` (Aimé, P3-3).

- Obre una connexió de només lectura per consulta: així la ingesta pot substituir
  `vida.duckdb` mentre l'API està en marxa (a Windows un fitxer obert no
  es pot reemplaçar).
- La part bloquejant s'executa en un fil (`asyncio.to_thread`). Si supera `SQL_TIMEOUT_S`,
  s'interromp la consulta amb `conn.interrupt()` i es llança `TempsEsgotat`.
- Les columnes prenen etiqueta, tipus i unitat del catàleg YAML per nom; si la
  columna és calculada (`SUM(...) AS total`), el tipus surt del tipus de DuckDB.
"""

import asyncio
import datetime as dt
import logging
import math
import time
from dataclasses import dataclass, field
from decimal import Decimal
from pathlib import Path
from typing import Any

import duckdb

from vida.domain.errors import ErrorConsulta, SenseDades, TempsEsgotat
from vida.domain.models import Camp, ColumnaCataleg, Fila, Resultat, SqlValidada, TipusCamp, Valor

log = logging.getLogger(__name__)

_ENTERS = ("TINYINT", "SMALLINT", "INTEGER", "BIGINT", "HUGEINT", "UTINYINT", "USMALLINT")
_ENTERS_U = ("UINTEGER", "UBIGINT", "UHUGEINT")
_DECIMALS = ("FLOAT", "DOUBLE", "REAL", "DECIMAL")
_DATES = ("DATE", "TIMESTAMP", "TIME")
_NOMS_ANY = ("periode", "any")


def _tipus_duckdb(nom: str, tipus: str) -> TipusCamp:
    t = tipus.upper()
    if nom in _NOMS_ANY and t.startswith(_ENTERS + _ENTERS_U):
        return "any"
    if t.startswith(_ENTERS + _ENTERS_U):
        return "enter"
    if t.startswith(_DECIMALS):
        return "decimal"
    if t.startswith(_DATES):
        return "data"
    return "text"


def _etiqueta(nom: str) -> str:
    text = nom.replace("_", " ").strip()
    return text[:1].upper() + text[1:] if text else nom


def _valor(v: Any) -> Valor:
    if v is None or isinstance(v, (str, bool, int)):
        return v
    if isinstance(v, float):
        return None if math.isnan(v) or math.isinf(v) else v
    if isinstance(v, Decimal):
        return float(v)
    if isinstance(v, (dt.date, dt.datetime, dt.time)):
        return v.isoformat()
    return str(v)


@dataclass
class DuckDBConsultaDades:
    path: Path
    timeout_s: float
    columnes_cataleg: dict[str, ColumnaCataleg] = field(default_factory=dict)

    def _camp(self, nom: str, tipus_db: str) -> Camp:
        c = self.columnes_cataleg.get(nom)
        if c is not None:
            return Camp(camp=nom, etiqueta=c.etiqueta, tipus=c.tipus, unitat=c.unitat)
        return Camp(camp=nom, etiqueta=_etiqueta(nom), tipus=_tipus_duckdb(nom, tipus_db))

    async def executar(self, sql: SqlValidada) -> Resultat:
        if not self.path.exists():
            log.error("No existeix %s: cal executar `make ingest`", self.path)
            raise SenseDades("Encara no hi ha dades carregades. Cal executar la ingesta.")
        inici = time.perf_counter()
        conn = duckdb.connect(str(self.path), read_only=True)
        feina = asyncio.create_task(asyncio.to_thread(self._executar, conn, sql.sql))
        try:
            columnes, files = await asyncio.wait_for(asyncio.shield(feina), self.timeout_s)
        except TimeoutError:
            conn.interrupt()
            # Esperem que el fil deixi anar la connexió abans de tancar-la.
            await asyncio.gather(feina, return_exceptions=True)
            raise TempsEsgotat from None
        except duckdb.Error as e:
            raise ErrorConsulta(str(e).strip(), sql.sql) from e
        finally:
            if feina.done():
                conn.close()
        return Resultat(
            sql=sql.sql,
            columnes=columnes,
            files=files,
            files_totals=len(files),
            temps_ms=round((time.perf_counter() - inici) * 1000),
        )

    def _executar(self, conn: duckdb.DuckDBPyConnection, sql: str) -> tuple[list[Camp], list[Fila]]:
        rel = conn.execute(sql)
        desc = rel.description or []
        noms = [d[0] for d in desc]
        columnes = [self._camp(nom, str(d[1])) for nom, d in zip(noms, desc, strict=True)]
        files = [
            {nom: _valor(v) for nom, v in zip(noms, fila, strict=True)} for fila in rel.fetchall()
        ]
        return columnes, files
