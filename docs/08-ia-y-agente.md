# 08 · IA: modelos Aina y agente

**Parámetros exactos, endpoints y ejemplos: `docs/13-referencia-api-aina.md` (manda sobre este documento).** Todas las llamadas salen del backend (`adapters/outbound/aina/`). La clave `HELMCODE_API_KEY` no sale nunca del servidor.

## Modelos

| Modelo | Uso | Cliente | Puerto |
| --- | --- | --- | --- |
| `prelude-9b` | Agente SQL (tool calling, razonamiento activo) y redacción | `openai` | `AgentLLMPort` |
| `alia-40b` | Respaldo tras 2 fallos seguidos; también para el resumen del informe si prelude no llega | `openai` | `AgentLLMPort` |
| `whisper-large-v3-ca` | Audio → texto | `openai` (`audio.transcriptions`) | `TranscripcioPort` |
| `matxa-tts-ca` | Texto → MP3 (`response_format: "mp3"`; `voice` como cadena `"0"`–`"7"`) | `openai` (`audio.speech`) | `VeuPort` |
| `catdecide-1` | Intención (pregunta `choice`: `dades`, `informe`, `fora_abast`, `ambigua`, `no_ho_diu`; `decided: false` = aclaración) | `httpx` → `/systemone` | `DecisioPort` |

> Los nombres y endpoints vienen de la guía oficial del evento. Antes de la hora 1, confirmar con `GET /salut` (con la clave real) que todos responden.

## Flujo de `RespondrePregunta`

```mermaid
flowchart TB
    A["audio WAV"] -->|whisper| T["pregunta"]
    Q["texto"] --> T
    T --> D{"catdecide"}
    D -->|fora_abast| FA["Resposta estat=fora_abast<br/>(sin sugerencias, D49)"]
    D -->|ambigua| AC["Resposta estat=aclariment<br/>+ opcions"]
    D -->|informe| INF["GenerarInforme sobre la conversación<br/>→ Resposta con informe_id"]
    D -->|dades| AG["Agente prelude-9b"]
    AG -->|descriu_taula| CAT["CatalegPort"]
    AG -->|executa_sql| G["GuardaSQL"] --> DB["DuckDB"]
    DB -->|"error o 0 filas"| AG
    DB -->|ok| DOM["Dominio: perfil → ChartSpec + alternativas · fets"]
    DOM --> RED["prelude-9b redacta<br/>text_resposta · explicacio · frases"]
    RED --> N["normalitzador<br/>números y fechas → palabras"]
    N -->|por frase| TTS["matxa"]
```

## Agente

| Parámetro | Valor |
| --- | --- |
| Iteraciones máximas | 4 |
| Cambio a `alia-40b` | tras 2 fallos seguidos (SQL bloqueada, error de DuckDB o 0 filas) |
| Tools | `descriu_taula(nom: str)`, `executa_sql(sql: str)` |
| Lo que devuelve `executa_sql` al modelo | 20 primeras filas + `files_totals` + columnas, o el mensaje de error |
| Contexto | resumen del catálogo + 3 últimas preguntas y SQL de la conversación |
| Timeout por llamada | Con streaming (sin él, las peticiones de más de ~2 min se cortan). Valores fijados tras medir en G1; propuesta: 120 s por llamada y 90 s por consulta |
| Perfil | Agente: prelude-9b con razonamiento, `temperature` 0,6, `top_p` 0,95, `max_tokens` 16.384 · Redacción: igual pero sin razonamiento y 8.192 · Respaldo: alia-40b con razonamiento, 0,1 |

**Datos crudos para histograma y boxplot.** Si la pregunta pide una distribución, el agente puede devolver valores sin agregar (hasta 100.000 filas, límite de la guarda). El dominio calcula bins y cuartiles; al cliente solo llega lo agregado.

## Regla de oro de los números

El LLM **no inventa números**. La redacción recibe solo `fets` (calculados por `domain/fets.py`) y la pregunta. Lo mismo para el resumen del informe (D24) y el guion de la fase 2.

## Prompts

En `adapters/outbound/aina/prompts/`, en catalán, uno por tarea:

| Fichero | Para |
| --- | --- |
| `agent_sql.md` | Sistema del agente: dialecto DuckDB, solo SELECT, usar vistas `v_*` si existen, alias de columna en snake_case, nunca `SELECT *` |
| `redaccio.md` | Respuesta en catalán, 1–3 frases, Markdown limitado, citar solo `fets` |
| `explicacio.md` | La SQL en palabras para alguien que no sabe SQL |
| `resum_informe.md` | Resumen de un informe a partir de los hechos |
| `aclariment.md` | Una pregunta corta + 2–4 opciones |

La explicación tiene respaldo de plantilla (`origen_explicacio: plantilla`), que se monta a partir del árbol de sqlglot.

## Voz

- **Entrada:** el frontend envía WAV 16 kHz mono (whisper acepta WAV, MP3 y OGG/Opus; `language=ca`). Si llega WebM, ffmpeg lo convierte a OGG/Opus antes de whisper.
- **Salida por frases:** la redacción se parte por frases (`.`, `?`, `!`); cada una se normaliza ("2.000" → "dues mil", "2024" → "dos mil vint-i-quatre", "%" → "per cent") y se sintetiza en orden. Cada frase sale como `event audio`. Al final se concatena el MP3 completo para `audio_url`.
- **Frases puente:** 5 frases que se sintetizan al arrancar el servidor (`/audio/pont`); el cliente reproduce una al azar al entrar en `processant`.
- **Voz por defecto:** `TTS_VOICE` (pendiente de elegir tras escuchar las 8).
