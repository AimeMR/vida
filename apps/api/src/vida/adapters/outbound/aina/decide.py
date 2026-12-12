"""DecisioPort con `catdecide-1` vía `POST /chat/completions` (Gerard, G3 / P4-3).

Implementa:
- Fase 2A (`triar`): cobertura de la BD + intención + atajo `nomes_explicacio_previa`.
- Fase 2B (`puntuar_complexitat`): puntuación `score` 0/1/2 (`trivial`/`estandard`/`complexa`).
- `comanda`: clasificación de comandos cortos de navegación/gráfico.

Política fail-open (D56, docs/08): cualquier error de red, timeout, 429/5xx o JSON inválido
degrada a `dades` en Fase 2A y a `estandard` en Fase 2B para nunca bloquear al usuario.
"""

import asyncio
import json
import logging
from dataclasses import dataclass, field
from typing import Any, cast

from openai import AsyncOpenAI

from vida.adapters.outbound.aina.client import crear_client
from vida.domain.models import (
    AccioComanda,
    Comanda,
    Intencio,
    NivellSQL,
    TornPrevi,
    TriatgeConsulta,
)

log = logging.getLogger(__name__)

MODEL_DECIDE = "catdecide-1"
TIMEOUT_FASE_2A_S = 8.0
TIMEOUT_FASE_2B_S = 6.0
TIMEOUT_COMANDA_S = 10.0

_INTENCIONS_VALIDES: frozenset[str] = frozenset(
    {"dades", "cobertura", "fora_abast", "ambigua", "no_ho_diu", "afirmacio"}
)
_ACCIONS_VALIDES: frozenset[str] = frozenset(
    {"seguent", "anterior", "ressaltar", "canviar_grafic", "repetir", "desconeguda"}
)
_MAPA_COMPLEXITAT: dict[str, NivellSQL] = {
    "0": "trivial",
    "1": "estandard",
    "2": "complexa",
}

_CRITERIS_INTENCIO: dict[str, str] = {
    "dades": (
        "Consulta concreta de xifres, rànquings, mapes, comparatives o evolucions sobre població, "
        "piràmide d'edats, taxa d'atur o renda de Catalunya, o població i renda d'Espanya "
        "(encara que no indiqui l'any), o bé una repregunta que continua, filtra o demana "
        "explicar la resposta_anterior. També una pregunta amb una xifra ('Barcelona té 2 "
        "milions?')."
    ),
    "afirmacio": (
        "Una afirmació (no una pregunta) amb una dada concreta sobre població, renda o atur que "
        "es pot comprovar: 'Barcelona té 2 milions d'habitants', 'Madrid té el doble "
        "d'habitants que Barcelona', 'he llegit que l'atur a Girona és del 8 %', 'és cert que a "
        "Catalunya es cobra més que a Madrid?'."
    ),
    "cobertura": (
        "Pregunta general sobre quines dades, taules, datasets, fonts, temes o anys té "
        "disponibles l'assistent (per exemple: 'quines dades tens?', 'què et puc preguntar?', "
        "'de quins anys tens dades?', 'amb quines fonts treballes?')."
    ),
    "fora_abast": (
        "Pregunta sobre un tema concret i clarament aliè a dades_disponibles (com el temps "
        "meteorològic, esports/futbol, trànsit, preus de lloguer, habitatge, sanitat, educació, "
        "turisme, política o altres països)."
    ),
    "ambigua": (
        "Pregunta massa vaga o incompleta sense indicar quin tema ni quin indicador es vol "
        "(per exemple: 'quina és l'evolució?', 'dona'm dades', 'com estem?') i sense conversa "
        "anterior que ho concreti."
    ),
    "no_ho_diu": "El text no conté cap petició comprensible o és inintel·ligible.",
}

_CRITERIS_COMPLEXITAT: list[str] = [
    (
        "Consulta d'una sola xifra o filtre directe sobre un únic municipi o vista ja preparada "
        "sense agregació ni joins (ex.: població d'un municipi un any concret)."
    ),
    (
        "Evolució temporal simple d'un sol municipi o repregunta senzilla que només canvia "
        "el nom del municipi respecte a la consulta anterior."
    ),
    (
        "Qualsevol agregació (GROUP BY), consulta per comarques o províncies, rànquing o top-N, "
        "mapa, piràmide d'edats, renda ponderada, càlcul de mitjanes/variacions o JOIN."
    ),
]

