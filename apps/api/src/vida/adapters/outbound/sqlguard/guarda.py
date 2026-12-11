"""GuardaSQLPort con sqlglot, dialecto DuckDB (Enric, P8-1).

Reglas en docs/09-seguridad.md. Toda SQL que genera el LLM pasa por aquí antes de
ejecutarse. Se bloquea todo lo que no sea una única lectura sobre la lista blanca:

1. Se puede analizar y es una sola sentencia.
2. La raíz es `SELECT` (o `WITH … SELECT`, `UNION`…).
3. Ningún nodo escribe, configura o carga nada (`INSERT`, `ATTACH`, `PRAGMA`…).
4. Ninguna función lee ficheros, red o el sistema (`read_csv`, `glob`, `getenv`…).
5. Solo tablas y vistas del catálogo (o CTE definidas en la misma consulta).
6. `LIMIT` como máximo `LIMIT_MAXIM`: se añade si falta y se rebaja si es mayor.

Si algo falla, se apunta en `RegistreBloquejades` y se lanza `SqlBloquejada`.
"""

from dataclasses import dataclass
from datetime import UTC, datetime

import sqlglot
from sqlglot import exp

from vida.adapters.outbound.sqlguard.bloquejades import RegistreBloquejades
from vida.adapters.outbound.sqlguard.guarda_pregunta import Veredicte, revisar_pregunta
from vida.domain.errors import SqlBloquejada
from vida.domain.models import ConsultaBloquejada, SqlValidada

LIMIT_MAXIM = 100_000
LONGITUD_MAXIMA = 20_000  # caracteres; evita que una SQL enorme bloquee el parser

# Nodos que escriben, configuran o cargan algo. `Command` es lo que sqlglot devuelve
# para sentencias que no entiende del todo (INSTALL, LOAD, CALL, EXPORT…).
_NODES_PROHIBITS: tuple[type[exp.Expression], ...] = tuple(
    cls
    for nom in (
        "Insert", "Update", "Delete", "Merge", "Drop", "Create", "Alter", "TruncateTable",
        "Command", "Copy", "Pragma", "Set", "Use", "Attach", "Detach", "Install", "Load",
        "Export", "Transaction", "Commit", "Rollback", "Describe", "Summarize", "Into",
    )
    if isinstance(cls := getattr(exp, nom, None), type)
)  # fmt: skip

# Funciones de fichero, red o sistema. Se comparan en minúsculas.
_FUNCIONS_PROHIBIDES = frozenset(
    {
        "glob", "getenv", "current_setting", "query", "query_table", "load_extension",
        "httpfs", "sniff_csv", "parquet_metadata", "parquet_schema", "which_secret",
        "read_csv", "read_csv_auto", "read_parquet", "read_json", "read_json_auto",
        "read_ndjson", "read_text", "read_blob", "readcsv", "readparquet", "readjson",
    }
)  # fmt: skip
_PREFIXOS_PROHIBITS = ("read_", "duckdb_", "pragma_", "sqlite_", "postgres_", "mysql_")
_SUFIXOS_PROHIBITS = ("_scan", "_metadata")


