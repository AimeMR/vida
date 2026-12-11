"""AgentLLMPort con `alia-40b` y `prelude-9b` (Gerard, G4 / P4-4 y G5 / P4-5).

Perfiles exactos (docs/08 y docs/13):
- `generar_sql_directa` (`A(nr)`): `alia-40b`, `temp=0.1`, `enable_thinking=False`, 30 s.
- `generar_sql` Nivel 1 (`P(r)`): `prelude-9b`, `temp=0.6`, `top_p=0.95`, `stream=True`, 45 s.
- `generar_sql` Nivel 2 (`A(r)`): `alia-40b`, `temp=0.1`, `freq_penalty=0.2`, `stream=True`, 45 s.
"""

import asyncio
import json
import logging
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
from typing import Any, cast

from openai import AsyncOpenAI
from openai.types.chat import ChatCompletionMessageParam, ChatCompletionToolParam

from vida.domain.errors import NoImplementat
from vida.domain.models import (
    Aclariment,
    Camp,
    CridaEina,
    Fet,
    Fila,
    MissatgeAgent,
    NivellSQL,
    NomEina,
    PasAgent,
    Redaccio,
    RespostaSqlDirecta,
    SintesiResposta,
    TipusGrafic,
)

log = logging.getLogger(__name__)

MODEL_ALIA = "alia-40b"
MODEL_PRELUDE = "prelude-9b"

TIMEOUT_SQL_DIRECTA_S = 30.0
TIMEOUT_AGENT_SQL_S = 45.0
MAX_CONTEXT_TOKENS = 32768
MAX_TOKENS_RAONAMENT = 16384

_CARPETA_PROMPTS = Path(__file__).resolve().parent / "prompts"
_NOMS_EINES_VALIDS: frozenset[str] = frozenset(
    {"executa_sql", "descriu_taula", "declarar_fora_cobertura"}
)

_EINES_SQL: list[ChatCompletionToolParam] = cast(
    list[ChatCompletionToolParam],
    [
        {
            "type": "function",
            "function": {
                "name": "executa_sql",
                "description": (
                    "Valida i executa un SELECT de DuckDB i retorna les 20 primeres files "
                    "+ files_totals."
                ),
                "parameters": {
                    "type": "object",
                    "properties": {"sql": {"type": "string"}},
                    "required": ["sql"],
                },
            },
        },
        {
            "type": "function",
            "function": {
                "name": "descriu_taula",
                "description": (
                    "Retorna el detall complet de columnes, exemples i cobertura d'una taula "
                    "del catàleg."
                ),
                "parameters": {
                    "type": "object",
                    "properties": {"nom": {"type": "string"}},
                    "required": ["nom"],
                },
            },
        },
        {
            "type": "function",
            "function": {
                "name": "declarar_fora_cobertura",
                "description": (
                    "Crida aquesta eina si l'any, municipi, desglossament o indicador demanat "
                    "no existeix a la cobertura real de la BD."
                ),
                "parameters": {
                    "type": "object",
                    "properties": {
                        "motiu": {
                            "type": "string",
                            "description": (
                                "Explicació clara en català de què falta i què cobreix la BD."
                            ),
                        }
                    },
                    "required": ["motiu"],
                },
            },
        },
    ],
)


@lru_cache(maxsize=16)
def _carregar_prompt(nom_fitxer: str) -> str:
    return (_CARPETA_PROMPTS / nom_fitxer).read_text(encoding="utf-8").strip()


def _netejar_bloc_json(text: str) -> str:
    """Elimina envoltoris Markdown ```json ... ``` i text sobrant fora de l'objecte JSON."""
    net = text.strip()
    if net.startswith("```"):
        linies = net.splitlines()
        if linies and linies[0].startswith("```"):
            linies = linies[1:]
        if linies and linies[-1].strip() == "```":
            linies = linies[:-1]
        net = "\n".join(linies).strip()
    inici = net.find("{")
    fi = net.rfind("}")
    if inici != -1 and fi != -1 and fi >= inici:
        return net[inici : fi + 1]
    return net


