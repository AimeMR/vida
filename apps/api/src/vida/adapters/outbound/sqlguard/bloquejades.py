"""Registro en memoria de las SQL bloqueadas, para `GET /seguretat/bloquejades` (Enric, P8-3)."""

from dataclasses import dataclass, field

from vida.domain.models import ConsultaBloquejada


@dataclass
class RegistreBloquejades:
    _items: list[ConsultaBloquejada] = field(default_factory=list)

    def afegir(self, item: ConsultaBloquejada) -> None:
        self._items.append(item)

    def llistar(self) -> list[ConsultaBloquejada]:
        return list(reversed(self._items))