_SENYALS_ALIA: tuple[str, ...] = (
    "comarc",
    "provinc",
    "provínc",
    "mapa",
    "piramid",
    "piràmid",
    "renda",
    "mitjan",
    "rànquing",
    "ranquing",
    "més ",
    "menys ",
    "top ",
    "compar",
    "variaci",
    "evoluci",
    "catalunya",
)


def _promoure_a_alia(pregunta: str, nivell: NivellSQL) -> NivellSQL:
    """Promociona a `complexa` (`alia-40b`) agregaciones, comarcas, rankings, mapas y pirámides."""
    if nivell == "complexa":
        return "complexa"
    q = pregunta.lower()
    if any(s in q for s in _SENYALS_ALIA):
        return "complexa"
    return nivell


_CRITERIS_COMANDA: dict[str, str] = {
    "seguent": "Vol passar al pas o element següent.",
    "anterior": "Vol tornar al pas o element anterior.",
    "ressaltar": "Vol destacar o focalitzar una dada o categoria concreta del gràfic.",
    "canviar_grafic": "Vol canviar el tipus de gràfic o visualització mostrada.",
    "repetir": "Vol tornar a escoltar o repetir l'última resposta.",
    "desconeguda": "No correspon a cap d'aquestes ordres o no s'entén.",
}


def _acotar_confianca(valor: Any) -> float:
    try:
        num = float(valor)
    except (TypeError, ValueError):
        return 0.0
    return max(0.0, min(1.0, num))