def _missatge_a_openai(m: MissatgeAgent) -> dict[str, Any]:
    if m.rol == "tool":
        return {
            "role": "tool",
            "tool_call_id": m.crida_id or "crida_0",
            "content": m.contingut,
        }
    if m.rol == "assistant" and m.crides:
        return {
            "role": "assistant",
            "content": m.contingut or None,
            "tool_calls": [
                {
                    "id": c.id,
                    "type": "function",
                    "function": {
                        "name": c.nom,
                        "arguments": json.dumps(c.arguments, ensure_ascii=False),
                    },
                }
                for c in m.crides
            ],
        }
    return {"role": m.rol, "content": m.contingut}


def _construir_missatges(
    prompt_sistema: str,
    historial: list[MissatgeAgent],
    pregunta: str,
    *,
    nomes_conversa: bool = False,
) -> list[ChatCompletionMessageParam]:
    missatges: list[dict[str, Any]] = [{"role": "system", "content": prompt_sistema}]
    for m in historial:
        if m.rol == "system":
            continue
        if nomes_conversa and m.rol not in ("user", "assistant"):
            continue
        if nomes_conversa and m.crides:
            continue
        missatges.append(_missatge_a_openai(m))

    # Evita duplicar la pregunta si el bucle de l'agent ja l'ha posada al historial.
    te_pregunta_al_final = any(m.rol == "user" and m.contingut == pregunta for m in historial[-1:])
    if not te_pregunta_al_final and (not historial or historial[-1].rol != "tool"):
        missatges.append({"role": "user", "content": pregunta})
    return cast(list[ChatCompletionMessageParam], missatges)


def _max_tokens_segur(missatges: list[ChatCompletionMessageParam], desitjat: int) -> int:
    """Ajusta `max_tokens` perquè prompt + sortida no superi els 32.768 tokens (error 400)."""
    chars = sum(len(json.dumps(m, ensure_ascii=False)) for m in missatges)
    estimacio_prompt = chars // 3 + 1200  # marge per definició d'eines
    disponible = MAX_CONTEXT_TOKENS - estimacio_prompt
    return max(1024, min(desitjat, disponible))


def _parsejar_arguments(cru: str) -> dict[str, str]:
    try:
        dades = json.loads(cru or "{}")
    except json.JSONDecodeError:
        return {}
    if not isinstance(dades, dict):
        return {}
    return {str(k): "" if v is None else str(v) for k, v in dades.items()}


