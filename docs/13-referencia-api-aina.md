# 13 · Referencia de la API de Aina (AINA Hack 2026 · BSC)

Resumen técnico normativo de la guía oficial de modelos ([`AINA_Hack_2026__Guia_dels_models.html`](../AINA_Hack_2026__Guia_dels_models.html)) aplicado al pipeline definitivo de VIDA (D56–D59). Para endpoints, nombres de modelo, cabeceras y cuotas, este documento es la referencia exacta.

## Conexión, límites y modelos

Una sola clave de equipo sirve para los **5 modelos usados por VIDA**, todos bajo `https://hackathon-api.applied-intelligence.bsc.es/v1` y **todos invocables con el SDK `openai` (`AsyncOpenAI`)**.

- **URL base:** `https://hackathon-api.applied-intelligence.bsc.es/v1`
- **Autenticación:** cabecera `Authorization: Bearer <AINA_API_KEY>`. La clave vive solo en `apps/api/.env` y nunca va al código, frontend ni Git.
- **Límites de uso por equipo:** **60 peticiones por minuto (RPM)** y **20 peticiones simultáneas** (`429` si se supera). La clave caduca el 14 de diciembre de 2026.
- **Chat web de pruebas:** `hackathon.applied-intelligence.bsc.es` (útil para probar prompts en G1).

| Modelo (ID exacto) | Endpoint | Para qué | Uso en VIDA | Puerto |
| --- | --- | --- | --- | --- |
| `alia-40b` | `POST /chat/completions` | Lenguaje (modo rápido o con razonamiento) | **Rápido `A(nr)`:** SQL trivial 1-shot, síntesis + selección visual JSON (Fase 4), aclaraciones, resumen PDF · **Razonamiento `A(r)`:** SQL compleja y respaldo del agente | `AgentLLMPort` |
| `prelude-9b` | `POST /chat/completions` | Lenguaje compacto con razonamiento y llamada a herramientas | **Estándar `P(r)`:** agente SQL con tool calling y primer escalado desde `A(nr)` | `AgentLLMPort` |
| `catdecide-1` | `POST /chat/completions` | Decisión tipada (`choice`, `noul`, `score`) con probabilidades calibradas | **Fase 2A:** cobertura BD + intención + atajo follow-up · **Fase 2B:** complejidad SQL (`score` 0/1/2) | `DecisioPort` |
| `whisper-large-v3-ca` | `POST /audio/transcriptions` | Voz → texto en catalán | Preguntas por voz (Fase 1) | `TranscripcioPort` |
| `matxa-tts-ca` | `POST /audio/speech` | Texto → voz en catalán (`mp3` o `wav`) | Respuesta hablada frase a frase y frases puente (Fase 5) | `VeuPort` |
| `salamandra-ta-7b` | `POST /chat/completions` | Traducción ca/es/en | No se usa en la v1 | — |

```python
# adapters/outbound/aina/client.py — compartido por llm, decide, stt y tts
from openai import AsyncOpenAI

def crear_client(base_url: str, api_key: str, timeout_s: float = 45.0) -> AsyncOpenAI:
    return AsyncOpenAI(
        base_url=base_url,                 # https://hackathon-api.applied-intelligence.bsc.es/v1
        api_key=api_key or "sense-clau",
        timeout=timeout_s,
        max_retries=1,                     # controlado por el orquestador para no congelar 408/429
    )
```

> **Nota sobre `max_retries`:** la guía oficial advierte que el SDK de OpenAI reintenta automáticamente errores `408` y conexión, pudiendo bloquear varios minutos con `max_retries=3`. En VIDA usamos `stream=True` en llamadas con razonamiento y gestionamos el escalado explícitamente en `passos/agent.py`.

---

## CatDecide-1 · `POST /chat/completions` (Fases 2A y 2B)

`catdecide-1` **sí usa `POST /chat/completions` con el SDK `openai`** (no existe `/v1/systemone` en la plataforma del evento). El objeto `{state, questions}` se envía serializado como string JSON dentro de `messages[0].content`, y la respuesta llega como string JSON en `choices[0].message.content`. **No admite `temperature` ni `max_tokens`.**

| `type` | `criteria` | `choice` devuelve | Umbral calibrado de ejemplo (guía) |
| --- | --- | --- | --- |
| `choice` | objeto `id: descripció` (2 o más opciones) | el `id` más probable | ~98,6 % |
| `noul` | ninguno | `"true"` o `"false"` | ~96,0 % |
| `score` | lista de niveles, de menos a más | índice en texto (`"0"`, `"1"`, `"2"`...) | ~98,5 % (`within_one`) |

**Buenas prácticas de la guía aplicadas a VIDA:**
- Separar **2A (plano semántico: cobertura + intención + follow-up)** y **2B (plano técnico: complejidad SQL)** para mantener cada `state` limpio y evitar interferencias entre decisiones dispares.
- Describir siempre cada opción con palabras claras (nunca códigos vacíos) e incluir `"no_ho_diu": "El text no ho diu"` en `choice`.
- El texto del `state` puede influir en la respuesta: no meter tablas crudas ni texto no confiable largo.

### Fase 2A: Triaje de cobertura, intención y atajo follow-up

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

### Fase 2B: Puntuación `score` de complejidad SQL (solo si 2A pide consultar BD)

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

## Modelos de lenguaje: `alia-40b` y `prelude-9b`

Los dos razonan por defecto. **El contexto máximo es de 32.768 tokens** (compartidos entre prompt y `max_tokens`; si la suma lo supera, devuelve `400`).

