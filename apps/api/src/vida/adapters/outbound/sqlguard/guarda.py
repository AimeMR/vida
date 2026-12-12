"""GuardaSQLPort amb sqlglot, dialecte DuckDB (Enric, P8-1).

Regles a docs/09-seguridad.md. Tota SQL que genera l'LLM passa per aquí abans
d'executar-se. Es bloqueja tot allò que no sigui una única lectura sobre la llista blanca:

1. Es pot analitzar i és una sola sentència.
2. L'arrel és `SELECT` (o `WITH … SELECT`, `UNION`…).
3. Cap node escriu, configura o carrega res (`INSERT`, `ATTACH`, `PRAGMA`…).
4. Cap funció llegeix fitxers, xarxa o el sistema (`read_csv`, `glob`, `getenv`…).
5. Només taules i vistes del catàleg, o CTE **visibles en aquell punt** (mateix abast que
   DuckDB: a `WITH x AS (SELECT * FROM x)` la `x` de dins és la taula real, no la CTE).
6. `LIMIT` com a màxim `LIMIT_MAXIM`: s'afegeix si falta i es rebaixa si és més gran.

Si alguna cosa falla, s'apunta a `RegistreBloquejades` i es llança `SqlBloquejada`.

Qualitat (E12): SQL segura però que donaria una resposta dolenta. També llança `SqlBloquejada`
(`agent.py` retorna el motiu al model perquè la corregeixi), però **no** s'apunta al
registre: no és un atac i no ha de sortir a `/seguretat/bloquejades`.

7. Sense `SELECT *` ni `t.*` a la consulta exterior: columnes explícites.
8. Si s'agrupa per un codi territorial, sense `ORDER BY` no val un `LIMIT` inferior al
   nombre de comarques: retornaria un tros arbitrari. Amb `ORDER BY` és un rànquing i passa.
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
LONGITUD_MAXIMA = 20_000  # caràcters; evita que una SQL enorme bloquegi el parser
N_COMARQUES = 43  # un LIMIT menor sense ORDER BY retalla les comarques a l'atzar
COLUMNES_TERRITORI = frozenset({"codi_comarca", "codi_municipi", "codi_geo", "codi_provincia"})

MOTIU_ESTRELLA = (
    "No facis servir SELECT * ni taula.*: escriu només les columnes que calen per respondre."
)
MOTIU_LIMIT_TERRITORI = (
    "Agrupes per territori amb un LIMIT sense ORDER BY: retornaria comarques o municipis a "
    "l'atzar. Treu el LIMIT per tenir-los tots, o afegeix ORDER BY si vols un rànquing."
)

# Nodes que escriuen, configuren o carreguen alguna cosa. `Command` és el que sqlglot retorna
# per a sentències que no entén del tot (INSTALL, LOAD, CALL, EXPORT…).
_NODES_PROHIBITS: tuple[type[exp.Expression], ...] = tuple(
    cls
    for nom in (
        "Insert", "Update", "Delete", "Merge", "Drop", "Create", "Alter", "TruncateTable",
        "Command", "Copy", "Pragma", "Set", "Use", "Attach", "Detach", "Install", "Load",
        "Export", "Transaction", "Commit", "Rollback", "Describe", "Summarize", "Into",
    )
    if isinstance(cls := getattr(exp, nom, None), type)
)  # fmt: skip

# Funcions de fitxer, xarxa o sistema. Es comparen en minúscules.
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
        except _Qualitat as q:
            raise SqlBloquejada(q.motiu, sql, consulta_id) from None  # no és un atac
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
        """Guarda de la pregunta (abans de catdecide). Si bloqueja, l'apunta al registre."""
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

    # ── regles ──────────────────────────────────────────────────────────────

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
        _revisar_qualitat(arrel)
        _aplicar_limit(arrel)
        # Sense comentaris: la SQL que s'executa, es registra i veu l'usuari és només codi.
        return arrel.sql(dialect="duckdb", comments=False)

    def _revisar_taules(self, arrel: exp.Query) -> None:
        permeses = {t.lower() for t in self.taules_permeses}

        for taula in arrel.find_all(exp.Table):
            # FROM read_csv(...), FROM 'fitxer.csv', FROM (VALUES …)…
            if not isinstance(taula.this, exp.Identifier):
                raise _Bloqueig("Només es poden consultar les taules del catàleg.")
            # `main.` és l'esquema per defecte de DuckDB: s'accepta i es treu.
            if taula.args.get("catalog") or taula.db.lower() not in ("", "main"):
                raise _Bloqueig(f"Esquema no permès: {taula.sql(dialect='duckdb')}.")
            if taula.db:
                taula.set("db", None)
            if _es_cte(taula):
                continue
            nom = taula.name.lower()
            if nom not in permeses or "/" in nom or "." in nom:
                raise _Bloqueig(f"Taula no permesa: {taula.name}.")


