"""Registro en memoria de las SQL bloqueadas, para `GET /seguretat/bloquejades` (Enric, P8-3).

Guarda como mucho `MAXIM` entradas (las más recientes) para que un atacante que
mande muchas SQL no pueda hacer crecer la memoria sin límite.
"""

from collections import deque
from dataclasses import dataclass, field

from vida.domain.models import ConsultaBloquejada

MAXIM = 200


@dataclass
class RegistreBloquejades:
    _items: deque[ConsultaBloquejada] = field(default_factory=lambda: deque(maxlen=MAXIM))

    def afegir(self, item: ConsultaBloquejada) -> None:
        self._items.append(item)

    def llistar(self) -> list[ConsultaBloquejada]:
        """De la más reciente a la más antigua."""
        return list(reversed(self._items))