@dataclass
class AinaLLM:
    client: AsyncOpenAI

    async def generar_sql_directa(
        self,
        pregunta: str,
        esquema: str,
        historial: list[MissatgeAgent],
    ) -> RespostaSqlDirecta:
        prompt = (
            f"{_carregar_prompt('sql_trivial.md')}\n\n"
            f"## Esquema i cobertura de la BD\n{esquema}\n\n"
            "RECORDATORI FINAL: Respon ÚNICAMENT amb un objecte JSON vàlid en una sola línia, "
            'sense text ni blocs de codi fora del JSON: {"estat":"sql","sql":"SELECT ..."} '
            'o {"estat":"fora_cobertura","motiu":"..."}.'
        )
        missatges = _construir_missatges(prompt, historial, pregunta, nomes_conversa=True)
        resposta = await asyncio.wait_for(
            self.client.chat.completions.create(
                model=MODEL_ALIA,
                messages=missatges,
                temperature=0.1,
                max_tokens=1024,
                extra_body={"chat_template_kwargs": {"enable_thinking": False}},
                timeout=TIMEOUT_SQL_DIRECTA_S,
            ),
            timeout=TIMEOUT_SQL_DIRECTA_S,
        )
        contingut = resposta.choices[0].message.content if resposta.choices else ""
        net = _netejar_bloc_json(contingut or "")
        directa = RespostaSqlDirecta.model_validate_json(net)
        if directa.estat == "sql" and not (directa.sql and directa.sql.strip()):
            raise ValueError("alia-40b (nr) ha retornat estat='sql' però sense consulta SQL")
        return directa

    async def generar_sql(
        self,
        pregunta: str,
        esquema: str,
        historial: list[MissatgeAgent],
        nivell: NivellSQL = "estandard",
    ) -> PasAgent:
        prompt = f"{_carregar_prompt('agent_sql.md')}\n\n## Esquema i cobertura de la BD\n{esquema}"
        missatges = _construir_missatges(prompt, historial, pregunta)
        max_tokens = _max_tokens_segur(missatges, MAX_TOKENS_RAONAMENT)

        if nivell == "complexa":
            model = MODEL_ALIA
            params: dict[str, Any] = {
                "temperature": 0.1,
                "frequency_penalty": 0.2,
            }
        else:
            model = MODEL_PRELUDE
            params = {
                "temperature": 0.6,
                "top_p": 0.95,
            }

        async def _consumir_stream() -> PasAgent:
            stream = await self.client.chat.completions.create(
                model=model,
                messages=missatges,
                tools=_EINES_SQL,
                max_tokens=max_tokens,
                stream=True,
                timeout=TIMEOUT_AGENT_SQL_S,
                **params,
            )
            content_parts: list[str] = []
            reasoning_chars = 0
            tool_acc: dict[int, dict[str, str]] = {}
            finish_reason: str | None = None

            async for chunk in stream:
                if not chunk.choices:
                    continue
                choice = chunk.choices[0]
                if choice.finish_reason is not None:
                    finish_reason = choice.finish_reason
                delta = choice.delta
                if delta.content:
                    content_parts.append(delta.content)
                reasoning = getattr(delta, "reasoning_content", None)
                if isinstance(reasoning, str):
                    reasoning_chars += len(reasoning)
                if delta.tool_calls:
                    for tc in delta.tool_calls:
                        idx = tc.index
                        actual = tool_acc.setdefault(
                            idx, {"id": f"crida_{idx}", "name": "", "arguments": ""}
                        )
                        if tc.id:
                            actual["id"] = tc.id
                        if tc.function:
                            if tc.function.name:
                                actual["name"] += tc.function.name
                            if tc.function.arguments:
                                actual["arguments"] += tc.function.arguments

            if reasoning_chars:
                log.debug("LLM %s raonament descartat (%d chars)", model, reasoning_chars)

            crides: list[CridaEina] = []
            for idx in sorted(tool_acc):
                item = tool_acc[idx]
                nom = item["name"].strip()
                if nom not in _NOMS_EINES_VALIDS:
                    log.warning("LLM %s ha demanat una eina desconeguda: %r", model, nom)
                    continue
                crides.append(
                    CridaEina(
                        id=item["id"],
                        nom=cast(NomEina, nom),
                        arguments=_parsejar_arguments(item["arguments"]),
                    )
                )

            text_final = "".join(content_parts).strip() or None
            return PasAgent(
                crides=crides,
                text=text_final,
                model=model,
                motiu_fi=finish_reason,
            )

        return await asyncio.wait_for(_consumir_stream(), timeout=TIMEOUT_AGENT_SQL_S)

    async def sintetitzar_resposta(
        self,
        pregunta: str,
        sql: str | None,
        esquema_resultat: list[Camp],
        fets: list[Fet],
        mostra: list[Fila],
        tipus_preferit: TipusGrafic | None = None,
    ) -> SintesiResposta:
        raise NoImplementat

    async def aclarir(self, pregunta: str, cobertura: str) -> Aclariment:
        raise NoImplementat

    async def resumir(self, fets: list[Fet]) -> str:
        raise NoImplementat

    async def redactar(self, fets: list[Fet], pregunta: str, sql: str) -> Redaccio:
        raise NoImplementat
