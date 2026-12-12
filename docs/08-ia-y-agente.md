# 08 · IA: Pipeline agéntico definitivo y modelos AINA

> **Especificación normativa del pipeline de respuestas (D56–D60).** Todos los parámetros exactos de conexión y ejemplos de código Python de los modelos están en [`docs/13-referencia-api-aina.md`](13-referencia-api-aina.md). Todas las llamadas a modelos salen exclusivamente del backend (`adapters/outbound/aina/`); `AINA_API_KEY` nunca sale del servidor.
>
> **Alcance:** este pipeline cubre íntegramente la **generación de respuestas visualizables y locución para el frontend**. La generación de informes PDF (`POST /informes`) se activa manualmente desde el frontend y no forma parte del router de respuestas (D59). No se hardcodean ni cachean preguntas estrella: todo el flujo es general sobre el catálogo de la BD (D56).

---

## 1. Modelos asignados

| Modelo (ID exacto) | Modo / Perfil | Rol en VIDA | Cliente | Puerto |
| --- | --- | --- | --- | --- |
| `whisper-large-v3-ca` | `language="ca"`, `json` | Transcripción de voz → texto (Fase 1) | `AsyncOpenAI` (`audio.transcriptions`) | `TranscripcioPort` |
| `catdecide-1` | `/chat/completions` (JSON tipado, sin `temperature`/`max_tokens`) | **Fase 2A:** triaje de cobertura BD, intención y atajo de follow-up · **Fase 2B:** puntuación `score` de complejidad SQL (`0/1/2`) | `AsyncOpenAI` (`chat.completions`) | `DecisioPort` |
| `alia-40b` | **Rápido `A(nr)`** (`enable_thinking=False`, `temp=0.1`) | • **Fase 3 (Nivel 0):** SQL 1-shot sin tools<br/>• **Fase 4:** JSON único post-SQL (redacción + explicación + frases voz + selección de visualizaciones)<br/>• Aclaraciones (`ambigua`) y resumen de informe PDF manual | `AsyncOpenAI` (`chat.completions`) | `AgentLLMPort` |
| `prelude-9b` | **Estándar `P(r)`** (razonamiento activo, `temp=0.6`, `top_p=0.95`, `max_tokens=16384`, `stream=True`) | **Fase 3 (Nivel 1):** agente SQL con tool calling (`executa_sql`, `descriu_taula`) y primer escalado desde `A(nr)` | `AsyncOpenAI` (`chat.completions`) | `AgentLLMPort` |
| `alia-40b` | **Razonamiento `A(r)`** (razonamiento activo, `temp=0.1`, `frequency_penalty=0.2`, `max_tokens=16384`, `stream=True`) | **Fase 3 (Nivel 2):** agente SQL para consultas complejas y respaldo final tras fallos de `P(r)` | `AsyncOpenAI` (`chat.completions`) | `AgentLLMPort` |
| `matxa-tts-ca` | `response_format="mp3"`, `voice="0".."7"` | **Fase 5:** síntesis de voz frase a frase en paralelo (`Semaphore(2)`) | `AsyncOpenAI` (`audio.speech`) | `VeuPort` |

---

## 2. Diagrama definitivo del pipeline agéntico

