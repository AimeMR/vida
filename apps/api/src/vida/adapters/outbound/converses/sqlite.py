"""ConversesPort en SQLite (Aimé, P5-3). Esqueleto de P1."""

from dataclasses import dataclass
from pathlib import Path

from vida.domain.errors import NoImplementat
from vida.domain.models import Conversa, ConversaResum, Resposta


@dataclass
class SqliteConverses:
    path: Path

    async def desar(self, resposta: Resposta) -> None:
        raise NoImplementat

    async def llistar(self, cerca: str | None, limit: int, offset: int) -> list[ConversaResum]:
        raise NoImplementat

    async def obtenir(self, conversa_id: str) -> Conversa:
        raise NoImplementat

    async def esborrar(self, conversa_id: str | None = None) -> None:
        raise NoImplementat
