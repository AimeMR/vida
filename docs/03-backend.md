# 03 · Backend (`apps/api`)

Python 3.12 + FastAPI, arquitectura hexagonal. Quién es dueño de cada fichero: `docs/12-tareas-por-persona.md`. Sustituye a la "guía técnica del backend" y aplica las decisiones D25–D44 ([decisiones](decisiones.md)).

## Capas y reglas de importación

| Capa | Carpeta | Contiene | Puede importar | No puede importar |
| --- | --- | --- | --- | --- |
| Dominio | `domain/` | Entidades y value objects, reglas de visualización, estadística, LTTB, hechos | stdlib, `pydantic` | FastAPI, DuckDB, openai, httpx, polars, cualquier adaptador |
| Aplicación | `application/` | Casos de uso, `ports.py` (11 `Protocol`), bucle del agente, `canal_events` | dominio | cualquier adaptador o librería externa |
| Entrada | `adapters/inbound/` | Routers HTTP (REST + SSE), CLI de ingesta | aplicación, dominio | otros adaptadores |
| Salida | `adapters/outbound/` | Una implementación por puerto + `fakes/` | dominio, `application/ports.py` | casos de uso, otros adaptadores |
| Composición | `bootstrap.py`, `settings.py`, `main.py` | Lee `.env`, decide real o fake, monta FastAPI | todo | — |

Si una librería aparece fuera de su capa, es un error de arquitectura. El agente `revisor-arquitectura` lo comprueba (`.claude/agents/`).

## Los 11 puertos

| Puerto | Firma (resumen) | Adaptador real | Fake | Dueño |
| --- | --- | --- | --- | --- |
| `AgentLLMPort` | `generar_sql(pregunta, cataleg, historial) -> PasAgent` · `redactar(fets, pregunta) -> Redaccio` · `resumir(fets) -> str` | `aina/llm.py` (prelude-9b, alia-40b de respaldo) | SQL fija por pregunta de ejemplo | Gerard |
| `TranscripcioPort` | `transcriure(audio: bytes, mime: str) -> str` | `aina/stt.py` (whisper-large-v3-ca) | texto fijo | Enric |
| `VeuPort` | `sintetitzar(frase: str, veu: int) -> bytes` | `aina/tts.py` (matxa-tts-ca) | MP3 de silencio | Enric |
| `DecisioPort` | `classificar(text) -> Intencio` · `comanda(text) -> Comanda` | `aina/decide.py` (catdecide-1, httpx) | siempre `dades` | Gerard |
| `ConsultaDadesPort` | `executar(sql: SqlValidada) -> Resultat` | `duckdb/consulta_dades.py` | lee fixtures | Aimé |
| `CatalegPort` | `resum() -> str` · `descriu(taula) -> Taula` · `fonts() -> list[Font]` | `duckdb/cataleg.py` (YAML) | YAML de ejemplo | Aimé |
| `GuardaSQLPort` | `validar(sql: str) -> SqlValidada` (lanza `SqlBloquejada`) | `sqlguard/guarda.py` (sqlglot) | deja pasar SELECT | Enric |
| `ExportadorPort` | `exportar(resultat, format) -> Path` | `export/` (XlsxWriter, DuckDB `COPY`) | CSV mínimo | Aimé |
| `RenderInformePort` | `render(informe: DadesInforme) -> Path` | `informe/pdf.py` | PDF de una página | Gerard |
| `FitxersPort` | `desar(bytes, ext) -> id` · `obrir(id) -> Path` | `fitxers/temporals.py` | memoria | Enric |
| `ConversesPort` | `desar(resposta)` · `llistar(cerca, limit, offset)` · `obtenir(id)` · `esborrar(id?)` | `converses/sqlite.py` | memoria | Aimé |

`USE_FAKES=true` pone todos los puertos en fake; `FAKE_PORTS=tts,stt` solo algunos. Nombres válidos: `llm, stt, tts, decide, consulta, cataleg, guarda, export, informe, fitxers, converses`. `GET /salut` dice qué puertos están en fake.

## Casos de uso