```mermaid
flowchart TB
    subgraph S1["1. Entrada (Veu o Text)"]
        UV["Usuari · Veu (WAV 16kHz)"] --> W["whisper-large-v3-ca (STT)\nlanguage=ca · format json"]
        UT["Usuari · Text"] --> Q["Context d'entrada\nPregunta + historial (últims 3 torns ok)"]
        W -->|"event: transcripcio"| Q
    end

    subgraph S2A["2A. Triatge de cobertura i intenció · catdecide-1"]
        Q --> DEC1["catdecide-1 (/chat/completions)\nState: pregunta + resum cobertura BD (+ resum torn previ)\n• intencio (choice): dades | fora_abast | ambigua | no_ho_diu\n• nomes_explicacio_previa (noul, només si hi ha historial)"]
    end

    DEC1 -->|fora_abast| FA["estat = fora_abast\nAdverteix que no és a les dades + cobertura disponible"]
    DEC1 -->|"ambigua / no_ho_diu"| ACL["alia-40b (nr)\nPregunta curta + 2-4 opcions (aclariment)"]

    subgraph S2B["2B. Complexitat SQL · catdecide-1 (només si cal consultar BD)"]
        DEC1 -->|"dades (o fail-open)"| DEC2["catdecide-1 (/chat/completions)\nState: pregunta (+ últimes SQLs) + llista taules/vistes\n• complexitat_sql (score): 0 trivial | 1 estàndard | 2 complexa"]
    end

    subgraph S3["3. Agent SQL escalonat (màx. 4 intents · escalat cap amunt)"]
        DEC2 -->|"0 · trivial (1 taula)"| ANR["alia-40b (nr)\n1-shot SQL sense tools\n(temp=0.1 · enable_thinking=False)"]
        DEC2 -->|"1 · estàndard (o fail-open)"| PR["prelude-9b (r)\nstream=True + tools\n(temp=0.6 · top_p=0.95)"]
        DEC2 -->|"2 · complexa"| AR["alia-40b (r)\nstream=True + tools\n(temp=0.1 · freq_penalty=0.2)"]

        ANR -->|"fora_cobertura declarat"| SD["estat = sense_dades\nExplica què falta vs cobertura de la BD"]
        PR -->|"fora_cobertura declarat"| SD
        AR -->|"fora_cobertura declarat"| SD

        ANR -->|SQL| GUARD["GuardaSQL (sqlglot)\nSELECT/WITH · whitelist · LIMIT 100k"]
        PR -->|SQL| GUARD
        AR -->|SQL| GUARD

        GUARD -->|bloquejada| ESC{"Gestió d'error i escalat\n(ANR -> PR -> AR · màx. 4 intents)"}
        GUARD -->|vàlida| DDB["DuckDB (read_only + timeout)"]
        DDB -->|"error SQL"| ESC
        DDB -->|"0 files (màx. 1 verificació filtre)"| ZERO{"Segon intent amb 0 files?"}
        ZERO -->|No| ESC
        ZERO -->|Sí| SD

        ESC -->|"escala a PR"| PR
        ESC -->|"escala a AR"| AR
        ESC -->|"totes bloquejades"| BLK["Error SSE: SQL_BLOQUEJADA"]
        ESC -->|"intents esgotats"| SD
    end

    subgraph S4["4. Síntesi i selecció de visualitzacions"]
        DDB -->|"Resultat (>0 files)"| PREP["Capa Python determinista\nEsquema + fets (màx/mín/total/variació) + mostra (<=20 files)"]
        DEC1 -->|"dades + nomes_explicacio_previa (decided=true)"| PREV["Reutilitza fets + mostra\ndel torn anterior (sense SQL)"]
        PREP --> POST["alia-40b (nr) · 1 crida JSON estructurat\ntext_resposta · explicacio · frases_veu · visualitzacions"]
        PREV --> POST

        POST -->|"JSON vàlid"| ASM["Validació i assemblatge Python\nValida columnes + estadistica/mostreig/geo -> ChartSpec"]
        POST -->|"JSON invàlid (1 reintent)"| FB_POST["Fallback determinista\nResum des de fets + plantilla SQL + taula"]
    end

    subgraph S5["5. Entrega SSE i Veu en paral·lel al FrontEnd"]
        ASM --> SSE["SSE: event resultat\n(text + SQL + ChartSpec + alternatives + taula + fonts)"]
        FB_POST --> SSE
        FA --> SSE
        ACL --> SSE
        SD --> SSE

        POST -->|"si resposta_veu=true"| NORM["normalitzador.py\nSense Markdown · dates, números i % en lletra"]
        FA -.->|"si resposta_veu=true"| NORM
        ACL -.->|"si resposta_veu=true"| NORM
        SD -.->|"si resposta_veu=true"| NORM

        NORM -->|"frase a frase (concurrència màx. 2)"| TTS["matxa-tts-ca (MP3 · voice 0-7)"]
        TTS -->|"SSE: event audio"| FE["FrontEnd\nVisualització + Taula + AudioQueue"]
        SSE --> FE
        BLK --> FE
    end
```

---

## 3. Especificación detallada por fase

