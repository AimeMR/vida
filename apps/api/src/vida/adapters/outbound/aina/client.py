"""Cliente OpenAI compartido para la API de Aina (Gerard, P4-1). stt/tts/llm/decide lo importan."""

from openai import AsyncOpenAI


def crear_client(base_url: str, api_key: str, timeout_s: float = 45.0) -> AsyncOpenAI:
    return AsyncOpenAI(
        base_url=base_url,
        api_key=api_key or "sense-clau",
        timeout=timeout_s,
        max_retries=1,
    )