| Caso de uso | Entrada | Pasos | Eventos SSE |
| --- | --- | --- | --- |
| `RespondrePregunta` | `NovaConsulta` o audio | STT → triaje → agente → guarda → DuckDB → dominio (spec, alternativas, hechos) → redacción → TTS por frases → guardar en `ConversesPort` y Parquet | `transcripcio`, `estat`, `audio`, `resultat`, `fi`, `error` |
| `ExportarDades` | `consulta_id`, formato | Lee el Parquet guardado → `ExportadorPort` | — |
| `GenerarInforme` | `NouInforme` | Respuestas guardadas → hechos → resumen LLM → `RenderInformePort` | — (polling) |
| `GestionarConverses` | listar, ver, borrar | `ConversesPort` | — |
| `IngerirDataset` | CLI | Descarga → Polars limpia → DuckDB + YAML del catálogo | — |

**Exportar e informar nunca repiten la consulta:** reutilizan el Parquet del `Resultat`.

## Dominio: qué calcula

| Módulo | Responsabilidad |
| --- | --- |
| `models.py` | `Pregunta`, `ConsultaSQL`, `SqlValidada`, `Resultat`, `Resposta`, `Font`, `Fet`, `ChartSpec`, `Geo`, `Explicacio`… (pydantic, nombres en catalán, igual que el contrato) |
| `perfil.py` | Perfilado del `Resultat`: tipo semántico de cada columna, cardinalidad, detección de códigos Idescat, series temporales |
| `visualitzacio.py` | Puntúa los 16 tipos según el perfil y devuelve el principal + top 3 alternativas. Reglas en [06](06-visualizacion.md) |
| `estadistica.py` | Bins de histograma (Freedman–Diaconis, de 5 a 30 bins), cuartiles y atípicos para el boxplot, pirámide (hombres en negativo) |
| `mostreig.py` | LTTB para series de más de 2.000 puntos; `top_n` + "Altres" para categorías |
| `fets.py` | Máximo, mínimo, total, variación, rango; son los únicos números que puede citar el LLM |
| `geo.py` | Detecta códigos Idescat, monta `geo.capes` y puntúa el tipo `mapa`; `visualitzacio.py` lo llama |

## El agente

- **Modelo:** `prelude-9b` con razonamiento activo y tool calling. Tras 2 fallos seguidos, `alia-40b`. Máximo 4 iteraciones; si se agotan, error `SENSE_DADES` con mensaje en catalán.
- **Tools:** `descriu_taula(nom)` devuelve columnas, tipos y etiquetas; `executa_sql(sql)` pasa por la guarda y DuckDB y devuelve las 20 primeras filas + `files_totals`, o el error.
- **Contexto inicial:** resumen del catálogo (tablas, descripción, fuentes) + las 3 últimas preguntas de la conversación.
- **Redacción:** recibe solo `fets` + pregunta y devuelve `text_resposta` (Markdown limitado), `explicacio` y las frases para TTS. Si la explicación falla, se usa la plantilla (`origen_explicacio: plantilla`).
- **Prompts:** `adapters/outbound/aina/prompts/*.md`, en catalán. Detalle en [08](08-ia-y-agente.md).

## Estructura de carpetas

```
apps/api/
├─ pyproject.toml
├─ AGENTS.md                 # reglas para cualquier IA (CLAUDE.md solo lo importa)
└─ src/vida/
   ├─ domain/
   │  ├─ models.py
   │  ├─ perfil.py
   │  ├─ visualitzacio.py
   │  ├─ estadistica.py
   │  ├─ mostreig.py
   │  ├─ fets.py
   │  ├─ geo.py                 # códigos territoriales, geo.capes, puntuación del mapa (Aimé)
   │  └─ errors.py              # SqlBloquejada, ForaAbast, ModelNoDisponible, SenseDades…
   ├─ application/
   │  ├─ ports.py               # 11 Protocol
   │  ├─ respondre_pregunta.py  # caso de uso (Aimé)
   │  ├─ passos/
   │  │  ├─ agent.py            # bucle del agente (Gerard)
   │  │  └─ veu.py              # transcriure() y parlar() (Enric)
   │  ├─ exportar_dades.py
   │  ├─ generar_informe.py
   │  ├─ gestionar_converses.py
   │  ├─ ingerir_dataset.py
   │  ├─ canal_events.py        # registro de consultas + asyncio.Queue por consulta
   │  └─ casos_us.py            # Ports + CasosUs: lo que bootstrap construye y reciben los routers
   ├─ adapters/
   │  ├─ inbound/
   │  │  ├─ http/               # consultes, converses, export, fonts, salut, errors (Aimé) · veu, audio, seguretat (Enric) · informes (Gerard)
   │  │  └─ cli/ingest.py
   │  └─ outbound/
   │     ├─ aina/               # client.py, llm.py, decide.py, prompts/ (Gerard) · stt.py, tts.py, normalitzador.py (Enric)
   │     ├─ duckdb/             # consulta_dades.py, cataleg.py
   │     ├─ sqlguard/           # guarda.py, bloquejades.py
   │     ├─ export/             # exportador.py, xlsx.py, csv.py, parquet.py (el .pbids lo monta ExportarDades)
   │     ├─ informe/            # pdf.py, grafics.py, templates/*.html
   │     ├─ fitxers/temporals.py
   │     ├─ converses/sqlite.py
   │     └─ fakes/              # un fake por puerto; leen packages/contracts/fixtures
   ├─ bootstrap.py
   ├─ settings.py
   └─ main.py
```