### Fase 1 · Entrada y contexto conversacional
- **Voz:** `whisper-large-v3-ca` (`language="ca"`, `file=("pregunta.wav", audio_bytes, "audio/wav")`; si llega WebM, `ffmpeg` lo convierte a OGG/Opus mono). Emite `event: transcripcio`.
- **Texto:** salta `whisper-large-v3-ca`.
- **Historial:** se recuperan de `ConversesPort` los últimos **3 turnos con `estat == "ok"`** de la conversación (`pregunta`, `text_resposta`, `consulta.sql` y el `consulta_id` del último turno para poder cargar su `Resultat` desde Parquet si se activa el atajo de follow-up).

---

### Fase 2A · Triaje de cobertura e intención (`catdecide-1`, Barrera 1 de BD acotada)

Se realiza una llamada limpia a `catdecide-1` (solo decisiones del plano semántico del usuario; **no** se mezcla aquí la complejidad SQL).

- **`state` enviado:** objeto JSON (o texto estructurado) con:
  - `pregunta`: texto exacto del usuario.
  - `cobertura_bd`: salida compacta de `CatalegPort.cobertura()` (~150–250 palabras listando temáticas, indicadores, ámbito territorial y rangos de años reales de la BD).
  - `torn_anterior` *(solo si existe turno previo `ok`)*: `{pregunta_previa, text_resposta_previa, columnes_previes}`.
- **Preguntas en la llamada:**
  1. `intencio` (`type: "choice"`):
     - `dades`: *"Demana xifres, llistes, comparacions, evolucions o mapes sobre indicadors que SÍ formen part de `cobertura_bd` (o una repregunta sobre el `torn_anterior`)."*
     - `fora_abast`: *"Demana un tema, territori o indicador que NO existeix a `cobertura_bd` (ex.: trànsit, temps, futbol, preus de lloguer, altres països) o no té relació amb dades públiques de Catalunya."*
     - `ambigua`: *"Sembla relacionada amb `cobertura_bd`, però manca informació essencial (l'indicador, el territori o què es vol comparar) i no es pot deduir del `torn_anterior`."*
     - `no_ho_diu`: *"El text no ho diu o no s'entén la petició."*
  2. `nomes_explicacio_previa` (`type: "noul"`, **solo incluida si hay `torn_anterior`**):
     - *"La pregunta actual es pot respondre exclusivament reformulant, resumint o aclarint el `torn_anterior` sense aplicar cap nou filtre, ordenació, territori, període ni càlcul nou sobre la base de dades?"*

- **Reglas exactas de enrutamiento en 2A:**
  1. **Fail-open:** si `catdecide-1` falla (excepción de red, timeout > 20 s, `429`/`5xx` o JSON malformado) → se continúa como `intencio="dades"`, `nomes_explicacio_previa=False`.
  2. Si `intencio == "fora_abast"` y `confidence >= 0.75` → corta inmediatamente y devuelve `Resposta(estat="fora_abast")` con un mensaje claro en catalán advirtiendo que el tema no está en los datos e indicando qué temáticas cubre la BD.
  3. Si `intencio == "dades"` y `confidence >= 0.80`:
     - Si existe `nomes_explicacio_previa` con **`decided == True` y `choice == "true"`** → **Atajo follow-up**: se carga el último `Resultat` desde `ConversesPort.resultat(ultim_id)`, se reutilizan sus `fets` y muestra (≤ 20 filas) y se salta directamente a **Fase 4** (sin consultar DuckDB).
     - En cualquier otro caso → pasa a **Fase 2B**.
  4. En el resto de casos (`ambigua`, `no_ho_diu`, o `dades` con `confidence < 0.80`) → `alia-40b (nr)` genera `Aclariment` (`pregunta` + 2–4 `opcions`, prompt `aclariment.md`) → `Resposta(estat="aclariment")`.

> **Por qué `confidence >= 0.80` en `dades` y `decided == True` en `nomes_explicacio_previa`:** según la guía oficial, el umbral calibrado de `decided` en `choice` es ~98,6 %, demasiado estricto para una clasificación abierta de preguntas naturales (un 94 % de confianza devolvería `decided: false`). En cambio, para saltarse DuckDB en un follow-up (`noul`, umbral ~96 %), sí exigimos `decided == True` para no responder nunca con datos obsoletos ante un cambio de filtro.

---

### Fase 2B · Clasificación de complejidad SQL (`catdecide-1`, condicional)

Solo se ejecuta cuando Fase 2A confirma que hay que consultar DuckDB. Tiene un `state` pequeño y dedicado, sin ruido de cobertura general:

