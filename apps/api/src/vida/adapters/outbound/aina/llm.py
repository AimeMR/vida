"""AgentLLMPort con `alia-40b` y `prelude-9b` (Gerard, G4 / P4-4 y G5 / P4-5).

Perfiles exactos (docs/08 y docs/13):
- `generar_sql_directa` (`A(nr)`): `alia-40b`, `temp=0.1`, `enable_thinking=False`, 30 s.
- `generar_sql` Nivel 1 (`P(r)`): `prelude-9b`, `temp=0.6`, `top_p=0.95`, `stream=True`, 45 s.
- `generar_sql` Nivel 2 (`A(r)`): `alia-40b`, `temp=0.1`, `freq_penalty=0.2`, `stream=True`, 45 s.
"""

import asyncio
import json
import logging
import re
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
from typing import Any, cast

from openai import APIConnectionError, APIStatusError, AsyncOpenAI
from openai.types.chat import ChatCompletionMessageParam, ChatCompletionToolParam

from vida.domain.errors import ModelNoDisponible
from vida.domain.models import (
    Aclariment,
    Afirmacio,
    Camp,
    Comprovacio,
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

TIMEOUT_SQL_DIRECTA_S = 18.0
TIMEOUT_AGENT_SQL_S = 22.0
TIMEOUT_AGENT_SQL_COMPLEXA_S = 24.0
TIMEOUT_SINTESI_S = 22.0
TIMEOUT_AUXILIAR_S = 15.0
MAX_CONTEXT_TOKENS = 32768
MAX_TOKENS_RAONAMENT = 2048
MAX_MOSTRA_FILES = 12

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


_RE_SQL_SOLTA = re.compile(r"\b(?:WITH|SELECT)\b.*", re.IGNORECASE | re.DOTALL)


def _sql_solta(text: str) -> str | None:
    """La SQL d'una resposta que no és JSON: sense blocs ``` ni text abans del `SELECT`/`WITH`."""
    net = re.sub(r"```[a-zA-Z]*", "", text).strip()
    m = _RE_SQL_SOLTA.search(net)
    if m is None:
        return None
    sql = m.group(0).strip().rstrip(";").strip()
    return sql or None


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


def _netejar_markdown(text: str) -> str:
    """Elimina marques bàsiques de Markdown per obtenir text net apte per a TTS."""
    net = re.sub(r"[*_`#]+", "", text)
    net = re.sub(r"^\s*[-•]\s+", "", net, flags=re.MULTILINE)
    return " ".join(net.split())


def _format_valor_ca(v: object) -> str:
    """Formata un número en català sense `.0` sobrers (FC08)."""
    if isinstance(v, bool) or v is None:
        return str(v)
    if isinstance(v, int):
        return f"{v:,}".replace(",", ".")
    if isinstance(v, float):
        if v.is_integer():
            return f"{int(v):,}".replace(",", ".")
        return (
            f"{v:,.2f}".replace(",", "_")
            .replace(".", ",")
            .replace("_", ".")
            .rstrip("0")
            .rstrip(",")
        )
    return str(v)


def _text_des_de_fets(fets: list[Fet]) -> str:
    """Resum determinista en català generat exclusivament a partir de `fets`."""
    if not fets:
        return "Consulta completada sobre les dades obertes de Catalunya."
    parts: list[str] = []
    for f in fets:
        if f.clau == "files":
            continue
        unitat = f" {f.unitat}" if f.unitat else ""
        etiqueta = f" ({f.etiqueta})" if f.etiqueta else ""
        parts.append(f"{f.descripcio}{etiqueta}: {_format_valor_ca(f.valor)}{unitat}.")
        if len(parts) >= 3:
            break
    if not parts:
        return f"S'han obtingut {_format_valor_ca(fets[0].valor)} registres a la consulta."
    return " ".join(parts)


def _sintesi_fallback(fets: list[Fet]) -> SintesiResposta:
    text = _text_des_de_fets(fets)
    return SintesiResposta(
        text_resposta=text,
        explicacio=None,
        frases_veu=[_netejar_markdown(text)],
        visualitzacions=[],
    )


def _frases_des_de_text(text: str) -> list[str]:
    net = _netejar_markdown(text)
    if not net:
        return []
    trossos = [t.strip() for t in re.split(r"(?<=[.!?])\s+", net) if t.strip()]
    return trossos[:3] if trossos else [net]


_CLAUS_CODIFICACIO = frozenset({"x", "y", "serie", "mida", "jerarquia"})
_CLAUS_OPCIONS = frozenset({"orientacio", "apilat", "ordre", "mode_mapa"})
_CLAUS_PROPOSTA = frozenset(
    {"tipus", "titol", "subtitol", "puntuacio", "motiu", "codificacio", "opcions"}
)


def _a_llista_str(valor: Any) -> list[str]:
    if valor is None:
        return []
    if isinstance(valor, str):
        return [valor] if valor.strip() else []
    if isinstance(valor, list):
        return [str(v) for v in valor if v is not None and str(v).strip()]
    return []


def _normalitzar_sintesi_crua(cru: str, titol_defecte: str) -> SintesiResposta:
    """Normaliza pequeñas desviaciones de JSON de `alia-40b` antes de validar con Pydantic."""
    dades = json.loads(_netejar_bloc_json(cru))
    if not isinstance(dades, dict):
        raise ValueError("La resposta JSON de Fase 4 no és un objecte")

    frases = dades.get("frases_veu")
    if isinstance(frases, str):
        dades["frases_veu"] = [frases]
    elif not isinstance(frases, list):
        dades["frases_veu"] = []

    propostes_crues = dades.get("visualitzacions")
    propostes_netes: list[dict[str, Any]] = []
    if isinstance(propostes_crues, list):
        for idx, item in enumerate(propostes_crues[:4]):
            if not isinstance(item, dict) or not item.get("tipus"):
                continue
            net: dict[str, Any] = {k: v for k, v in item.items() if k in _CLAUS_PROPOSTA}
            net.setdefault("titol", titol_defecte)
            net.setdefault("puntuacio", max(0.3, round(0.9 - idx * 0.15, 2)))
            net.setdefault("motiu", "Visualització proposada per a les dades consultades.")
            if isinstance(net.get("codificacio"), dict):
                cod = {k: v for k, v in net["codificacio"].items() if k in _CLAUS_CODIFICACIO}
                cod["y"] = _a_llista_str(cod.get("y"))
                cod["jerarquia"] = _a_llista_str(cod.get("jerarquia"))
                net["codificacio"] = cod
            else:
                net.pop("codificacio", None)
            if isinstance(net.get("opcions"), dict):
                opc = {k: v for k, v in net["opcions"].items() if k in _CLAUS_OPCIONS}
                if opc.get("orientacio") not in ("vertical", "horitzontal"):
                    opc.pop("orientacio", None)
                if opc.get("ordre") not in ("asc", "desc", None):
                    opc.pop("ordre", None)
                if opc.get("mode_mapa") not in (
                    "coropleta",
                    "extrusio",
                    "calor",
                    "comparativa",
                    None,
                ):
                    opc.pop("mode_mapa", None)
                if not isinstance(opc.get("apilat"), bool):
                    opc.pop("apilat", None)
                net["opcions"] = opc
            else:
                net.pop("opcions", None)
            propostes_netes.append(net)

    return SintesiResposta.model_validate(
        {
            "text_resposta": str(dades.get("text_resposta") or "").strip(),
            "explicacio": dades.get("explicacio"),
            "frases_veu": [str(f).strip() for f in dades["frases_veu"] if str(f).strip()],
            "visualitzacions": propostes_netes,
        }
    )


_RE_RANG_ANYS_O_EDAT = re.compile(
    r"\b(?:19\d{2}|20\d{2})\s*[-–—]\s*(?:19\d{2}|20\d{2})\b|"
    r"\b\d{1,2}\s*[-–—]\s*\d{1,2}\s*(?:anys|a\.)?\b|"
    r"\b\d{1,3}\s+(?:i|o)\s+m[eé]s(?:\s+anys)?\b|"
    r"\b(?:m[eé]s|menys)\s+de\s+(?:\d{1,3}(?:\.\d{3})+|\d+)\s+"
    r"(?:anys|habitants?|municipis?|comarques)\b|"
    r"\b\d{1,3}\s+anys\b",
    re.IGNORECASE,
)
_RE_NOMBRE_TEXT = re.compile(
    r"(?<![\w,])(-?(?:\d{1,3}(?:\.\d{3})+|\d+)(?:,\d+)?)(?!\w)"
    r"(\s*(?:%|€|eur|punts?|habitants?|persones?|milers?|milions?|mili[oó]|mil(?!\w)))?",
    re.IGNORECASE,
)
_RE_SQL_PLANA = re.compile(r"^(?:SELECT|WITH)\b", re.IGNORECASE)
_RE_SQL_UTILITZADA = re.compile(
    r"SQL\s+utilitzada\s*:\s*((?:SELECT|WITH)\b[\s\S]+)$", re.IGNORECASE
)
_PARAULES_AGREGAT = ("mitjana", "total", "catalunya", "conjunt", "diferència", "augment", "baixada")
_ETIQUETES_GENERIQUES = frozenset({"homes", "dones", "home", "dona", "total", "catalunya"})


def _parsejar_nombre_ca(raw: str) -> float | None:
    net = raw.strip()
    if "." in net and "," in net:
        net = net.replace(".", "").replace(",", ".")
    elif "," in net:
        net = net.replace(",", ".")
    elif re.fullmatch(r"-?\d{1,3}(?:\.\d{3})+", net):
        net = net.replace(".", "")
    try:
        return float(net)
    except ValueError:
        return None


def _coincideix_valor(valor: float, conjunt: set[float]) -> bool:
    for v in conjunt:
        tol = max(0.15, abs(v) * 0.006)
        if abs(valor - v) <= tol or abs(abs(valor) - abs(v)) <= tol:
            return True
    return False


_MAX_VALORS_PARELLES = 300


def _es_suma_o_diferencia(valor: float, conjunt: set[float]) -> bool:
    """Si `valor` es la suma o la diferencia de dos valores reales («homes + dones», «2 punts»).

    Solo se usa en frases de agregado o con «punts» (F9 de G13): fuera de ahí, una cifra que
    cuadra por casualidad con una suma sería una alucinación que se escapa.
    """
    valors = sorted(conjunt)[:_MAX_VALORS_PARELLES]
    for i, a in enumerate(valors):
        for b in valors[i + 1 :]:
            if _coincideix_valor(valor, {a + b, b - a}):
                return True
    return False


def _extreure_valors_i_etiquetes(
    fets: list[Fet], mostra: list[Fila]
) -> tuple[set[float], set[float], dict[str, tuple[str, set[float]]]]:
    """Devuelve (valores válidos, agregados globales, mapa etiqueta_norm -> (orig, vals))."""
    tots: set[float] = set()
    agregats: set[float] = set()
    etiquetes: dict[str, tuple[str, set[float]]] = {}

    def _afegir_etiqueta(orig: str, nums: set[float]) -> None:
        clau = " ".join(orig.strip().lower().split())
        if len(clau) < 3 or clau in _ETIQUETES_GENERIQUES or clau.isdigit():
            return
        if clau not in etiquetes:
            etiquetes[clau] = (orig.strip(), set())
        etiquetes[clau][1].update(nums)

    for f in fets:
        if isinstance(f.valor, bool) or not isinstance(f.valor, int | float):
            continue
        v = float(f.valor)
        tots.add(v)
        # `afirmat`: la cifra del usuario en el modo comprobador (A28) se cita junto al
        # territorio («Sevilla, no 14.000 €») sin ser de esa fila.
        if f.clau.startswith(("mitjana:", "total:", "variacio", "files", "afirmat", "diferencia")):
            agregats.add(v)
        if f.etiqueta:
            for part in f.etiqueta.split("·"):
                _afegir_etiqueta(part, {v})

    totals_piramide: dict[str, float] = {}
    for fila in mostra:
        nums_fila: set[float] = set()
        for k, val in fila.items():
            if k in ("periode", "any", "edat", "edat_inici_grup"):
                continue
            if not isinstance(val, bool) and isinstance(val, int | float):
                nums_fila.add(float(val))
        # Aceptar sumas y diferencias exactas entre 2 medidas de una misma fila (p. ej. homes+dones
        # en E08 o taxa_2024 - taxa_2023 en comparativas) sin disparar falsos positivos (F9).
        if 2 <= len(nums_fila) <= 4:
            llista_nums = sorted(nums_fila)
            for i in range(len(llista_nums)):
                for j in range(i + 1, len(llista_nums)):
                    s_val = llista_nums[i] + llista_nums[j]
                    d_val = abs(llista_nums[j] - llista_nums[i])
                    nums_fila.add(s_val)
                    nums_fila.add(d_val)
                    agregats.add(s_val)
                    agregats.add(d_val)
        tots.update(nums_fila)
        if "grup_edat" in fila and "sexe" in fila:
            grup = str(fila.get("grup_edat") or "").strip()
            pob = fila.get("poblacio")
            if grup and not isinstance(pob, bool) and isinstance(pob, int | float):
                totals_piramide[grup] = totals_piramide.get(grup, 0.0) + abs(float(pob))
        for k, val in fila.items():
            if k in ("codi_municipi", "codi_comarca", "codi_provincia", "sexe"):
                continue
            if isinstance(val, str) and val.strip():
                _afegir_etiqueta(val, nums_fila)

    for grup, total in totals_piramide.items():
        tots.add(total)
        _afegir_etiqueta(grup, {total})

    return tots, agregats, etiquetes


def _verificar_xifres_i_etiquetes(text: str, fets: list[Fet], mostra: list[Fila]) -> str | None:
    """Verifica que las cifras de `text` existan y correspondan a la etiqueta mencionada."""
    tots, agregats, etiquetes = _extreure_valors_i_etiquetes(fets, mostra)
    if not tots:
        return None

    es_piramide = any("grup_edat" in fila and "sexe" in fila for fila in mostra)
    clausules = [c.strip() for c in re.split(r"(?<=[.!?;\n])\s+", text) if c.strip()]
    etiquetes_ordenades = sorted(etiquetes.items(), key=lambda kv: -len(kv[0]))

    for clausula in clausules:
        neta = _RE_RANG_ANYS_O_EDAT.sub(" ", clausula)
        clausula_min = neta.lower()
        noms_presents: list[tuple[str, set[float]]] = []
        for clau, (orig, vals) in etiquetes_ordenades:
            if re.search(rf"(?<!\w){re.escape(clau)}(?!\w)", clausula_min):
                noms_presents.append((orig, vals))

        es_frase_agregat = any(p in clausula_min for p in _PARAULES_AGREGAT)

        for match in _RE_NOMBRE_TEXT.finditer(neta):
            raw = match.group(1)
            unitat = (match.group(2) or "").strip()
            val = _parsejar_nombre_ca(raw)
            if val is None:
                continue
            # «2,37 milions» / «49,57 milions» vale si alguna cifra real, redondeada a esas
            # decimales, coincide (2.369.316 → 2,37 milions; 49.571.175 → 49,57 milions). A12/FC08.
            unitat_min = unitat.lower()
            escala = (
                1_000_000.0
                if unitat_min.startswith("mili")
                else 1_000.0
                if unitat_min in ("mil", "miler", "milers")
                else 0.0
            )
            if escala:
                decimals = len(raw.split(",")[1]) if "," in raw else 0
                arrodonida = next(
                    (v for v in tots if round(abs(v) / escala, decimals) == abs(val)), None
                )
                val = arrodonida if arrodonida is not None else val * escala
            # Ignorar años (1900–2099) y conteos pequeños sin unidad (p. ej. "5 municipis").
            if val.is_integer() and 1900 <= val <= 2099 and not unitat:
                continue
            if val.is_integer() and 0 <= val <= 50 and not unitat:
                continue

            if not _coincideix_valor(val, tots) and not (
                (es_frase_agregat or unitat_min.startswith("punt"))
                and _es_suma_o_diferencia(val, tots)
            ):
                return f"La xifra {raw} no apareix ni a `fets` ni a `mostra`."

            # En pirámides, si cita una cifra de un solo sexo sin mencionar homes/dones, avisar.
            if (
                es_piramide
                and not any(w in clausula_min for w in ("home", "dona", "dones"))
                and not _coincideix_valor(val, agregats)
            ):
                for fila in mostra:
                    pob = fila.get("poblacio")
                    if (
                        not isinstance(pob, bool)
                        and isinstance(pob, int | float)
                        and _coincideix_valor(val, {float(pob)})
                    ):
                        return (
                            f"La xifra {raw} a la piràmide correspon només a un sexe "
                            f"({fila.get('sexe')}), no al total del grup {fila.get('grup_edat')}."
                        )

            # Si la cláusula nombra exactamente 1 etiqueta territorial y no es frase de agregado,
            # verificar que la cifra pertenezca realmente a esa fila.
            if len(noms_presents) == 1 and not es_frase_agregat:
                orig, vals_etiqueta = noms_presents[0]
                if (
                    vals_etiqueta
                    and not _coincideix_valor(val, vals_etiqueta)
                    and not _coincideix_valor(val, agregats)
                ):
                    esperats = ", ".join(str(round(v, 2)) for v in sorted(vals_etiqueta)[:3])
                    return (
                        f"La xifra {raw} no correspon a «{orig}» "
                        f"(valors reals d'aquesta fila: {esperats})."
                    )

    return None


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
        # Formatear el historial del assistant como JSON SQL para que A(nr) no imite prosa.
        historial_json: list[MissatgeAgent] = []
        for m in historial:
            if m.rol == "assistant" and not m.crides:
                match_sql = _RE_SQL_UTILITZADA.search(m.contingut)
                if match_sql:
                    sql_prev = match_sql.group(1).strip().rstrip(";")
                    historial_json.append(
                        MissatgeAgent(
                            rol="assistant",
                            contingut=json.dumps(
                                {"estat": "sql", "sql": sql_prev}, ensure_ascii=False
                            ),
                        )
                    )
                    continue
            historial_json.append(m)
        missatges = _construir_missatges(prompt, historial_json, pregunta, nomes_conversa=True)
        try:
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
        except APIConnectionError as e:
            raise ModelNoDisponible() from e
        contingut = resposta.choices[0].message.content if resposta.choices else ""
        net = _netejar_bloc_json(contingut or "")
        # F1: si alia-40b devuelve SQL plana sin envoltorio JSON, aceptarla sin ValidationError.
        if not net.startswith("{"):
            match_inline = _RE_SQL_UTILITZADA.search(net)
            if match_inline:
                return RespostaSqlDirecta(
                    estat="sql", sql=match_inline.group(1).strip().rstrip(";")
                )
            sql_solta = _sql_solta(contingut or "")
            if sql_solta is not None:
                return RespostaSqlDirecta(estat="sql", sql=sql_solta)
            if _RE_SQL_PLANA.match(net):
                return RespostaSqlDirecta(estat="sql", sql=net.rstrip(";").strip())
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

        timeout_s = TIMEOUT_AGENT_SQL_COMPLEXA_S if nivell == "complexa" else TIMEOUT_AGENT_SQL_S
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
                timeout=timeout_s,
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

        try:
            return await asyncio.wait_for(_consumir_stream(), timeout=timeout_s)
        except APIConnectionError as e:
            raise ModelNoDisponible() from e
        except APIStatusError as e:
            if e.status_code >= 500:
                raise ModelNoDisponible() from e
            raise

    async def _cridar_alia_rapid(
        self,
        missatges: list[ChatCompletionMessageParam],
        *,
        max_tokens: int,
        timeout_s: float,
    ) -> str:
        resposta = await asyncio.wait_for(
            self.client.chat.completions.create(
                model=MODEL_ALIA,
                messages=missatges,
                temperature=0.1,
                max_tokens=max_tokens,
                extra_body={"chat_template_kwargs": {"enable_thinking": False}},
                timeout=timeout_s,
            ),
            timeout=timeout_s,
        )
        return (resposta.choices[0].message.content or "") if resposta.choices else ""

    async def sintetitzar_resposta(
        self,
        pregunta: str,
        sql: str | None,
        esquema_resultat: list[Camp],
        fets: list[Fet],
        mostra: list[Fila],
        tipus_preferit: TipusGrafic | None = None,
    ) -> SintesiResposta:
        prompt = (
            f"{_carregar_prompt('sintesi_visualitzacio.md')}\n\n"
            "RECORDATORI FINAL: Respon ÚNICAMENT amb un objecte JSON compacte vàlid "
            "(`text_resposta`, `explicacio`, `visualitzacions`), sense text ni blocs fora del JSON."
        )
        payload = {
            "pregunta": pregunta,
            "sql": sql,
            "esquema_resultat": [c.model_dump() for c in esquema_resultat],
            "fets": [f.model_dump() for f in fets],
            "mostra": mostra[:MAX_MOSTRA_FILES],
            "tipus_preferit": tipus_preferit,
        }
        missatges: list[ChatCompletionMessageParam] = cast(
            list[ChatCompletionMessageParam],
            [
                {"role": "system", "content": prompt},
                {"role": "user", "content": json.dumps(payload, ensure_ascii=False)},
            ],
        )

        ultim_error: Exception | None = None
        ultima_sintesi: SintesiResposta | None = None
        for intent in range(2):
            cru = ""
            try:
                cru = await self._cridar_alia_rapid(
                    missatges, max_tokens=600, timeout_s=TIMEOUT_SINTESI_S
                )
                sintesi = _normalitzar_sintesi_crua(cru, pregunta)
                if not sintesi.text_resposta:
                    raise ValueError("`text_resposta` buit")
                ultima_sintesi = sintesi
                error_xifres = _verificar_xifres_i_etiquetes(sintesi.text_resposta, fets, mostra)
                if error_xifres is not None:
                    raise ValueError(f"Error de verificació numèrica: {error_xifres}")
                if not sintesi.frases_veu:
                    sintesi = sintesi.model_copy(
                        update={"frases_veu": _frases_des_de_text(sintesi.text_resposta)}
                    )
                return sintesi
            except Exception as exc:
                ultim_error = exc
                log.warning("Fase 4 validació/xifres fallida (intent %d/2): %s", intent + 1, exc)
                if intent == 0:
                    extra_msgs: list[dict[str, Any]] = []
                    if cru.strip():
                        extra_msgs.append({"role": "assistant", "content": cru.strip()})
                    extra_msgs.append(
                        {
                            "role": "user",
                            "content": (
                                f"Error a la resposta anterior: {exc}. "
                                "Corregeix-la citant exclusivament xifres i etiquetes exactes "
                                "de la mateixa fila de `fets`/`mostra` (en piràmides, indica "
                                "explícitament homes/dones) i retorna NOMÉS el JSON vàlid."
                            ),
                        }
                    )
                    missatges = cast(
                        list[ChatCompletionMessageParam],
                        [*missatges, *extra_msgs],
                    )

        log.warning("Fase 4 fallback determinista des de fets: %s", ultim_error)
        fallback = _sintesi_fallback(fets)
        if ultima_sintesi is not None and ultima_sintesi.visualitzacions:
            return fallback.model_copy(
                update={
                    "explicacio": ultima_sintesi.explicacio,
                    "visualitzacions": ultima_sintesi.visualitzacions,
                }
            )
        return fallback

    async def extreure_afirmacio(self, frase: str) -> Afirmacio:
        missatges = cast(
            list[ChatCompletionMessageParam],
            [
                {"role": "system", "content": _carregar_prompt("extreure_afirmacio.md")},
                {"role": "user", "content": frase},
            ],
        )
        try:
            cru = await self._cridar_alia_rapid(
                missatges, max_tokens=180, timeout_s=TIMEOUT_AUXILIAR_S
            )
        except APIConnectionError as e:
            raise ModelNoDisponible() from e
        dades = json.loads(_netejar_bloc_json(cru))
        if not isinstance(dades, dict):
            raise ValueError("extreure_afirmacio: la resposta no és un objecte JSON")
        dades.setdefault("text", frase)
        # El modelo a veces devuelve `null` en listas o comparadores fuera del enum.
        if not isinstance(dades.get("territoris"), list):
            dades["territoris"] = []
        if dades.get("comparador") not in ("igual", "aprox", "mes_de", "menys_de"):
            dades["comparador"] = "igual"
        if dades.get("tipus") not in ("valor", "comparacio", "ranquing", "tendencia"):
            dades["tipus"] = "valor"
        return Afirmacio.model_validate(dades)

    async def sintetitzar_comprovacio(
        self,
        comprovacio: Comprovacio,
        fets: list[Fet],
        mostra: list[Fila],
    ) -> SintesiResposta:
        """Fase 4 ligera del comprobador: solo 1–2 frases en catalán con `alia-40b (nr)`."""
        prompt = _carregar_prompt("sintesi_comprovacio.md")
        payload = {
            "afirmacio": comprovacio.afirmacio,
            "tipus": comprovacio.tipus,
            "veredicte": comprovacio.veredicte,
            "valor_afirmat": comprovacio.valor_afirmat,
            "valor_real": comprovacio.valor_real,
            "unitat": comprovacio.unitat,
            "diferencia_pct": comprovacio.diferencia_pct,
            "diferencia_punts": comprovacio.diferencia_punts,
            "any": comprovacio.any,
            "valors": [v.model_dump() for v in comprovacio.valors],
            "motiu": comprovacio.motiu,
        }
        missatges: list[ChatCompletionMessageParam] = cast(
            list[ChatCompletionMessageParam],
            [
                {"role": "system", "content": prompt},
                {"role": "user", "content": json.dumps(payload, ensure_ascii=False)},
            ],
        )
        prefixos_repetits = (
            "És correcte",
            "És aproximat",
            "No és correcte",
            "No ho puc comprovar",
        )
        ultim_error: Exception | None = None
        for intent in range(2):
            cru = ""
            try:
                cru = (
                    await self._cridar_alia_rapid(
                        missatges, max_tokens=160, timeout_s=TIMEOUT_AUXILIAR_S
                    )
                ).strip()
                # Netejar cometes o possibles etiquetes duplicades al principi.
                text = cru.strip().strip('"«»').strip()
                text_sense_md = text.replace("**", "").strip()
                for pref in prefixos_repetits:
                    if text_sense_md.startswith(pref):
                        text = re.sub(
                            rf"^(?:\*\*)?{re.escape(pref)}[\.:,!\s]*(?:\*\*)?\s*",
                            "",
                            text,
                            count=1,
                        ).strip()
                        break
                if not text:
                    raise ValueError("`text_resposta` buit en síntesi de comprovació")
                error_xifres = _verificar_xifres_i_etiquetes(text, fets, mostra)
                if error_xifres is not None:
                    raise ValueError(f"Error de verificació numèrica: {error_xifres}")
                return SintesiResposta(
                    text_resposta=text,
                    explicacio=None,
                    frases_veu=_frases_des_de_text(text),
                    visualitzacions=[],
                )
            except Exception as exc:
                ultim_error = exc
                log.warning("Fase 4 comprovació fallida (intent %d/2): %s", intent + 1, exc)
                if intent == 0:
                    extra: list[dict[str, Any]] = []
                    if cru:
                        extra.append({"role": "assistant", "content": cru})
                    extra.append(
                        {
                            "role": "user",
                            "content": (
                                f"Error: {exc}. Cita només les xifres literals del JSON i "
                                "retorna 1 o 2 frases breus en català."
                            ),
                        }
                    )
                    missatges = cast(list[ChatCompletionMessageParam], [*missatges, *extra])

        log.warning("Fase 4 comprovació fallback determinista: %s", ultim_error)
        return _sintesi_fallback(fets)

    async def aclarir(self, pregunta: str, cobertura: str) -> Aclariment:
        prompt = (
            f"{_carregar_prompt('aclariment.md')}\n\n"
            'RECORDATORI FINAL: Respon NOMÉS amb JSON: {"pregunta": "...", "opcions": [...]}.'
        )
        missatges = cast(
            list[ChatCompletionMessageParam],
            [
                {"role": "system", "content": prompt},
                {
                    "role": "user",
                    "content": json.dumps(
                        {"pregunta": pregunta, "cobertura": cobertura}, ensure_ascii=False
                    ),
                },
            ],
        )
        try:
            cru = await self._cridar_alia_rapid(
                missatges, max_tokens=512, timeout_s=TIMEOUT_AUXILIAR_S
            )
            aclariment = Aclariment.model_validate_json(_netejar_bloc_json(cru))
            if aclariment.pregunta.strip() and aclariment.opcions:
                return Aclariment(
                    pregunta=aclariment.pregunta.strip(),
                    opcions=[o.strip() for o in aclariment.opcions if o.strip()][:4],
                )
        except Exception as exc:
            log.warning("aclarir() fallback determinista: %s", exc)
        return Aclariment(
            pregunta="Pots concretar quin indicador o territori de Catalunya vols consultar?",
            opcions=[
                "Quins són els municipis més poblats del Vallès Occidental?",
                "Evolució de la població de Catalunya de 2009 a 2025",
                "Taxa d'atur per comarca entre 2023 i 2024",
            ],
        )

    async def resumir(self, fets: list[Fet]) -> str:
        prompt = _carregar_prompt("resum_informe.md")
        missatges = cast(
            list[ChatCompletionMessageParam],
            [
                {"role": "system", "content": prompt},
                {
                    "role": "user",
                    "content": json.dumps([f.model_dump() for f in fets], ensure_ascii=False),
                },
            ],
        )
        try:
            text = (
                await self._cridar_alia_rapid(
                    missatges, max_tokens=512, timeout_s=TIMEOUT_AUXILIAR_S
                )
            ).strip()
            if text:
                return text
        except Exception as exc:
            log.warning("resumir() fallback determinista: %s", exc)
        return _text_des_de_fets(fets)

    async def redactar(self, fets: list[Fet], pregunta: str, sql: str) -> Redaccio:
        """Transicional hasta G6 (`respondre_pregunta.py` migra a `sintetitzar_resposta`)."""
        sintesi = await self.sintetitzar_resposta(pregunta, sql, [], fets, [])
        return Redaccio(
            text_resposta=sintesi.text_resposta,
            explicacio=sintesi.explicacio,
            frases=sintesi.frases_veu,
        )
