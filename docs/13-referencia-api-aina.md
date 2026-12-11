# 13 · Referencia de la API de Aina (Helmcode)

Resumen técnico de la guía oficial de modelos de AinaHack 2026 aplicado a VIDA. Para parámetros, endpoints y formatos de los modelos, este documento manda sobre `docs/08`.

## Conexión y modelos

Una sola clave sirve para los 6 modelos, todos bajo `https://api.helmcode.com/v1`. Los de texto y audio se llaman con el SDK `openai`; catdecide, con `httpx`.

- **Autenticación:** cabecera `Authorization: Bearer <clave>`. La clave está en `HELMCODE_API_KEY` y nunca va al código ni a Git.
- **Documentación de la API:** [helmcode.com/es/docs/api](https://helmcode.com/es/docs/api). Las fichas de los modelos están en Hugging Face (BSC-LT).

| Modelo (ID) | Endpoint | Para qué | Uso en VIDA | Puerto |
| --- | --- | --- | --- | --- |
| `prelude-9b` | `POST /chat/completions` | Lenguaje con razonamiento y llamada a herramientas | Agente SQL, redacción | `AgentLLMPort` |
| `alia-40b` | `POST /chat/completions` | Lenguaje (rápido o con razonamiento) | Respaldo del agente, resumen del informe | `AgentLLMPort` |
| `salamandra-ta-7b` | `POST /chat/completions` | Traducción ca/es/en | No se usa en la v1 | — |
| `whisper-large-v3-ca` | `POST /audio/transcriptions` | Voz → texto en catalán | Preguntas por voz | `TranscripcioPort` |
| `matxa-tts-ca` | `POST /audio/speech` | Texto → voz en catalán | Respuesta hablada, frases puente | `VeuPort` |
| `catdecide-1` | `POST /systemone` | Decisión: elegir, sí/no, puntuar | Triaje de la pregunta, comandos | `DecisioPort` |

```python
# adapters/outbound/aina/client.py — compartido por llm, stt y tts
from openai import AsyncOpenAI

client = AsyncOpenAI(
    base_url=settings.aina_base_url,      # https://api.helmcode.com/v1
    api_key=settings.helmcode_api_key,
    timeout=180, max_retries=3,           # valores de la guía sin streaming
)
```

## Modelos de lenguaje: prelude-9b y alia-40b

Los dos razonan por defecto. Para el agente de VIDA el razonamiento tiene que quedarse activo: sin él, Prelude suele pedir confirmación en lugar de llamar a la herramienta.

- **Contexto:** 32.768 tokens, compartidos entre el prompt y `max_tokens`. Si se supera, error `400`.
- **Desactivar el razonamiento:** `"chat_template_kwargs": {"enable_thinking": false}`; con el SDK, dentro de `extra_body`.
- **Respuesta:** en `message.content`. El razonamiento va en `message.reasoning_content` y no se enseña al usuario. Hay que comprobar siempre `finish_reason`.
- **Streaming:** `"stream": true`. Primero llegan los fragmentos de `delta.reasoning_content` y después los de `delta.content`. **Sin streaming, las peticiones de más de unos 2 minutos se cortan** (`524`). Timeouts de la guía: 600 s con streaming y 180 s con 3 reintentos sin él.

### Perfiles recomendados por la guía

| Perfil | temperature | top\_p | frequency\_penalty | max\_tokens | Razonamiento | En VIDA |
| --- | --- | --- | --- | --- | --- | --- |
| `prelude-9b` estándar | 0,6 | 0,95 | — | 16.384 | sí | Agente SQL |
| `prelude-9b` rápido | 0,6 | 0,95 | — | 8.192 | no | Redacción, explicación, aclaración |
| `alia-40b` razonamiento | 0,1 | — | 0,2 | 16.384 | sí | Respaldo del agente |
| `alia-40b` rápido | 0,1 | — | — | 8.192 | no | Resumen del informe |

Notas de la guía: ALIA no es fiable en modo rápido para decidir si una frase se deduce de otra, y `frequency_penalty` solo se recomienda con razonamiento.

### Llamada a herramientas (agente SQL)

1. Se envía `tools`: objetos `{"type": "function", "function": {name, description, parameters}}`, con `parameters` en JSON Schema.
2. Si la respuesta trae `message.tool_calls`, se añade ese mensaje del asistente (con sus `tool_calls`) a la conversación.
3. Se ejecuta cada herramienta y se añade un mensaje `{"role": "tool", "tool_call_id": …, "content": <resultado en JSON>}`.
4. Se vuelve a llamar al modelo hasta que responda sin `tool_calls`, o hasta 4 iteraciones.

```python
# adapters/outbound/aina/llm.py — esqueleto del bucle del agente
TOOLS = [
  {"type": "function", "function": {
    "name": "descriu_taula",
    "description": "Retorna les columnes, tipus i etiquetes d'una taula del catàleg",
    "parameters": {"type": "object", "properties": {"nom": {"type": "string"}}, "required": ["nom"]}}},
  {"type": "function", "function": {
    "name": "executa_sql",
    "description": "Executa un SELECT de DuckDB i retorna les 20 primeres files",
    "parameters": {"type": "object", "properties": {"sql": {"type": "string"}}, "required": ["sql"]}}},
]

resp = await client.chat.completions.create(
    model="prelude-9b", messages=messages, tools=TOOLS,
    temperature=0.6, top_p=0.95, max_tokens=16384,   # razonamiento activo (por defecto)
)
msg = resp.choices[0].message
if resp.choices[0].finish_reason == "length" and not msg.content and not msg.tool_calls:
    ...  # el razonamiento se ha comido los tokens: subir max_tokens o pasar a alia-40b
if msg.tool_calls:
    messages.append(msg.model_dump(exclude_none=True))
    for tc in msg.tool_calls:
        resultat = await executar_eina(tc.function.name, json.loads(tc.function.arguments))
        messages.append({"role": "tool", "tool_call_id": tc.id, "content": json.dumps(resultat, ensure_ascii=False)})
```

```python
# redacción en modo rápido
await client.chat.completions.create(
    model="prelude-9b", messages=messages, temperature=0.6, top_p=0.95, max_tokens=8192,
    extra_body={"chat_template_kwargs": {"enable_thinking": False}},
)
```

## Voz: whisper y matxa

Whisper acepta el WAV que enviamos sin convertirlo; el WebM de Chrome no aparece entre los formatos probados. Matxa devuelve MP3 si se pide y recomienda sintetizar frase a frase, como ya hace VIDA.

### whisper-large-v3-ca · `POST /audio/transcriptions`

| Campo | Valor |
| --- | --- |
| Formato de la petición | `multipart/form-data` |
| `model` | `whisper-large-v3-ca` |
| `language` | `ca` |
| `file` | el audio. Formatos que han funcionado: **WAV, MP3, OGG/Opus** |
| Duración | hasta 10 min enteros; más largo o demasiado pesado → `400` |
| Respuesta | JSON con `text` |
| No usar | `response_format=verbose_json` (devuelve el texto vacío); el `json` por defecto funciona |

```python
# adapters/outbound/aina/stt.py
r = await client.audio.transcriptions.create(
    model="whisper-large-v3-ca", language="ca",
    file=("pregunta.wav", audio_bytes, "audio/wav"),
)
text = r.text
```

Si llega un WebM (respaldo), ffmpeg lo convierte antes a OGG/Opus mono: `ffmpeg -i in.webm -ac 1 -c:a libopus -b:a 32k out.ogg`.

### matxa-tts-ca · `POST /audio/speech`

| Campo | Valor |
| --- | --- |
| Formato de la petición | JSON |
| `model` | `matxa-tts-ca` |
| `input` | texto en catalán |
| `voice` | **cadena** de `"0"` a `"7"` |
| `response_format` | `wav` (por defecto, 22.050 Hz) o `mp3`. **VIDA pide `mp3`** |
| `speed` | opcional: `1` normal, `1.5` más rápido |
| Respuesta | audio binario, no JSON |
| Límites | Solo catalán. Las fechas en letras («12 de desembre», no «12/12»). Textos largos: frase a frase |

```python
# adapters/outbound/aina/tts.py
r = await client.audio.speech.create(
    model="matxa-tts-ca", input=frase_normalitzada,
    voice=str(settings.tts_voice), response_format="mp3",
)
mp3 = r.content
```

## CatDecide · `POST /systemone`

CatDecide no clasifica texto libre: responde preguntas cerradas sobre un `state`. El triaje de VIDA es una pregunta `choice` con las 4 intenciones y una opción «no ho diu», y `decided: false` se trata como pregunta ambigua.

- No funciona con el SDK de OpenAI (se llama con `httpx`) y no admite `temperature` ni `max_tokens`.
- **Petición:** `model: "catdecide-1"`, `state` (texto o JSON) y `questions` (un objeto: cada clave es una pregunta con `type`, `instructions` y, si hace falta, `criteria`).
- **Respuesta:** `answers` con una entrada por pregunta: `choice`, `confidence` (probabilidad) y `decided` (`true` = se puede actuar automáticamente).
- **Buenas prácticas:** todas las preguntas sobre el mismo `state` en una sola llamada, descripciones claras e incluir siempre una opción «El text no ho diu».

| `type` | `criteria` | `choice` devuelve | Umbral de ejemplo de la guía |
| --- | --- | --- | --- |
| `choice` | objeto `id: descripció`, 2 o más opciones | el id más probable | 98,6 % |
| `noul` | ninguno | `"true"` o `"false"` | 96,0 % |
| `score` | lista de niveles, de menos a más | índice del nivel (`"0"` = el primero) | 98,5 % (`within_one`) |

### Triaje de VIDA

```python
# adapters/outbound/aina/decide.py
payload = {
  "model": "catdecide-1",
  "state": pregunta,
  "questions": {
    "intencio": {
      "type": "choice",
      "instructions": "Què vol l'usuari amb aquesta pregunta sobre dades obertes de Catalunya?",
      "criteria": {
        "dades": "Demana una xifra, una llista, una comparació o una evolució de dades",
        "informe": "Demana un informe o un document de la conversa",
        "fora_abast": "Parla d'un tema que no té res a veure amb dades de Catalunya",
        "ambigua": "Demana dades però falta el territori, el període o l'indicador",
        "no_ho_diu": "El text no ho diu"
      }
    }
  }
}
r = await http.post(f"{base_url}/systemone", json=payload,
                    headers={"Authorization": f"Bearer {api_key}"}, timeout=30)
ans = r.json()["answers"]["intencio"]   # {"choice": "dades", "confidence": 0.99, "decided": true}
```

| Resultado | Qué hace `RespondrePregunta` |
| --- | --- |
| `dades` y `decided: true` | Agente SQL |
| `informe` y `decided: true` | `GenerarInforme` |
| `fora_abast` y `decided: true` | `estat: fora_abast` (la UI añade 4 preguntas genéricas, D49) |
| `ambigua`, `no_ho_diu` o `decided: false` | `estat: aclariment`; las opciones las redacta prelude-9b en modo rápido |

Los comandos de la visualización guiada (fase 2) usan el mismo esquema: una pregunta `choice` con `seguent`, `anterior`, `ressaltar`, `canviar_grafic`, `repetir` y `no_ho_diu`.

## Errores y límites

La guía no publica límites de uso (rate limits), tamaño máximo de fichero en MB ni el formato JSON completo de los errores, así que los adaptadores tienen que reintentar y traducir los errores por código HTTP.

| Error | Causa | Qué hace VIDA |
| --- | --- | --- |
| `401 Invalid API key` | Clave sin definir, o con comillas o espacios | `GET /salut` marca el modelo como `caigut`; se revisa el `.env` |
| `404 model_not_found` | ID mal escrito, o `catdecide-1` llamado fuera de `/systemone` | Error de configuración: se corrige el ID |
| `400` | Contexto superado (32.768 tokens; 8.192 en salamandra) o audio demasiado largo | Agente: recortar el historial y el catálogo del prompt. Audio: `AUDIO_MASSA_LLARG` |
| `524` | Respuesta larga sin streaming | Activar `stream` o bajar `max_tokens` |
| Respuesta vacía con `finish_reason: length` | El razonamiento ha gastado todos los tokens | Subir `max_tokens` una vez; si se repite, pasar a alia-40b |
| Conexión cortada | Red o servidor | Reintento con `timeout` (`max_retries=3`); si se repite, avisar a la organización |

Los errores que no se recuperan llegan al usuario como `MODEL_NO_DISPONIBLE` o `TEMPS_ESGOTAT`, con el mensaje en catalán.

## Qué cambia en VIDA

La arquitectura no cambia. Sí cambian los parámetros, los timeouts y el formato del triaje que se habían supuesto. **Nada de esto está aplicado al zip**: se aplica en el repo con un commit `docs:` cuando lo decídais.

| Supuesto en la documentación | Según la guía | Cambio | Dónde | Dueño |
| --- | --- | --- | --- | --- |
| Agente con temperatura 0,1 y redacción con 0,4 | Prelude: 0,6 y `top_p` 0,95 | Usar los perfiles de la guía (tabla de perfiles) | `docs/08`, `aina/llm.py` | Gerard |
| Timeout de 20 s por llamada y 45 s por consulta | Con razonamiento hay hasta 16.384 tokens; sin streaming se corta a los \~2 min | Agente con `stream: true`. Los timeouts se fijan tras medir en P4-1 (propuesta: 120 s por llamada y 90 s de presupuesto por consulta) | `docs/08`, `docs/05` (`TEMPS_ESGOTAT`) | Gerard |
| Razonamiento sin especificar | Activo por defecto; sin él Prelude no llama a las herramientas | Agente con razonamiento; redacción, explicación y aclaración sin él (`enable_thinking: false`) | `aina/llm.py` | Gerard |
| catdecide devuelve una etiqueta | Preguntas `choice` sobre un `state`, con `confidence` y `decided` | Triaje como en la sección de CatDecide; `decided: false` = aclaración | `docs/08`, `aina/decide.py` | Gerard |
| WebM de respaldo convertido a WAV | WAV, MP3 y OGG/Opus funcionan; WebM no aparece | Se mantiene WAV desde vad-web. El respaldo convierte a OGG/Opus | `aina/stt.py` | Enric |
| `TTS_VOICE` como número | `voice` es una cadena `"0"`–`"7"`; por defecto devuelve WAV | `str(TTS_VOICE)` y `response_format: "mp3"` siempre | `aina/tts.py` | Enric |
| — | Fechas en letras para matxa | El normalizador ya lo hace; añadir los formatos `dd/mm` y `dd/mm/aaaa` | `aina/normalitzador.py` | Enric |
| Contexto sin límite | 32.768 tokens entre prompt y respuesta | Resumen del catálogo < 4.000 tokens; historial: últimas 3 preguntas | `docs/08`, `cataleg.py` | Aimé |
| Rate limit solo nuestro | La guía no publica límites | Caché en memoria de las 6 preguntas estrella para la demo | `RespondrePregunta` | Aimé |
| «Salamandra 7B no está en la API» (D12) | Está `salamandra-ta-7b`, pero solo traduce | Sin cambio; se anota en D12 | `docs/decisiones.md` | Aimé |
| `reasoning_content` sin tratar | Llega aparte de `content` | No se enseña al usuario ni se guarda; solo va a los logs en modo depuración | `aina/llm.py` | Gerard |

**En el plan:** P4-1 (Gerard, h 0–2) mide la latencia real de prelude-9b con razonamiento. Si una respuesta pasa de 20 s, las frases puente (P9-2) pasan de *Should* a imprescindibles y el agente arranca con alia-40b rápido para las preguntas estrella.

**Fuente:** [Guía de modelos de AinaHack 2026](https://storage.cdn.eurecat.org/PDF/AinaHack/aina-hack-2026-guia-models.html) · [Documentación de la API de Helmcode](https://helmcode.com/es/docs/api)