- **Desactivar el razonamiento:** `extra_body={"chat_template_kwargs": {"enable_thinking": False}}`.
- **Respuesta y razonamiento:** el texto final va en `message.content`; el razonamiento va en `message.reasoning_content` (no mostrar al usuario).
- **Streaming obligatorio con razonamiento:** `stream=True` (en streaming llegan primero `delta.reasoning_content` y luego `delta.content` / `delta.tool_calls`). Sin streaming, las peticiones de más de ~2 min fallan con **`408`**.
- **Advertencias críticas de la guía:**
  - Sin razonamiento, `prelude-9b` suele pedir confirmación en lugar de llamar a las herramientas.
  - En modo rápido (`A(nr)`), `alia-40b` es poco fiable para inferencia lógica compleja (por eso solo se usa para SQL trivial 1-shot con escalado inmediato, redacción/JSON post-SQL y aclaraciones).
  - `frequency_penalty: 0.2` en `alia-40b` solo debe usarse **con razonamiento** (ayuda a evitar bucles de repetición).

### Perfiles exactos en VIDA

| Perfil | Modelo | `temperature` | `top_p` | `frequency_penalty` | `max_tokens` | Razonamiento | `stream` | Uso en VIDA |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `A(nr)` SQL trivial | `alia-40b` | `0.1` | — | — | `1024` | no | no | Fase 3 Nivel 0 (1-shot JSON sin tools) |
| `P(r)` estándar | `prelude-9b` | `0.6` | `0.95` | — | `16384` | **sí** | **sí** | Fase 3 Nivel 1 (agente SQL + tools) |
| `A(r)` razonamiento | `alia-40b` | `0.1` | — | `0.2` | `16384` | **sí** | **sí** | Fase 3 Nivel 2 (SQL compleja y respaldo) |
| `A(nr)` post-SQL | `alia-40b` | `0.1` | — | — | `2048` | no | no | Fase 4 (JSON único: redacción + explicación + frases voz + visualizaciones), aclaración y resumen PDF |

### Ejemplo · Fase 3: Agente SQL con streaming y herramientas (`P(r)` / `A(r)`)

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

# Llamada con stream=True (timeout=45s) y reconstrucción de tool_calls + finish_reason
stream = await client.chat.completions.create(
    model="prelude-9b",                   # o "alia-40b" en Nivel 2
    messages=messages,
    tools=TOOLS,
    temperature=0.6, top_p=0.95,          # en alia-40b (r): temperature=0.1, frequency_penalty=0.2
    max_tokens=16384,
    stream=True,
    timeout=45.0,
)
# Acumular delta.content, delta.tool_calls (por index) y chunk.choices[0].finish_reason.
# Si finish_reason == "length" y no hay content ni tool_calls -> escalar a A(r).
```

### Ejemplo · Fase 4: Llamada única JSON post-SQL (`A(nr)`)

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

## Voz: `whisper-large-v3-ca` y `matxa-tts-ca`

### `whisper-large-v3-ca` · `POST /audio/transcriptions`

| Campo | Valor |
| --- | --- |
| Formato petición | `multipart/form-data` |
| `model` | `whisper-large-v3-ca` |
| `language` | `ca` |
| `file` | **WAV, MP3 o OGG/Opus** (WebM se convierte con `ffmpeg -i in.webm -ac 1 -c:a libopus -b:a 32k out.ogg`) |
| Duración | hasta 10 min enteros; más largo o pesado → `400` |
| No usar | `response_format="verbose_json"` (devuelve texto vacío); usar el `json` por defecto |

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

| Campo | Valor |
| --- | --- |
| Formato petición | JSON |
| `model` | `matxa-tts-ca` |
| `input` | texto en catalán normalizado (sin Markdown; fechas en letras: «12 de desembre», no «12/12») |
| `voice` | **cadena** de `"0"` a `"7"` (`str(settings.tts_voice)`) |
| `response_format` | `mp3` (por defecto devuelve `wav` a 22.050 Hz) |
| `speed` | opcional (`1` normal, `1.5` más rápido) |
| Concurrencia VIDA | frase a frase con `asyncio.Semaphore(2)` para proteger los **60 RPM / 20 concurrentes** |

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

## Errores HTTP y manejo operativo en VIDA

| Error | Causa según la guía | Acción exacta en VIDA |
| --- | --- | --- |
| `401` | Clave inválida, mal definida o URL base equivocada | Revisar `AINA_API_KEY` y `AINA_BASE_URL` (`hackathon-api.applied-intelligence.bsc.es/v1`); `GET /salut` marca `caigut` |
| `403` | ID de model incorrecto o no disponible | Verificar IDs exactos con `GET /v1/models` |
| `400` | Contexto > 32.768 tokens (prompt + `max_tokens`) o audio demasiado largo | Agente: bajar `max_tokens` si el prompt crece y mantener historial en ≤ 3 turnos. Audio: `AUDIO_MASSA_LLARG` |
| `408` | Petición sin streaming > ~2 min (y SDK reintenta solo) | `stream=True` obligatorio en `P(r)` y `A(r)` + timeout 45 s por llamada + `max_retries=1` |
| `429` | Superados **60 req/min** o **20 concurrentes** por equipo | `Semaphore(2)` en TTS, backoff breve en reintentos, sin llamadas redundantes |
| `finish_reason == "length"` vacío | El razonamiento consumió todos los tokens | Escalar a `A(r)` (o error controlado si ya está en `A(r)`) |
| Bucle repetitivo en razonamiento | Pasa con algunos prompts | Mantener `frequency_penalty=0.2` en `A(r)`, vigilar timeout de 45 s |

**Fuente oficial:** [`AINA_Hack_2026__Guia_dels_models.html`](../AINA_Hack_2026__Guia_dels_models.html) · Plataforma BSC (`https://hackathon-api.applied-intelligence.bsc.es/v1`).