@dataclass
class AinaDecisio:
    """Adaptador de `DecisioPort` sobre `catdecide-1` vía `AsyncOpenAI`.

    Acepta `(base_url, api_key)` (firma actual de `bootstrap.py`) o un `client` compartido.
    """

    base_url: str = ""
    api_key: str = ""
    client: AsyncOpenAI | None = None
    _client: AsyncOpenAI = field(init=False, repr=False)

    def __post_init__(self) -> None:
        self._client = (
            self.client if self.client is not None else crear_client(self.base_url, self.api_key)
        )

    async def _cridar(
        self,
        state: dict[str, Any],
        questions: dict[str, Any],
        timeout_s: float,
    ) -> dict[str, Any]:
        payload = json.dumps({"state": state, "questions": questions}, ensure_ascii=False)
        # catdecide-1 no admite temperature ni max_tokens (docs/13).
        # asyncio.wait_for garantiza el tope aunque AsyncOpenAI haga 1 reintento.
        resposta = await asyncio.wait_for(
            self._client.chat.completions.create(
                model=MODEL_DECIDE,
                messages=[{"role": "user", "content": payload}],
                timeout=timeout_s,
            ),
            timeout=timeout_s,
        )
        contingut = resposta.choices[0].message.content if resposta.choices else ""
        dades = json.loads(contingut or "{}")
        if not isinstance(dades, dict):
            raise ValueError("Resposta de catdecide-1 no és un objecte JSON")
        if "error" in dades:
            err = dades["error"]
            msg = err.get("message", str(err)) if isinstance(err, dict) else str(err)
            raise RuntimeError(f"Error de catdecide-1: {msg}")
        answers = dades.get("answers")
        if not isinstance(answers, dict):
            raise ValueError("Falta el camp `answers` a la resposta de catdecide-1")
        return answers

    async def triar(
        self,
        pregunta: str,
        resum_cobertura: str,
        torn_previ: TornPrevi | None = None,
    ) -> TriatgeConsulta:
        state: dict[str, Any] = {
            "pregunta": pregunta,
            "dades_disponibles": resum_cobertura,
        }
        questions: dict[str, Any] = {
            "intencio": {
                "type": "choice",
                "instructions": (
                    "Classifica la intenció de pregunta tenint en compte dades_disponibles "
                    "i, si existeix, pregunta_anterior i resposta_anterior."
                ),
                "criteria": _CRITERIS_INTENCIO,
            }
        }
        if torn_previ is not None:
            state["pregunta_anterior"] = torn_previ.pregunta_previa
            state["resposta_anterior"] = torn_previ.text_resposta_previa
            if torn_previ.columnes_previes:
                state["columnes_anteriors"] = torn_previ.columnes_previes
            questions["nomes_explicacio_previa"] = {
                "type": "noul",
                "instructions": (
                    "La pregunta demana únicament resumir, reformular o explicar la "
                    "resposta_anterior amb les mateixes dades, sense canviar de territori, "
                    "període, filtre ni indicador?"
                ),
            }

        try:
            answers = await self._cridar(state, questions, TIMEOUT_FASE_2A_S)
            ans_int = answers.get("intencio")
            if not isinstance(ans_int, dict):
                raise ValueError("Falta la resposta `intencio`")
            eleccio = str(ans_int.get("choice", ""))
            if eleccio not in _INTENCIONS_VALIDES:
                raise ValueError(f"Intenció desconeguda de catdecide-1: {eleccio!r}")

            nomes_explicacio = False
            decidit_explicacio = False
            if torn_previ is not None and isinstance(answers.get("nomes_explicacio_previa"), dict):
                ans_exp = answers["nomes_explicacio_previa"]
                nomes_explicacio = str(ans_exp.get("choice", "")).strip().lower() == "true"
                decidit_explicacio = bool(ans_exp.get("decided", False))

            return TriatgeConsulta(
                intencio=cast(Intencio, eleccio),
                confianca=_acotar_confianca(ans_int.get("confidence")),
                decidit=bool(ans_int.get("decided", False)),
                nomes_explicacio_previa=nomes_explicacio,
                decidit_explicacio=decidit_explicacio,
            )
        except Exception as exc:
            log.warning("catdecide-1 Fase 2A fail-open a `dades`: %s", exc)
            return TriatgeConsulta(
                intencio="dades",
                confianca=1.0,
                decidit=False,
                nomes_explicacio_previa=False,
                decidit_explicacio=False,
            )

    async def puntuar_complexitat(
        self,
        pregunta: str,
        taules: str,
        historial_sql: list[str],
    ) -> NivellSQL:
        state: dict[str, Any] = {
            "pregunta": pregunta,
            "taules_disponibles": taules,
            "historial_sql": historial_sql[-3:],
        }
        questions: dict[str, Any] = {
            "complexitat_sql": {
                "type": "score",
                "instructions": (
                    "Quina complexitat tècnica té la consulta SQL de DuckDB necessària "
                    "per respondre `pregunta` amb `taules_disponibles`?"
                ),
                "criteria": _CRITERIS_COMPLEXITAT,
            }
        }
        try:
            answers = await self._cridar(state, questions, TIMEOUT_FASE_2B_S)
            ans_comp = answers.get("complexitat_sql")
            if not isinstance(ans_comp, dict):
                raise ValueError("Falta la resposta `complexitat_sql`")
            idx = str(ans_comp.get("choice", "")).strip()
            nivell = _MAPA_COMPLEXITAT.get(idx)
            if nivell is None:
                raise ValueError(f"Índex de complexitat desconegut: {idx!r}")
            return _promoure_a_alia(pregunta, nivell)
        except Exception as exc:
            log.warning("catdecide-1 Fase 2B fail-open: %s", exc)
            return _promoure_a_alia(pregunta, "estandard")

    async def comanda(self, text: str) -> Comanda:
        state: dict[str, Any] = {"ordre": text}
        questions: dict[str, Any] = {
            "accio": {
                "type": "choice",
                "instructions": "Quina ordre d'interfície demana l'usuari a `ordre`?",
                "criteria": _CRITERIS_COMANDA,
            }
        }
        try:
            answers = await self._cridar(state, questions, TIMEOUT_COMANDA_S)
            ans = answers.get("accio")
            eleccio = str(ans.get("choice", "")) if isinstance(ans, dict) else ""
            if eleccio in _ACCIONS_VALIDES:
                return Comanda(accio=cast(AccioComanda, eleccio))
        except Exception as exc:
            log.warning("catdecide-1 comanda fail-open a `desconeguda`: %s", exc)
        return Comanda(accio="desconeguda")

    async def classificar(self, text: str) -> str:
        """Transicional hasta G6 (`respondre_pregunta.py` migra a `triar`)."""
        triatge = await self.triar(
            text,
            resum_cobertura=(
                "Dades obertes de Catalunya: població municipal, piràmide d'edats, "
                "taxa d'atur municipal/comarcal i renda familiar disponible bruta municipal."
            ),
        )
        return triatge.intencio