- **`state` enviado:** `{pregunta, historial_sql (últimes 3 SQL si n'hi ha), taules_disponibles (nom + descripció breu de cada taula/vista)}`.
- **Pregunta única (`type: "score"`):**
  - `complexitat_sql`: *"Quina complexitat tècnica té la consulta SQL de DuckDB necessària per respondre aquesta pregunta amb `taules_disponibles`?"*
  - `criteria` (de menos a más):
    - `"0"` (`trivial`): *"Consulta directa sobre una sola taula o vista ja preparada (filtre simple, ordenació, top-N o selecció directa sense joins)."*
    - `"1"` (`estandard`): *"Agregació (GROUP BY), comparativa, piràmide, càlcul de variacions, o repregunta que modifica filtres o territori sobre la consulta anterior."*
    - `"2"` (`complexa`): *"Encreuament de múltiples taules (JOIN), subconsultes, funcions de finestra o càlculs estadístics/multidimensionals complexos."*
- **Mapeo:** `"0"` → `trivial` (`A(nr)`), `"1"` → `estandard` (`P(r)`), `"2"` → `complexa` (`A(r)`).
- **Fail-open:** si 2B falla o excede 15 s → `estandard` (`P(r)`).

---

### Fase 3 · Agente SQL escalonado y Barrera 2 de BD acotada

#### Presupuesto y escalado unidireccional (`A(nr)` → `P(r)` → `A(r)`)
- **Tope global:** **máximo 4 intentos de ejecución/llamada SQL** en total (entre todos los tiers).
- **Contexto inyectado en el system prompt:** salida completa de `CatalegPort.esquema_complet()` (las tablas/vistas con columnas, tipos, etiquetas y bloque `cobertura`: años disponibles, ámbito territorial, restricciones) + reglas DuckDB (`periode` en lugar de `any`, códigos Idescat `VARCHAR` con ceros a la izquierda, prohibido `SELECT *`, priorizar vistas `v_*`). Mientras quepa en ≤ 4.000 tokens se inyecta completo para acertar en el intento 1 sin gastar una vuelta en `descriu_taula`.
- **Historial:** últimos 3 turnos `ok` (`user`: pregunta · `assistant`: SQL usada).

| Tier | Modelo | Modo | Comportamiento exacto | Regla de escalado |
| --- | --- | --- | --- | --- |
| **Nivel 0 (`trivial`)** | `alia-40b` | `A(nr)`: `temp=0.1`, `max_tokens=1024`, `enable_thinking=False`, **sin tools** | Prompt `sql_trivial.md`. Devuelve JSON `{"estat": "sql", "sql": "SELECT ..."}` o `{"estat": "fora_cobertura", "motiu": "..."}`. 1 solo disparo. | Si el JSON falla, `GuardaSQL` bloquea, DuckDB da error o devuelve 0 filas → **escala inmediatamente a Nivel 1 (`P(r)`)** inyectando la SQL fallida y el error. |
| **Nivel 1 (`estandard`)** | `prelude-9b` | `P(r)`: `temp=0.6`, `top_p=0.95`, `max_tokens=16384`, `stream=True`, **razonamiento activo + tools** | Prompt `agent_sql.md`. Tools: `executa_sql(sql)`, `descriu_taula(nom)` y `declarar_fora_cobertura(motiu)`. Timeout 45 s por llamada. | Tras **2 fallos en `P(r)`** (error DuckDB, bloqueada por guarda, timeout 45 s o `finish_reason=="length"` vacío) → **escala a Nivel 2 (`A(r)`)** conservando el historial de errores del bucle. |
| **Nivel 2 (`complexa`)** | `alia-40b` | `A(r)`: `temp=0.1`, `frequency_penalty=0.2`, `max_tokens=16384`, `stream=True`, **razonamiento activo + tools** | Mismo prompt y tools que `P(r)`. Timeout 45 s por llamada. | Consume los intentos restantes hasta el tope global de **4 intentos**. |

