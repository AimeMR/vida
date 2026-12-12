# 13 · Referència de l'API d'Aina (AINA Hack 2026 · BSC)

Resum tècnic normatiu de la guia oficial de models ([`AINA_Hack_2026__Guia_dels_models.html`](../AINA_Hack_2026__Guia_dels_models.html)) aplicat al pipeline definitiu de VIDA (D56–D59). Per a endpoints, noms de model, capçaleres i quotes, aquest document és la referència exacta.

## Connexió, límits i models

Una sola clau d'equip serveix per als **5 models utilitzats per VIDA**, tots sota `https://hackathon-api.applied-intelligence.bsc.es/v1` i **tots invocables amb l'SDK `openai` (`AsyncOpenAI`)**.

- **URL base:** `https://hackathon-api.applied-intelligence.bsc.es/v1`
- **Autenticació:** capçalera `Authorization: Bearer <AINA_API_KEY>`. La clau viu només a `apps/api/.env` i no va mai al codi, al frontend ni a Git.
- **Límits d'ús per equip:** **60 peticions per minut (RPM)** i **20 peticions simultànies** (`429` si se supera). La clau caduca el 14 de desembre de 2026.
- **Xat web de proves:** `hackathon.applied-intelligence.bsc.es` (útil per provar prompts a G1).

| Model (ID exacte) | Endpoint | Per a què | Ús a VIDA | Port |
| --- | --- | --- | --- | --- |
| `alia-40b` | `POST /chat/completions` | Llenguatge (mode ràpid o amb raonament) | **Ràpid `A(nr)`:** SQL trivial 1-shot, síntesi + selecció visual JSON (Fase 4), aclariments, resum PDF · **Raonament `A(r)`:** SQL complexa i respatller de l'agent | `AgentLLMPort` |
| `prelude-9b` | `POST /chat/completions` | Llenguatge compacte amb raonament i crida a eines | **Estàndard `P(r)`:** agent SQL amb tool calling i primer escalat des de `A(nr)` | `AgentLLMPort` |
| `catdecide-1` | `POST /chat/completions` | Decisió tipada (`choice`, `noul`, `score`) amb probabilitats calibrades | **Fase 2A:** cobertura BD + intenció + drecera follow-up · **Fase 2B:** complexitat SQL (`score` 0/1/2) | `DecisioPort` |
| `whisper-large-v3-ca` | `POST /audio/transcriptions` | Veu → text en català | Preguntes per veu (Fase 1) | `TranscripcioPort` |
| `matxa-tts-ca` | `POST /audio/speech` | Text → veu en català (`mp3` o `wav`) | Resposta parlada frase a frase i frases pont (Fase 5) | `VeuPort` |
| `salamandra-ta-7b` | `POST /chat/completions` | Traducció ca/es/en | No es fa servir a la v1 | — |

```python
# adapters/outbound/aina/client.py — compartit per llm, decide, stt i tts
from openai import AsyncOpenAI

def crear_client(base_url: str, api_key: str, timeout_s: float = 45.0) -> AsyncOpenAI:
    return AsyncOpenAI(
        base_url=base_url,                 # https://hackathon-api.applied-intelligence.bsc.es/v1
        api_key=api_key or "sense-clau",
        timeout=timeout_s,
        max_retries=1,                     # controlat per l'orquestrador per no congelar 408/429
    )
```

> **Nota sobre `max_retries`:** la guia oficial adverteix que l'SDK d'OpenAI reintenta automàticament errors `408` i de connexió, cosa que pot bloquejar uns quants minuts amb `max_retries=3`. A VIDA fem servir `stream=True` a les crides amb raonament i gestionem l'escalat explícitament a `passos/agent.py`.

---

## CatDecide-1 · `POST /chat/completions` (Fases 2A i 2B)

`catdecide-1` **sí que fa servir `POST /chat/completions` amb l'SDK `openai`** (no existeix `/v1/systemone` a la plataforma de l'esdeveniment). L'objecte `{state, questions}` s'envia serialitzat com a cadena JSON dins de `messages[0].content`, i la resposta arriba com a cadena JSON a `choices[0].message.content`. **No admet `temperature` ni `max_tokens`.**

