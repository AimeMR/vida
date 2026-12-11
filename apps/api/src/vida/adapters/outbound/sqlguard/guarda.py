"""GuardaSQLPort con sqlglot, dialecto DuckDB (Enric, P8-1). Esqueleto de P1.

Reglas en docs/09-seguridad.md.
"""

from dataclasses import dataclass

from vida.adapters.outbound.sqlguard.bloquejades import RegistreBloquejades
from vida.domain.errors import NoImplementat
from vida.domain.models import ConsultaBloquejada, SqlValidada


@dataclass
class GuardaSqlglot:
    taules_permeses: list[str]
    registre: RegistreBloquejades

    def validar(self, sql: str, consulta_id: str | None = None) -> SqlValidada:
        raise NoImplementat

    def bloquejades(self) -> list[ConsultaBloquejada]:
        return self.registre.llistar()