#### Seguridad obligatoria (`GuardaSQL`)
- Toda sentencia SQL propuesta (venga de `A(nr)`, `P(r)` o `A(r)`) pasa obligatoriamente por `GuardaSQLPort.validar(sql, consulta_id)` (`sqlglot`, dialecto DuckDB: 1 sentencia `SELECT`/`WITH`, lista blanca de `CatalegPort.taules()`, sin `ATTACH`/`COPY`/`PRAGMA`/`read_*`/`glob`/`httpfs`, `LIMIT 100000`) antes de `ConsultaDadesPort.executar()` (`read_only=True`, `SQL_TIMEOUT_S`).
- Si todos los intentos ejecutados acabaron en `SqlBloquejada` → se lanza `SqlBloquejada` (evento SSE `error: SQL_BLOQUEJADA` y queda registrada en `GET /seguretat/bloquejades`).

#### Barrera 2: detección explícita de datos inexistentes en la BD
1. **Declaración explícita `fora_cobertura`:** si el modelo detecta en los metadatos de cobertura del esquema que el año, municipio o indicador concreto no existe (p. ej. *«Renda del 2025»* cuando `renda_municipis` llega a 2023, *«Població del 2018»*, o un municipio de < 5.000 hab. en renta), llama a `declarar_fora_cobertura(motiu)` (o devuelve `estat: "fora_cobertura"` en Nivel 0). El bucle **corta de inmediato sin malgastar reintentos** y devuelve `Resposta(estat="sense_dades", text_resposta=motiu)`.
2. **Consulta válida con 0 filas en DuckDB:**
   - **1.ª vez con 0 filas:** se devuelve al modelo el mensaje `"La consulta és vàlida però ha retornat 0 files. Comprova accents, majúscules (fes servir ILIKE), codis amb zeros o si el període/municipi no existeix a la cobertura."` para permitir **como máximo 1 verificación de filtro/topónimo**.
   - **2.ª vez con 0 filas (o si declara `fora_cobertura`):** corta y devuelve `Resposta(estat="sense_dades")` explicando que no hay registros para ese criterio dentro de la cobertura de la BD.

---

### Fase 4 · Preparación Python + Agente Post-SQL (`alia-40b` rápido) + Ensamblado `ChartSpec`

#### 4.1. Preparación compacta en Python (nunca la tabla cruda entera)
A partir de `Resultat` (o del `Resultat` previo si viene del atajo de follow-up), Python construye:
- `esquema_resultat`: lista de columnas `{camp, etiqueta, tipus, unitat}` + `files_totals`.
- `fets`: calculados determinísticamente por `domain/fets.py` (máximo, mínimo, total, media/variación si aplica, rango temporal).
- `mostra`: primeras **≤ 20 filas** de `Resultat.files`.

> **Regla de oro de los números (D24, D58):** el LLM **nunca** ve 947 ni 100.000 filas (protege los 32.768 tokens de contexto) y **nunca inventa ni calcula cifras**: solo cita valores presentes en `fets` o en `mostra`.

#### 4.2. Llamada única JSON a `alia-40b` rápido (`A(nr)`)
- **Parámetros:** `model="alia-40b"`, `temperature=0.1`, `max_tokens=2048`, `extra_body={"chat_template_kwargs": {"enable_thinking": False}}`.
- **Prompt:** `sintesi_visualitzacio.md`. Recibe: `pregunta`, `sql` (o `null` en atajo follow-up), `esquema_resultat`, `fets`, `mostra`, `tipus_preferit` (opcional) y la lista concisa de los 16 tipos de gráfico válidos (`docs/06`).
- **Esquema JSON de salida obligatorio (`SintesiResposta`):**

```json
{
  "text_resposta": "**Terrassa** és el municipi més poblat del Vallès Occidental amb 225.277 habitants.",
  "explicacio": "S'ha consultat el padró municipal de l'últim any disponible filtrant per la comarca del Vallès Occidental i ordenant de més a menys població.",
  "frases_veu": [
    "Terrassa és el municipi més poblat del Vallès Occidental amb 225.277 habitants.",
    "El segueixen Sabadell i Sant Cugat del Vallès."
  ],
  "visualitzacions": [
    {
      "tipus": "barres",
      "titol": "Municipis més poblats del Vallès Occidental",
      "subtitol": "Any 2025 · habitants",
      "puntuacio": 0.95,
      "motiu": "Compara la població entre els municipis de la comarca.",
      "codificacio": {
        "x": "municipi",
        "y": ["poblacio"],
        "serie": null,
        "mida": null,
        "jerarquia": []
      },
      "opcions": {
        "orientacio": "horitzontal",
        "apilat": false,
        "ordre": "desc",
        "mode_mapa": null
      }
    }
  ]
}
```