| `type` | `criteria` | `choice` retorna | Llindar calibrat d'exemple (guia) |
| --- | --- | --- | --- |
| `choice` | objecte `id: descripció` (2 o més opcions) | l'`id` més probable | ~98,6 % |
| `noul` | cap | `"true"` o `"false"` | ~96,0 % |
| `score` | llista de nivells, de menys a més | índex en text (`"0"`, `"1"`, `"2"`...) | ~98,5 % (`within_one`) |

**Bones pràctiques de la guia aplicades a VIDA:**
- Separar **2A (pla semàntic: cobertura + intenció + follow-up)** i **2B (pla tècnic: complexitat SQL)** per mantenir cada `state` net i evitar interferències entre decisions dispars.
- Descriure sempre cada opció amb paraules clares (mai codis buits) i incloure `"no_ho_diu": "El text no ho diu"` a `choice`.
- El text del `state` pot influir en la resposta: no hi poseu taules crues ni text no confiable llarg.

### Fase 2A: Triatge de cobertura, intenció i drecera follow-up

```python
# adapters/outbound/aina/decide.py — Fase 2A
import json

async def triar(client: AsyncOpenAI, pregunta: str, cobertura_bd: str, torn_previ: dict | None) -> dict:
    state: dict = {"pregunta": pregunta, "cobertura_bd": cobertura_bd}
    questions: dict = {
        "intencio": {
            "type": "choice",
            "instructions": (
                "Analitza `pregunta` tenint en compte les dades disponibles a `cobertura_bd` "
                "(i `torn_anterior` si existeix). Quina és la intenció de l'usuari?"
            ),
            "criteria": {
                "dades": "Demana dades, xifres, comparacions, evolucions o mapes sobre temes que SÍ són a `cobertura_bd` (o continua el `torn_anterior`).",
                "fora_abast": "Demana un tema, indicador o territori que NO existeix a `cobertura_bd` o no té relació amb les dades disponibles.",
                "ambigua": "Sembla relacionada amb `cobertura_bd` però falta l'indicador, el territori o què es vol consultar i no es dedueix del context.",
                "no_ho_diu": "El text no ho diu o no s'entén la petició.",
            },
        }
    }
    if torn_previ is not None:
        state["torn_anterior"] = torn_previ
        questions["nomes_explicacio_previa"] = {
            "type": "noul",
            "instructions": (
                "La `pregunta` es pot respondre exclusivament reformulant, resumint o aclarint "
                "el `torn_anterior` sense cap nou filtre, territori, període ni càlcul nou a la BD?"
            ),
        }

    r = await client.chat.completions.create(
        model="catdecide-1",
        messages=[{"role": "user", "content": json.dumps({"state": state, "questions": questions}, ensure_ascii=False)}],
        timeout=20.0,
    )
    data = json.loads(r.choices[0].message.content or "{}")
    if "error" in data:
        raise RuntimeError(data["error"]["message"])
    return data["answers"]
```

### Fase 2B: Puntuació `score` de complexitat SQL (només si 2A demana consultar BD)

```python
# adapters/outbound/aina/decide.py — Fase 2B
async def puntuar_complexitat(
    client: AsyncOpenAI, pregunta: str, taules_breu: str, historial_sql: list[str]
) -> str:
    peticio = {
        "state": {
            "pregunta": pregunta,
            "taules_disponibles": taules_breu,
            "historial_sql": historial_sql[-3:],
        },
        "questions": {
            "complexitat_sql": {
                "type": "score",
                "instructions": "Quina complexitat SQL en DuckDB requereix respondre `pregunta` amb `taules_disponibles`?",
                "criteria": [
                    "Consulta directa d'una sola taula o vista (filtre simple, top-N o selecció directa sense joins).",
                    "Agregació (GROUP BY), comparativa, piràmide, càlcul de variació o repregunta canviant filtres.",
                    "Encreuament de múltiples taules (JOIN), subconsultes, funcions de finestra o càlcul avançat.",
                ],
            }
        },
    }
    r = await client.chat.completions.create(
        model="catdecide-1",
        messages=[{"role": "user", "content": json.dumps(peticio, ensure_ascii=False)}],
        timeout=15.0,
    )
    data = json.loads(r.choices[0].message.content or "{}")
    idx = data["answers"]["complexitat_sql"]["choice"]   # "0", "1" o "2"
    return {"0": "trivial", "1": "estandard", "2": "complexa"}.get(idx, "estandard")
```

