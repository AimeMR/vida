"""Registre en memòria de les SQL bloquejades, per a `GET /seguretat/bloquejades` (Enric, P8-3).

Desa com a màxim `MAXIM` entrades (les més recents) perquè un atacant que
enviï moltes SQL no pugui fer créixer la memòria sense límit.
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
        """De la més recent a la més antiga."""
        return list(reversed(self._items))