- **Nota en atajo de follow-up (`nomes_explicacio_previa`):** si no hubo SQL nueva, `visualitzacions` puede devolverse vacío o reutilizando la visualización del turno previo (en el SSE se entrega la nueva `text_resposta` + `frases_veu` sin romper ni vaciar la tarjeta anterior).

#### 4.3. Validación, ensamblado y degradación en Python (`domain/visualitzacio.py`)
1. **Parseo JSON:** se valida con Pydantic (`SintesiResposta`). Si viene envuelto en ```json ... ``` se limpia; si falla la validación, se hace **1 reintento** pasando el error de esquema al mismo `A(nr)`.
2. **Validación estructural y cálculo numérico/geo (`visualitzacio.py`):**
   - Verifica cada `PropostaVisualitzacio` contra `Resultat.columnes` (detalles en [`docs/06-visualizacion.md`](06-visualizacion.md)).
   - Descarta propuestas incoherentes o con columnas inexistentes.
   - Delega cálculos exactos a `estadistica.py` (bins de histograma, cuartiles de boxplot, signo negativo de `homes` en pirámide), `mostreig.py` (LTTB / `top_n` > 2.000 filas) y `geo.py` (`geo.capes` con códigos Idescat).
   - El primer `ChartSpec` válido pasa a `principal` y los siguientes (máx. 3) a `alternatives`. Si ninguno supera la validación → `principal = ChartSpec(tipus="taula")`.
3. **Fallback determinista si el 2.º intento JSON también falla:**
   - `text_resposta`: plantilla determinista generada desde `fets`.
   - `explicacio`: plantilla desde `sqlglot` (`origen_explicacio = "plantilla"`).
   - `frases_veu`: `[text_resposta]` sin Markdown.
   - `visualitzacio`: `ChartSpec(tipus="taula")`.

---

### Fase 5 · Entrega SSE y Voz en paralelo (`matxa-tts-ca`)
- En cuanto Fase 4 termina, `RespondrePregunta` emite **`event: resultat`** por SSE con la `Resposta` completa (`text_resposta`, `consulta`, `visualitzacio`, `taula`, `fonts`, `temps_ms`).
- **En paralelo** (sin bloquear `event: resultat`), si `resposta_veu == True`:
  - También se pueden locutar los mensajes cortos de `fora_abast`, `aclariment` y `sense_dades`.
  - Cada frase de `frases_veu` pasa por `adapters/outbound/aina/normalitzador.py` (elimina cualquier resto de Markdown, expande fechas `12/12` → `12 de desembre`, números, `%` y símbolos).
  - Se sintetiza con `matxa-tts-ca` (`voice=str(TTS_VOICE)`, `response_format="mp3"`) **frase a frase**, con un semáforo **`asyncio.Semaphore(2)`** para emitir `event: audio` en orden estricto (`ordre: 1..n`) sin saturar el límite de 60 RPM / 20 concurrentes.
  - Al terminar todas las frases, se concatena el MP3 final para `audio_url` y se emite `event: fi`.
  - Si Matxa falla en alguna frase, se registra warning y **la respuesta visual/escrita sigue entregándose con normalidad**.

---

### Modo comprobador (`docs/23`)

Si la frase es una afirmación con una cifra (regla en Python `es_afirmacio` o intención `afirmacio` de `catdecide-1`) o llega con `mode: "comprovar"`, el pipeline cambia en tres puntos:

1. **Extracción** con `alia-40b` (`prompts/extreure_afirmacio.md`): tipo, territorios, medida, año, valor y comparador; Python vuelve a leer el valor de la frase.
2. **Consulta:** la población (municipio, provincia, Catalunya, España) y la renta de España van con SQL determinista; el resto, por el agente de Fase 3 con la afirmación reformulada como pregunta. No se ofrecen niveles D62.
3. **Veredicto y síntesis:** el veredicto lo decide `domain/comprovacio.py`, nunca el LLM. La síntesis recibe el veredicto y la diferencia ya calculados, y la verificación de cifras acepta el valor afirmado. Por voz, la primera frase empieza por el veredicto («No ben bé: …»).

Resultados con Aina real: `docs/23` §11 (9/9 en cuatro tandas).

## 4. Política global de timeouts, límites y resiliencia