@dataclass
class GuardaSqlglot:
    taules_permeses: list[str]
    registre: RegistreBloquejades

    def validar(self, sql: str, consulta_id: str | None = None) -> SqlValidada:
        try:
            return SqlValidada(sql=self._revisar(sql))
        except _Bloqueig as b:
            self.registre.afegir(
                ConsultaBloquejada(
                    consulta_id=consulta_id or "",
                    sql=sql,
                    motiu=b.motiu,
                    data=datetime.now(UTC),
                )
            )
            raise SqlBloquejada(b.motiu, sql, consulta_id) from None

    def revisar_pregunta(self, text: str, consulta_id: str | None = None) -> Veredicte:
        """Guarda de la pregunta (antes de catdecide). Si bloquea, la apunta en el registro."""
        veredicte = revisar_pregunta(text)
        if not veredicte.permesa:
            self.registre.afegir(
                ConsultaBloquejada(
                    consulta_id=consulta_id or "",
                    sql=f"[pregunta] {text[:300]}",
                    motiu=f"{veredicte.categoria}: {veredicte.motiu}",
                    data=datetime.now(UTC),
                )
            )
        return veredicte

    def bloquejades(self) -> list[ConsultaBloquejada]:
        return self.registre.llistar()

    # ── reglas ──────────────────────────────────────────────────────────────

    def _revisar(self, sql: str) -> str:
        if not sql or not sql.strip():
            raise _Bloqueig("La consulta és buida.")
        if len(sql) > LONGITUD_MAXIMA:
            raise _Bloqueig("La consulta és massa llarga.")

        try:
            sentencies = [s for s in sqlglot.parse(sql, read="duckdb") if s is not None]
        except Exception:  # ParseError, TokenError, RecursionError…
            raise _Bloqueig("No he pogut analitzar la consulta.") from None

        if len(sentencies) != 1:
            raise _Bloqueig("Només es permet una sola sentència SQL.")
        arrel = sentencies[0]

        if not isinstance(arrel, exp.Query):
            raise _Bloqueig("Només es permeten consultes de lectura (SELECT).")

        for node in arrel.walk():
            if isinstance(node, _NODES_PROHIBITS):
                raise _Bloqueig(f"Operació no permesa: {node.key.upper()}.")
            if isinstance(node, exp.Func) and _funcio_prohibida(node):
                raise _Bloqueig(f"Funció no permesa: {_nom_funcio(node)}.")

        self._revisar_taules(arrel)
        _aplicar_limit(arrel)
        # Sin comentarios: la SQL que se ejecuta, se registra y ve el usuario es solo código.
        return arrel.sql(dialect="duckdb", comments=False)

    def _revisar_taules(self, arrel: exp.Query) -> None:
        permeses = {t.lower() for t in self.taules_permeses}
        ctes = {cte.alias_or_name.lower() for cte in arrel.find_all(exp.CTE)}

        for taula in arrel.find_all(exp.Table):
            # FROM read_csv(...), FROM 'fitxer.csv', FROM (VALUES …)…
            if not isinstance(taula.this, exp.Identifier):
                raise _Bloqueig("Només es poden consultar les taules del catàleg.")
            # `main.` es el esquema por defecto de DuckDB: se acepta y se quita.
            if taula.args.get("catalog") or taula.db.lower() not in ("", "main"):
                raise _Bloqueig(f"Esquema no permès: {taula.sql(dialect='duckdb')}.")
            if taula.db:
                taula.set("db", None)
            nom = taula.name.lower()
            if nom in ctes and not taula.this.quoted:
                continue
            if nom not in permeses or "/" in nom or "." in nom:
                raise _Bloqueig(f"Taula no permesa: {taula.name}.")


class _Bloqueig(Exception):
    def __init__(self, motiu: str) -> None:
        super().__init__(motiu)
        self.motiu = motiu


def _nom_funcio(node: exp.Func) -> str:
    if isinstance(node, exp.Anonymous):
        return str(node.name).lower()
    return node.sql_name().lower()


def _funcio_prohibida(node: exp.Func) -> bool:
    noms = {_nom_funcio(node), node.key.lower()}
    return any(
        n in _FUNCIONS_PROHIBIDES
        or n.startswith(_PREFIXOS_PROHIBITS)
        or n.endswith(_SUFIXOS_PROHIBITS)
        for n in noms
    )


def _aplicar_limit(arrel: exp.Query) -> None:
    """Añade `LIMIT LIMIT_MAXIM` o rebaja el que haya si es mayor o no es un número."""
    limit = arrel.args.get("limit")
    if isinstance(limit, exp.Limit):
        valor = limit.expression
        if isinstance(valor, exp.Literal) and valor.is_int and int(valor.this) <= LIMIT_MAXIM:
            return
    arrel.set("limit", exp.Limit(expression=exp.Literal.number(LIMIT_MAXIM)))
