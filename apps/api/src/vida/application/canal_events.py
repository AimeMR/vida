"""Registro de consultas en curso + una cola de eventos por consulta (Aimé, P1-4).

El caso de uso publica; el router SSE consume con `escoltar()`.
"""

from collections.abc import AsyncIterator
from dataclasses import dataclass, field

from vida.domain.errors import NoImplementat
from vida.domain.models import EstatConsulta, Event


@dataclass
class CanalEvents:
    _consultes: dict[str, EstatConsulta] = field(default_factory=dict)

    def registrar(self, consulta_id: str) -> None:
        raise NoImplementat

    async def publicar(self, consulta_id: str, event: Event) -> None:
        raise NoImplementat

    def escoltar(self, consulta_id: str) -> AsyncIterator[Event]:
        """Eventos en orden hasta `fi` o `error`. Lanza `NoTrobat` si no existe."""
        raise NoImplementat

    def estat(self, consulta_id: str) -> EstatConsulta:
        raise NoImplementat