def _es_cte(taula: exp.Table) -> bool:
    """La taula és una CTE visible en aquell punt (i llavors no cal que sigui a la llista blanca).

    Com DuckDB: una CTE només es veu des de la consulta principal del seu WITH i des de les CTE
    que venen després a la mateixa llista. Dins del seu propi cos, o d'una CTE anterior, el
    mateix nom és una taula real (`WITH x AS (SELECT * FROM x)` llegeix la taula `x`, també amb
    RECURSIVE), i aquesta sí que ha de ser a la llista blanca. DuckDB compara els noms sense
    distingir majúscules, també entre cometes: aquí igual.
    """
    nom = taula.name.lower()
    cami: list[exp.Expr] = [taula]  # de la taula cap amunt; cami[-1] és el fill de `node`
    node = taula.parent
    while node is not None:
        with_ = next((v for v in node.args.values() if isinstance(v, exp.With)), None)
        if with_ is not None:
            ctes = list(with_.expressions)
            if len(cami) >= 2 and cami[-1] is with_:
                # Venim de dins d'una CTE d'aquesta llista: només es veuen les anteriors.
                dins = cami[-2]
                index = next((i for i, c in enumerate(ctes) if c is dins), 0)  # si no, cap
                ctes = ctes[:index]
            if any(c.alias_or_name.lower() == nom for c in ctes):
                return True
        cami.append(node)
        node = node.parent
    return False


class _Bloqueig(Exception):
    def __init__(self, motiu: str) -> None:
        super().__init__(motiu)
        self.motiu = motiu


class _Qualitat(Exception):
    """SQL segura però que donaria una resposta dolenta (E12). No s'apunta com a atac."""

    def __init__(self, motiu: str) -> None:
        super().__init__(motiu)
        self.motiu = motiu


def _revisar_qualitat(arrel: exp.Query) -> None:
    for select in _selects_exteriors(arrel):
        if any(_es_estrella(e) for e in select.expressions):
            raise _Qualitat(MOTIU_ESTRELLA)

    if arrel.args.get("order") or not _limit_petit(arrel):
        return
    if any(_agrupa_per_territori(s) for s in arrel.find_all(exp.Select)):
        raise _Qualitat(MOTIU_LIMIT_TERRITORI)


def _selects_exteriors(arrel: exp.Expr) -> list[exp.Select]:
    """Els SELECT que donen les columnes del resultat (els dos costats d'un UNION)."""
    if isinstance(arrel, exp.Select):
        return [arrel]
    if isinstance(arrel, exp.SetOperation):
        return _selects_exteriors(arrel.left) + _selects_exteriors(arrel.right)
    if isinstance(arrel, exp.Subquery):
        return _selects_exteriors(arrel.this)
    return []


def _es_estrella(e: exp.Expression) -> bool:
    return isinstance(e, exp.Star) or (isinstance(e, exp.Column) and isinstance(e.this, exp.Star))


def _limit_petit(arrel: exp.Query) -> bool:
    limit = arrel.args.get("limit")
    if not isinstance(limit, exp.Limit):
        return False
    valor = limit.expression
    return isinstance(valor, exp.Literal) and valor.is_int and int(valor.this) < N_COMARQUES


def _agrupa_per_territori(select: exp.Select) -> bool:
    grup = select.args.get("group")
    if not isinstance(grup, exp.Group):
        return False
    claus: list[exp.Expr] = []
    if grup.args.get("all"):
        # GROUP BY ALL (D62): agrupa per les columnes del SELECT que no són agregats.
        claus = [e for e in select.expressions if not e.find(exp.AggFunc)]
    for e in grup.expressions:
        # GROUP BY 1: la columna és la de la posició 1 del SELECT.
        if isinstance(e, exp.Literal) and e.is_int:
            posicio = int(e.this) - 1
            if 0 <= posicio < len(select.expressions):
                claus.append(select.expressions[posicio])
        else:
            claus.append(e)
    for e in claus:
        columnes = [e] if isinstance(e, exp.Column) else list(e.find_all(exp.Column))
        if any(c.name.lower() in COLUMNES_TERRITORI for c in columnes):
            return True
    return False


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
    """Afegeix `LIMIT LIMIT_MAXIM` o rebaixa el que hi hagi si és superior o no és un número."""
    limit = arrel.args.get("limit")
    if isinstance(limit, exp.Limit):
        valor = limit.expression
        if isinstance(valor, exp.Literal) and valor.is_int and int(valor.this) <= LIMIT_MAXIM:
            return
    arrel.set("limit", exp.Limit(expression=exp.Literal.number(LIMIT_MAXIM)))