| Parámetro / Situación | Valor / Acción exacta |
| --- | --- |
| Presupuesto global por consulta | **90 s** (`TEMPS_ESGOTAT` si se excede) |
| Timeout por llamada LLM en streaming (`P(r)`, `A(r)`) | **45 s** (evita corte `408` de ~2 min sin streaming; si vence, escala al siguiente tier) |
| Timeout `catdecide-1` (2A / 2B) | **20 s** en 2A / **15 s** en 2B (fail-open si vence) |
| Timeout `alia-40b (nr)` (Nivel 0 / Fase 4) | **30 s** |
| `finish_reason == "length"` sin `content` ni `tool_calls` | El razonamiento agotó tokens → escalar de `P(r)` a `A(r)` (o fallar controlado si ya está en `A(r)`) |
| `reasoning_content` | **Nunca** se muestra al usuario ni se guarda en SQLite; solo logs `DEBUG` |
| Concurrencia TTS (`matxa-tts-ca`) | `asyncio.Semaphore(2)` (protege 60 RPM / 20 concurrentes del equipo) |
| Datos crudos para distribución (`histograma`/`caixa`) | Permitido hasta `LIMIT 100000` de la guarda; el LLM solo ve `fets` + ≤ 20 filas y el frontend solo recibe los bins/cuartiles ya calculados |

---

## 5. Prompts requeridos (`adapters/outbound/aina/prompts/`)

Todos en catalán, versionados en Markdown y cargados en memoria al arrancar:

| Fichero | Modelo | Responsabilidad exacta |
| --- | --- | --- |
| `sql_trivial.md` | `alia-40b (nr)` | Nivel 0 (1-shot sin tools): recibe esquema + cobertura + historial y devuelve JSON estricto `{"estat": "sql", "sql": "..."}` o `{"estat": "fora_cobertura", "motiu": "..."}`. |
| `agent_sql.md` | `prelude-9b (r)` / `alia-40b (r)` | Niveles 1 y 2 (con tools): dialecto DuckDB, solo `SELECT`, usar `periode`, códigos Idescat con ceros, priorizar vistas `v_*`, cuándo llamar a `declarar_fora_cobertura(motiu)` sin inventar SQL y cómo corregir errores/0 filas. |
| `sintesi_visualitzacio.md` | `alia-40b (nr)` | Fase 4: devuelve JSON estricto (`SintesiResposta`) con `text_resposta` (1–3 frases, Markdown limitado, solo cifras de `fets`/muestra), `explicacio` (SQL en palabras), `frases_veu` (sin Markdown) y `visualitzacions` (1–4 propuestas coherentes del catálogo de 16 tipos, respetando `tipus_preferit` si encaja). |
| `aclariment.md` | `alia-40b (nr)` | Redacta 1 pregunta corta de aclaración en catalán + 2–4 opciones concretas dentro de la cobertura real de la BD. |
| `resum_informe.md` | `alia-40b (nr)` | Resumen ejecutivo para el informe PDF disparado manualmente desde el frontend (fuera del pipeline de respuesta). |

---

## 6. Contratos internos Pydantic a implementar (Gerard)

Resumen de los tipos internos nuevos/actualizados en `domain/models.py` y `application/ports.py` para implementar el pipeline sin ambigüedades:

- `Intencio = Literal["dades", "fora_abast", "ambigua", "no_ho_diu"]` *(se retira `"informe"`)*
- `NivellSQL = Literal["trivial", "estandard", "complexa"]`
- `TriatgeConsulta(intencio: Intencio, confianca: float, decidit: bool, nomes_explicacio_previa: bool = False, decidit_explicacio: bool = False)`
- `RespostaSqlDirecta(estat: Literal["sql", "fora_cobertura"], sql: str | None = None, motiu: str | None = None)`
- `ResultatAgent(estat: Literal["ok", "fora_cobertura", "sense_dades"], resultat: Resultat | None, sql: str | None, motiu: str | None, model: str, intents: int)`
- `PropostaVisualitzacio(tipus: TipusGrafic, titol: str, subtitol: str | None, puntuacio: float, motiu: str, codificacio: CodificacioProposta, opcions: OpcionsGrafic)`
- `SintesiResposta(text_resposta: str, explicacio: str | None, frases_veu: list[str], visualitzacions: list[PropostaVisualitzacio])`
