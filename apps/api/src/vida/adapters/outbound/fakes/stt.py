"""Fake de TranscripcioPort: siempre la pregunta del fixture (Enric)."""

from vida.adapters.outbound.fakes._fixtures import resposta_fixture


class FakeTranscripcio:
    async def transcriure(self, audio: bytes, mime: str) -> str:
        return resposta_fixture().pregunta