---

## Models de llenguatge: `alia-40b` i `prelude-9b`

Tots dos raonen per defecte. **El context màxim és de 32.768 tokens** (compartits entre prompt i `max_tokens`; si la suma ho supera, retorna `400`).

- **Desactivar el raonament:** `extra_body={"chat_template_kwargs": {"enable_thinking": False}}`.
- **Resposta i raonament:** el text final va a `message.content`; el raonament va a `message.reasoning_content` (no mostrar a l'usuari).
- **Streaming obligatori amb raonament:** `stream=True` (en streaming arriben primer `delta.reasoning_content` i després `delta.content` / `delta.tool_calls`). Sense streaming, les peticions de més de ~2 min fallen amb **`408`**.
- **Advertiments crítics de la guia:**
  - Sense raonament, `prelude-9b` sol demanar confirmació en lloc de cridar les eines.
  - En mode ràpid (`A(nr)`), `alia-40b` és poc fiable per a inferència lògica complexa (per això només es fa servir per a SQL trivial 1-shot amb escalat immediat, redacció/JSON post-SQL i aclariments).
  - `frequency_penalty: 0.2` a `alia-40b` només s'ha de fer servir **amb raonament** (ajuda a evitar bucles de repetició).

### Perfils exactes a VIDA

| Perfil | Model | `temperature` | `top_p` | `frequency_penalty` | `max_tokens` | Raonament | `stream` | Ús a VIDA |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `A(nr)` SQL trivial | `alia-40b` | `0.1` | — | — | `1024` | no | no | Fase 3 Nivell 0 (1-shot JSON sense tools) |
| `P(r)` estàndard | `prelude-9b` | `0.6` | `0.95` | — | `16384` | **sí** | **sí** | Fase 3 Nivell 1 (agent SQL + tools) |
| `A(r)` raonament | `alia-40b` | `0.1` | — | `0.2` | `16384` | **sí** | **sí** | Fase 3 Nivell 2 (SQL complexa i respatller) |
| `A(nr)` post-SQL | `alia-40b` | `0.1` | — | — | `2048` | no | no | Fase 4 (JSON únic: redacció + explicació + frases veu + visualitzacions), aclariment i resum PDF |

### Exemple · Fase 3: Agent SQL amb streaming i eines (`P(r)` / `A(r)`)

```python
TOOLS = [
    {
        "type": "function",
        "function": {
            "name": "executa_sql",
            "description": "Valida i executa un SELECT de DuckDB i retorna les 20 primeres files + files_totals",
            "parameters": {"type": "object", "properties": {"sql": {"type": "string"}}, "required": ["sql"]},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "descriu_taula",
            "description": "Retorna el detall complet de columnes i cobertura d'una taula del catàleg",
            "parameters": {"type": "object", "properties": {"nom": {"type": "string"}}, "required": ["nom"]},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "declarar_fora_cobertura",
            "description": "Crida aquesta eina si l'any, municipi o indicador demanat no existeix a la cobertura de la BD",
            "parameters": {
                "type": "object",
                "properties": {"motiu": {"type": "string", "description": "Explicació clara en català de què falta i què cobreix la BD"}},
                "required": ["motiu"],
            },
        },
    },
]

# Crida amb stream=True (timeout=45s) i reconstrucció de tool_calls + finish_reason
stream = await client.chat.completions.create(
    model="prelude-9b",                   # o "alia-40b" al Nivell 2
    messages=messages,
    tools=TOOLS,
    temperature=0.6, top_p=0.95,          # a alia-40b (r): temperature=0.1, frequency_penalty=0.2
    max_tokens=16384,
    stream=True,
    timeout=45.0,
)
# Acumular delta.content, delta.tool_calls (per index) i chunk.choices[0].finish_reason.
# Si finish_reason == "length" i no hi ha content ni tool_calls -> escalar a A(r).
```

### Exemple · Fase 4: Crida única JSON post-SQL (`A(nr)`)

```python
r = await client.chat.completions.create(
    model="alia-40b",
    messages=[
        {"role": "system", "content": prompt_sintesi_visualitzacio},
        {"role": "user", "content": json.dumps(payload_compacte, ensure_ascii=False)},
    ],
    temperature=0.1,
    max_tokens=2048,
    extra_body={"chat_template_kwargs": {"enable_thinking": False}},
    timeout=30.0,
)
sintesi = SintesiResposta.model_validate_json(_netejar_bloc_json(r.choices[0].message.content or ""))
```

---

## Veu: `whisper-large-v3-ca` i `matxa-tts-ca`

### `whisper-large-v3-ca` · `POST /audio/transcriptions`

| Camp | Valor |
| --- | --- |
| Format petició | `multipart/form-data` |
| `model` | `whisper-large-v3-ca` |
| `language` | `ca` |
| `file` | **WAV, MP3 o OGG/Opus** (WebM es converteix amb `ffmpeg -i in.webm -ac 1 -c:a libopus -b:a 32k out.ogg`) |
| Durada | fins a 10 min sencers; més llarg o pesat → `400` |
| No fer servir | `response_format="verbose_json"` (retorna text buit); fer servir el `json` per defecte |

```python
r = await client.audio.transcriptions.create(
    model="whisper-large-v3-ca",
    language="ca",
    file=("pregunta.wav", audio_bytes, "audio/wav"),
    timeout=30.0,
)
text = r.text
```

### `matxa-tts-ca` · `POST /audio/speech`

| Camp | Valor |
| --- | --- |
| Format petició | JSON |
| `model` | `matxa-tts-ca` |
| `input` | text en català normalitzat (sense Markdown; dates en lletres: «12 de desembre», no «12/12») |
| `voice` | **cadena** de `"0"` a `"7"` (`str(settings.tts_voice)`) |
| `response_format` | `mp3` (per defecte retorna `wav` a 22.050 Hz) |
| `speed` | opcional (`1` normal, `1.5` més ràpid) |
| Concurrència VIDA | frase a frase amb `asyncio.Semaphore(2)` per protegir els **60 RPM / 20 concurrents** |

```python
async with semaphore_tts:   # asyncio.Semaphore(2)
    r = await client.audio.speech.create(
        model="matxa-tts-ca",
        input=frase_normalitzada,
        voice=str(settings.tts_voice),
        response_format="mp3",
        timeout=30.0,
    )
    mp3_bytes = r.content
```

---

## Errors HTTP i gestió operativa a VIDA

| Error | Causa segons la guia | Acció exacta a VIDA |
| --- | --- | --- |
| `401` | Clau invàlida, mal definida o URL base equivocada | Revisar `AINA_API_KEY` i `AINA_BASE_URL` (`hackathon-api.applied-intelligence.bsc.es/v1`); `GET /salut` marca `caigut` |
| `403` | ID de model incorrecte o no disponible | Verificar IDs exactes amb `GET /v1/models` |
| `400` | Context > 32.768 tokens (prompt + `max_tokens`) o àudio massa llarg | Agent: baixar `max_tokens` si el prompt creix i mantenir l'historial en ≤ 3 torns. Àudio: `AUDIO_MASSA_LLARG` |
| `408` | Petició sense streaming > ~2 min (i l'SDK reintenta sol) | `stream=True` obligatori a `P(r)` i `A(r)` + timeout 45 s per crida + `max_retries=1` |
| `429` | Superats **60 req/min** o **20 concurrents** per equip | `Semaphore(2)` a TTS, backoff breu en reintents, sense crides redundants |
| `finish_reason == "length"` buit | El raonament ha consumit tots els tokens | Escalar a `A(r)` (o error controlat si ja és a `A(r)`) |
| Bucle repetitiu en raonament | Passa amb alguns prompts | Mantenir `frequency_penalty=0.2` a `A(r)`, vigilar timeout de 45 s |

**Font oficial:** [`AINA_Hack_2026__Guia_dels_models.html`](../AINA_Hack_2026__Guia_dels_models.html) · Plataforma BSC (`https://hackathon-api.applied-intelligence.bsc.es/v1`).
