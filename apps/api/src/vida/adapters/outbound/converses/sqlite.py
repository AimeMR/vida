"""ConversesPort en SQLite + Parquet temporal por resultado (Aimé, P5-3).

- `SQLITE_PATH`: tablas `converses` y `consultes`. Cada consulta guarda la `Resposta`
  entera en JSON (lo que el historial reabre tal cual) y textos normalizados (sin
  acentos, en minúsculas) para la búsqueda con `LIKE` (D36).
- `TMP_DIR/resultats/<consulta_id>.parquet`: el `Resultat` completo (hasta las 100.000
  filas de la guarda), escrito con Polars. Las columnas (`Camp`) van en SQLite. Exportar
  e informar lo leen de aquí y nunca repiten la consulta.

sqlite3 es bloqueante: todo va por `asyncio.to_thread` con una conexión por operación.
"""

import asyncio
import json
import sqlite3
import unicodedata
from collections.abc import Generator
from contextlib import contextmanager
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path

import polars as pl

from vida.domain.errors import NoTrobat
from vida.domain.models import (
    Camp,
    Conversa,
    ConversaResum,
    Fila,
    Resposta,
    Resultat,
    TipusCamp,
    Valor,
)

MAX_TITOL = 80

_ESQUEMA = """
CREATE TABLE IF NOT EXISTS converses (
    conversa_id  TEXT PRIMARY KEY,
    titol        TEXT NOT NULL,
    titol_pla    TEXT NOT NULL,
    creada       TEXT NOT NULL,
    actualitzada TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS consultes (
    consulta_id  TEXT PRIMARY KEY,
    conversa_id  TEXT NOT NULL REFERENCES converses(conversa_id) ON DELETE CASCADE,
    ordre        INTEGER NOT NULL,
    pregunta_pla TEXT NOT NULL,
    resposta     TEXT NOT NULL,
    sql          TEXT,
    columnes     TEXT,
    files_totals INTEGER,
    temps_ms     INTEGER,
    creada       TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS consultes_conversa ON consultes(conversa_id, ordre);
"""

_POLARS: dict[TipusCamp, type[pl.DataType]] = {
    "text": pl.String,
    "codi_geo": pl.String,
    "data": pl.String,
    "enter": pl.Int64,
    "any": pl.Int64,
    "decimal": pl.Float64,
    "percentatge": pl.Float64,
}


def _pla(text: str) -> str:
    sense_accents = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode()
    return sense_accents.lower()


def _ara() -> str:
    return datetime.now(UTC).isoformat()


def _a_columna(valor: Valor, tipus: TipusCamp) -> Valor:
    """Ajusta un valor al tipo de su columna para que Polars no falle al construir."""
    if valor is None:
        return None
    dtype = _POLARS[tipus]
    if dtype is pl.String:
        return str(valor)
    if isinstance(valor, bool):
        return int(valor)
    if dtype is pl.Int64:
        if isinstance(valor, float) and valor.is_integer():
            return int(valor)
        return valor if isinstance(valor, int) else None
    return float(valor) if isinstance(valor, (int, float)) else None