> El paquete se llama `vida`, ya no `xifra` ni `equip6`. Si cambia el nombre del producto, se cambia solo en `pyproject.toml` y en los imports.

## Dependencias

| Librería | Capa | Uso |
| --- | --- | --- |
| `pydantic` v2 | dominio, entrada | value objects y esquemas |
| `fastapi`, `uvicorn[standard]` | entrada | REST, OpenAPI |
| `sse-starlette` | entrada | SSE con keep-alive |
| `python-multipart` | entrada | subida de audio |
| `slowapi` | entrada | rate limit por IP |
| `typer` | entrada (CLI) | `make ingest` |
| `pydantic-settings` | composición | `.env` |
| `openai` | salida (Aina) | prelude, alia, whisper, matxa (API compatible con OpenAI) |
| `httpx` | salida (Aina) | catdecide `/v1/systemone` |
| `duckdb` | salida (datos) | consultas read_only, `COPY … TO parquet` |
| `sqlglot` | salida (seguridad) | parseo y validación |
| `xlsxwriter` | salida (export) | Excel con tabla con nombre + gráfico nativo |
| `jinja2`, `weasyprint`, `matplotlib` | salida (informe) | PDF |
| `pyyaml` | salida (catálogo) | catálogo YAML |
| `polars` | solo ingesta | limpieza de CSV |

**Desarrollo:** `ruff`, `mypy`, `jsonschema` (lo usa `make contract`). **Sistema:** `ffmpeg`, `libpango-1.0-0`, `libpangoft2-1.0-0`. SQLite viene con Python (`sqlite3`).

## Variables de entorno (`apps/api/.env`)

| Variable | Ejemplo | Uso |
| --- | --- | --- |
| `HELMCODE_API_KEY` | (secreto) | Clave de Aina. Nunca en el repo ni en logs |
| `AINA_BASE_URL` | `https://api.helmcode.com/v1` | Base de la API |
| `USE_FAKES` | `false` | Todos los puertos en fake |
| `FAKE_PORTS` | `tts,stt` | Solo algunos puertos en fake |
| `DUCKDB_PATH` | `../../data/vida.duckdb` | Datos |
| `SQLITE_PATH` | `../../data/vida_converses.sqlite` | Historial |
| `TMP_DIR` | `/tmp/vida` | Parquet, MP3, PDF |
| `TTS_VOICE` | `3` | Voz de matxa (0–7) |
| `CORS_ORIGIN` | `http://localhost:5173` | Origen del frontend |
| `RATE_LIMIT` | `30/minute` | slowapi |
| `SQL_TIMEOUT_S` | `5` | Timeout de DuckDB |

## Convenciones

- **Nombres:** dominio y contrato en catalán (`Resposta`, `consulta_id`); piezas técnicas en inglés (`XlsxExporter`). Archivos en snake_case.
- **Async:** todo el camino de una petición. DuckDB, WeasyPrint, ffmpeg y matplotlib van en `asyncio.to_thread`.
- **Errores:** dominio y aplicación lanzan excepciones propias (`domain/errors.py`); solo `inbound/http/errors.py` las traduce a `{"error": {"codi", "missatge"}}`, con el mensaje en catalán.
- **Logs:** `logging` estándar con `consulta_id` en cada línea. Nunca se registran la clave ni el audio.
- **Tipos:** type hints en todas las funciones públicas; `mypy --strict` en `domain/` y `application/`.
