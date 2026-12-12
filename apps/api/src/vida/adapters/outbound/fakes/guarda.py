"""Fake de GuardaSQLPort: deixa passar SELECT / WITH i bloqueja la resta (Enric)."""

from dataclasses import dataclass, field
from datetime import UTC, datetime

from vida.adapters.outbound.sqlguard.guarda_pregunta import Veredicte
from vida.domain.errors import SqlBloquejada
from vida.domain.models import ConsultaBloquejada, SqlValidada


@dataclass
class FakeGuarda:
    _bloquejades: list[ConsultaBloquejada] = field(default_factory=list)

    def validar(self, sql: str, consulta_id: str | None = None) -> SqlValidada:
        if sql.lstrip().lower().startswith(("select", "with")):
            return SqlValidada(sql=sql)
        motiu = "Només es permeten consultes SELECT."
        self._bloquejades.append(
            ConsultaBloquejada(
                consulta_id=consulta_id or "", sql=sql, motiu=motiu, data=datetime.now(UTC)
            )
        )
        raise SqlBloquejada(motiu, sql, consulta_id)

    def revisar_pregunta(self, text: str, consulta_id: str | None = None) -> Veredicte:
        """Fake: deixa passar totes les preguntes, en català."""
        return Veredicte(permesa=True, idioma="ca")

    def bloquejades(self) -> list[ConsultaBloquejada]:
        return list(reversed(self._bloquejades))