@dataclass
class SqliteConverses:
    path: Path
    carpeta_resultats: Path

    def __post_init__(self) -> None:
        self.path.parent.mkdir(parents=True, exist_ok=True)
        self.carpeta_resultats.mkdir(parents=True, exist_ok=True)
        with self._conn() as c:
            c.executescript(_ESQUEMA)

    @contextmanager
    def _conn(self) -> Generator[sqlite3.Connection]:
        conn = sqlite3.connect(self.path, timeout=10)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA foreign_keys = ON")
        try:
            with conn:  # commit o rollback
                yield conn
        finally:
            conn.close()

    def _parquet(self, consulta_id: str) -> Path:
        return self.carpeta_resultats / f"{consulta_id}.parquet"

    # ------------------------------------------------------------ desar

    async def desar(self, resposta: Resposta, resultat: Resultat | None = None) -> None:
        if resultat is not None:
            await asyncio.to_thread(self._escriure_parquet, resposta.consulta_id, resultat)
        await asyncio.to_thread(self._desar, resposta, resultat)

    def _escriure_parquet(self, consulta_id: str, resultat: Resultat) -> None:
        schema = {c.camp: _POLARS[c.tipus] for c in resultat.columnes}
        dades = {
            c.camp: [_a_columna(f.get(c.camp), c.tipus) for f in resultat.files]
            for c in resultat.columnes
        }
        desti = self._parquet(consulta_id)
        tmp = desti.with_suffix(".parquet.tmp")
        pl.DataFrame(dades, schema=schema).write_parquet(tmp)
        tmp.replace(desti)

    def _desar(self, resposta: Resposta, resultat: Resultat | None) -> None:
        ara = _ara()
        creada = (resposta.creada or datetime.now(UTC)).isoformat()
        with self._conn() as c:
            titol = resposta.pregunta.strip()[:MAX_TITOL] or "Conversa"
            c.execute(
                """INSERT INTO converses (conversa_id, titol, titol_pla, creada, actualitzada)
                   VALUES (?, ?, ?, ?, ?)
                   ON CONFLICT(conversa_id) DO UPDATE SET actualitzada = excluded.actualitzada""",
                (resposta.conversa_id, titol, _pla(titol), creada, ara),
            )
            anterior = c.execute(
                "SELECT ordre FROM consultes WHERE consulta_id = ?", (resposta.consulta_id,)
            ).fetchone()
            if anterior is not None:
                ordre = int(anterior["ordre"])
            else:
                fila = c.execute(
                    "SELECT COALESCE(MAX(ordre), 0) + 1 AS n FROM consultes WHERE conversa_id = ?",
                    (resposta.conversa_id,),
                ).fetchone()
                ordre = int(fila["n"])
            c.execute(
                """INSERT OR REPLACE INTO consultes
                   (consulta_id, conversa_id, ordre, pregunta_pla, resposta, sql, columnes,
                    files_totals, temps_ms, creada)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                (
                    resposta.consulta_id,
                    resposta.conversa_id,
                    ordre,
                    _pla(resposta.pregunta),
                    resposta.model_dump_json(),
                    resultat.sql if resultat else None,
                    json.dumps([col.model_dump() for col in resultat.columnes])
                    if resultat
                    else None,
                    resultat.files_totals if resultat else None,
                    resultat.temps_ms if resultat else None,
                    creada,
                ),
            )

    # ------------------------------------------------------------ resultat

    async def resultat(self, consulta_id: str) -> Resultat:
        return await asyncio.to_thread(self._resultat, consulta_id)

    def _resultat(self, consulta_id: str) -> Resultat:
        with self._conn() as c:
            fila = c.execute(
                "SELECT sql, columnes, files_totals, temps_ms FROM consultes WHERE consulta_id = ?",
                (consulta_id,),
            ).fetchone()
        parquet = self._parquet(consulta_id)
        if fila is None or fila["columnes"] is None or not parquet.exists():
            raise NoTrobat("No he trobat el resultat d'aquesta consulta.", consulta_id)
        columnes = [Camp.model_validate(c) for c in json.loads(fila["columnes"])]
        files: list[Fila] = pl.read_parquet(parquet).to_dicts()
        return Resultat(
            sql=fila["sql"] or "",
            columnes=columnes,
            files=files,
            files_totals=int(fila["files_totals"] or len(files)),
            temps_ms=int(fila["temps_ms"] or 0),
        )

    # ------------------------------------------------------------ historial

    async def llistar(self, cerca: str | None, limit: int, offset: int) -> list[ConversaResum]:
        return await asyncio.to_thread(self._llistar, cerca, limit, offset)

    def _llistar(self, cerca: str | None, limit: int, offset: int) -> list[ConversaResum]:
        sql = """
            SELECT cv.conversa_id, cv.titol, cv.creada, cv.actualitzada,
                   (SELECT COUNT(*) FROM consultes q WHERE q.conversa_id = cv.conversa_id)
                     AS n_consultes
            FROM converses cv
        """
        params: list[object] = []
        if cerca and cerca.strip():
            patro = f"%{_pla(cerca.strip())}%"
            sql += """
            WHERE cv.titol_pla LIKE ? OR EXISTS (
                SELECT 1 FROM consultes q
                WHERE q.conversa_id = cv.conversa_id AND q.pregunta_pla LIKE ?)
            """
            params += [patro, patro]
        sql += " ORDER BY cv.actualitzada DESC LIMIT ? OFFSET ?"
        params += [limit, offset]
        with self._conn() as c:
            files = c.execute(sql, params).fetchall()
        return [
            ConversaResum(
                conversa_id=f["conversa_id"],
                titol=f["titol"],
                creada=datetime.fromisoformat(f["creada"]),
                actualitzada=datetime.fromisoformat(f["actualitzada"]),
                n_consultes=int(f["n_consultes"]),
            )
            for f in files
        ]

    async def obtenir(self, conversa_id: str) -> Conversa:
        return await asyncio.to_thread(self._obtenir, conversa_id)

    def _obtenir(self, conversa_id: str) -> Conversa:
        with self._conn() as c:
            cv = c.execute(
                "SELECT titol FROM converses WHERE conversa_id = ?", (conversa_id,)
            ).fetchone()
            if cv is None:
                raise NoTrobat("No he trobat aquesta conversa.")
            files = c.execute(
                "SELECT resposta FROM consultes WHERE conversa_id = ? ORDER BY ordre",
                (conversa_id,),
            ).fetchall()
        return Conversa(
            conversa_id=conversa_id,
            titol=cv["titol"],
            consultes=[Resposta.model_validate_json(f["resposta"]) for f in files],
        )

    async def esborrar(self, conversa_id: str | None = None) -> None:
        ids = await asyncio.to_thread(self._esborrar, conversa_id)
        for consulta_id in ids:
            self._parquet(consulta_id).unlink(missing_ok=True)

    def _esborrar(self, conversa_id: str | None) -> list[str]:
        with self._conn() as c:
            if conversa_id is None:
                ids = [f[0] for f in c.execute("SELECT consulta_id FROM consultes")]
                c.execute("DELETE FROM consultes")
                c.execute("DELETE FROM converses")
                return ids
            if (
                c.execute(
                    "SELECT 1 FROM converses WHERE conversa_id = ?", (conversa_id,)
                ).fetchone()
                is None
            ):
                raise NoTrobat("No he trobat aquesta conversa.")
            ids = [
                f[0]
                for f in c.execute(
                    "SELECT consulta_id FROM consultes WHERE conversa_id = ?", (conversa_id,)
                )
            ]
            c.execute("DELETE FROM consultes WHERE conversa_id = ?", (conversa_id,))
            c.execute("DELETE FROM converses WHERE conversa_id = ?", (conversa_id,))
            return ids
