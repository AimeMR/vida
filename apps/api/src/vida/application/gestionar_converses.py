"""Llistar, veure i esborrar converses (Aimé, P13)."""

from dataclasses import dataclass

from vida.application.ports import ConversesPort
from vida.domain.models import Conversa, ConversaResum


@dataclass
class GestionarConverses:
    converses: ConversesPort

    async def llistar(
        self, cerca: str | None = None, limit: int = 50, offset: int = 0
    ) -> list[ConversaResum]:
        return await self.converses.llistar(cerca, min(limit, 200), offset)

    async def obtenir(self, conversa_id: str) -> Conversa:
        return await self.converses.obtenir(conversa_id)

    async def esborrar(self, conversa_id: str | None = None) -> None:
        await self.converses.esborrar(conversa_id)
