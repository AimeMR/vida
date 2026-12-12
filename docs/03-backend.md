# 03 · Backend (`apps/api`)

Python 3.12 + FastAPI, arquitectura hexagonal. Quién es dueño de cada fichero: `docs/12-tareas-por-persona.md`. Sustituye a la "guía técnica del backend" y aplica las decisiones D25–D60 ([decisiones](decisiones.md)).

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
| `AgentLLMPort` | `generar_sql_directa(pregunta, esquema, historial) -> RespostaSqlDirecta` · `generar_sql(pregunta, esquema, historial, nivell) -> PasAgent` · `sintetitzar_resposta(pregunta, sql, esquema_resultat, fets, mostra, tipus_preferit) -> SintesiResposta` · `aclarir(pregunta, cobertura) -> Aclariment` · `resumir(fets) -> str` | `aina/llm.py` (`alia-40b` rápido 1-shot y post-SQL JSON; `prelude-9b` y `alia-40b` con razonamiento + tools) | SQL y síntesis fija por pregunta de ejemplo | Gerard |
| `TranscripcioPort` | `transcriure(audio: bytes, mime: str) -> str` | `aina/stt.py` (`whisper-large-v3-ca`) | texto fijo | Enric |
| `VeuPort` | `sintetitzar(frase: str, veu: int) -> bytes` | `aina/tts.py` (`matxa-tts-ca`, MP3, concurrencia máx. 2) | MP3 de silencio | Enric |
| `DecisioPort` | `triar(pregunta, resum_cobertura, torn_previ) -> TriatgeConsulta` (Fase 2A) · `puntuar_complexitat(pregunta, taules, historial_sql) -> NivellSQL` (Fase 2B) · `comanda(text) -> Comanda` | `aina/decide.py` (`catdecide-1` vía `/chat/completions` con `AsyncOpenAI`) | siempre `dades` / `estandard` | Gerard |
| `ConsultaDadesPort` | `executar(sql: SqlValidada) -> Resultat` | `duckdb/consulta_dades.py` | lee fixtures | Aimé |
| `CatalegPort` | `resum() -> str` · `cobertura() -> str` · `esquema_complet() -> str` · `descriu(taula) -> Taula` · `fonts() -> list[Font]` · `taules() -> list[str]` | `duckdb/cataleg.py` (YAML con metadatos de cobertura) | YAML de ejemplo | Aimé |
| `GuardaSQLPort` | `validar(sql: str) -> SqlValidada` (lanza `SqlBloquejada`) | `sqlguard/guarda.py` (sqlglot) | deja pasar SELECT | Enric |
| `ExportadorPort` | `exportar(resultat, format) -> Path` | `export/` (XlsxWriter, DuckDB `COPY`) | CSV mínimo | Aimé |
| `RenderInformePort` | `render(informe: DadesInforme) -> Path` | `informe/pdf.py` | PDF de una página | Gerard |
| `FitxersPort` | `desar(bytes, ext) -> id` · `obrir(id) -> Path` | `fitxers/temporals.py` | memoria | Enric |
| `ConversesPort` | `desar(resposta)` · `llistar(cerca, limit, offset)` · `obtenir(id)` · `esborrar(id?)` | `converses/sqlite.py` | memoria | Aimé |

`USE_FAKES=true` pone todos los puertos en fake; `FAKE_PORTS=tts,stt` solo algunos. Nombres válidos: `llm, stt, tts, decide, consulta, cataleg, guarda, export, informe, fitxers, converses`. `GET /salut` dice qué puertos están en fake.

## Casos de uso

| Caso de uso | Entrada | Pasos | Eventos SSE |
| --- | --- | --- | --- |
| `RespondrePregunta` | `NovaConsulta` o audio | STT → Fase 2A triaje cobertura/intención/follow-up (`catdecide-1`) → (si requiere BD) Fase 2B score complejidad SQL (`catdecide-1`) → agente SQL escalonado (`A(nr)→P(r)→A(r)`) + guarda + DuckDB → Python (`esquema + fets + mostra <=20`) → `alia-40b (nr)` JSON (redacción + explicación + frases + visualizaciones) → validación/ensamblado `ChartSpec` en Python → SSE `resultat` + TTS frase a frase en paralelo (`Semaphore(2)`) → guardar en `ConversesPort` y Parquet | `transcripcio`, `estat`, `audio`, `resultat`, `fi`, `error` |
| `ExportarDades` | `consulta_id`, formato | Lee el Parquet guardado → `ExportadorPort` | — |
| `GenerarInforme` | `NouInforme` (activado manualmente desde el frontend, D59) | Respuestas guardadas → hechos → resumen `alia-40b (nr)` → `RenderInformePort` | — (polling) |
| `GestionarConverses` | listar, ver, borrar | `ConversesPort` | — |
| `IngerirDataset` | CLI | Descarga → Polars limpia → DuckDB + YAML del catálogo | — |

**Exportar e informar nunca repiten la consulta:** reutilizan el Parquet del `Resultat`.

**Modo comprobador** (`docs/23`): dentro de `RespondrePregunta`, si `NovaConsulta.mode == "comprovar"` o la frase es una afirmación, `application/passos/comprovacio.py` extrae la afirmación (`alia-40b`), consulta el dato (SQL determinista para población y renta de España, agente para el resto) y `domain/comprovacio.py` decide el veredicto. La `Resposta` lleva `comprovacio` y el texto empieza por la etiqueta del veredicto.

## Dominio: qué calcula

| Módulo | Responsabilidad |
| --- | --- |
| `models.py` | `Pregunta`, `ConsultaSQL`, `SqlValidada`, `Resultat`, `Resposta`, `Font`, `Fet`, `ChartSpec`, `Geo`, `Explicacio`, `TriatgeConsulta`, `NivellSQL`, `PropostaVisualitzacio`, `SintesiResposta`… (pydantic, nombres en catalán, igual que el contrato) |
| `visualitzacio.py` | **Validador y ensamblador determinista (D58):** valida las propuestas de visualización del agente (`principal` + 0–3 `alternatives`), comprueba existencia/compatibilidad de columnas, invoca `estadistica.py`/`mostreig.py`/`geo.py` y devuelve `Visualitzacio` válida (fallback a `taula` si falla). Dueño: Gerard (D60) |
| `estadistica.py` | Bins de histograma (Freedman–Diaconis, de 5 a 30 bins), cuartiles para el boxplot, pirámide (hombres en negativo) |
| `mostreig.py` | LTTB para series de más de 2.000 puntos; `top_n` + "Altres" para categorías |
| `fets.py` | Máximo, mínimo, total, variación, rango y `files_totals`; son la base numérica del LLM (junto a una muestra ≤ 20 filas) |
| `comprovacio.py` | **Modo comprobador (`docs/23`):** lee cantidades en catalán, detecta afirmaciones, decide el veredicto con tolerancias (`cert`, `aproximat`, `fals`, `no_comprovable`) y prepara la instrucción de síntesis. Puro, sin I/O |
| `geo.py` | Valida códigos Idescat y construye `geo.capes` para los `ChartSpec` de tipo `mapa` propuestos por el agente; `visualitzacio.py` lo llama |

> `perfil.py` queda deprecado/fuera del camino principal (D58): el agente post-SQL selecciona las visualizaciones coherentes a partir de la pregunta y el esquema/muestra devueltos por DuckDB.

## El agente (D56–D58)

- **Triaje en dos pasos con `catdecide-1` (`/chat/completions`):**
  - **Fase 2A:** sobre `pregunta + resumen de cobertura de la BD` (+ resumen breve del último turno si es follow-up), decide `intencio` (`dades`, `fora_abast`, `ambigua`, `no_ho_diu`) y, si hay historial, `nomes_explicacio_previa` (`noul`). Umbral `confidence >= 0.80` para `dades`; `decided == true` estricto para activar el atajo de follow-up sin SQL. Fail-open a `dades` si falla.
  - **Fase 2B (solo si requiere BD):** sobre `pregunta (+ últimas SQLs) + lista de tablas/vistas`, puntúa `complexitat_sql` (`score` `0` trivial / `1` estándar / `2` compleja). Fail-open a `1` (`estandard`).
- **Agente SQL escalonado (máx. 4 intentos totales, escalado hacia arriba `A(nr) → P(r) → A(r)`):**
  - Nivel `0` (`trivial_1_taula`): `alia-40b` rápido 1-shot sin tools (`temp=0.1`, `enable_thinking=False`). Si falla guarda, DuckDB o da 0 filas → escala inmediatamente a `P(r)`.
  - Nivel `1` (`estandard`): `prelude-9b` con razonamiento (`temp=0.6`, `top_p=0.95`, `max_tokens=16384`, `stream=True`) + tools (`executa_sql`, `descriu_taula`).
  - Nivel `2` (`complexa` o respaldo tras fallos en `P(r)`): `alia-40b` con razonamiento (`temp=0.1`, `frequency_penalty=0.2`, `max_tokens=16384`, `stream=True`) + tools.
- **Doble barrera de BD acotada:** el esquema inyectado incluye metadatos de cobertura (años, ámbito, umbrales). Si el dato pedido no existe en la BD, el agente declara `fora_cobertura` sin inventar SQL; ante 0 filas en DuckDB, se hace como máximo 1 verificación de filtro/topónimo antes de responder `estat = sense_dades` explicando la cobertura disponible.
- **Post-SQL (1 llamada JSON a `alia-40b` rápido):** recibe esquema + `fets` + muestra (≤ 20 filas) —nunca la tabla entera— y devuelve `text_resposta`, `explicacio`, `frases_veu` (sin Markdown) y `visualitzacions` (principal + 0–3 alternativas). Python valida y ensambla los `ChartSpec` finales (1 reintento si JSON inválido; fallback a resumen `fets` + plantilla `sqlglot` + `taula`).
- **Prompts:** `adapters/outbound/aina/prompts/*.md`, en catalán. Especificación completa en [08](08-ia-y-agente.md) y [13](13-referencia-api-aina.md).

## Estructura de carpetas

```
apps/api/
├─ pyproject.toml
├─ AGENTS.md                 # reglas para cualquier IA (CLAUDE.md solo lo importa)
└─ src/vida/
   ├─ domain/
   │  ├─ models.py
   │  ├─ perfil.py              # deprecado (D58)
   │  ├─ visualitzacio.py       # validador y ensamblador desde propuestas del agente (Gerard, D60)
   │  ├─ estadistica.py
   │  ├─ mostreig.py
   │  ├─ fets.py
   │  ├─ geo.py                 # códigos territoriales, geo.capes (Aimé)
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
| `openai` | salida (Aina) | los 5 modelos Aina: `prelude-9b`, `alia-40b`, `catdecide-1`, `whisper-large-v3-ca`, `matxa-tts-ca` (API compatible con OpenAI) |
| `httpx` | entrada (CLI ingesta) | descarga de datos abiertos (`make ingest`) |
| `duckdb` | salida (datos) | consultas read_only, `COPY … TO parquet` |
| `sqlglot` | salida (seguridad) | parseo y validación |
| `xlsxwriter` | salida (export) | Excel con tabla con nombre + gráfico nativo |
| `matplotlib` | salida (informe) | PDF con `PdfPages` (D61; `jinja2` y `weasyprint` siguen instalados pero el informe ya no los usa) |
| `pyyaml` | salida (catálogo) | catálogo YAML |
| `polars` | solo ingesta | limpieza de CSV |

**Desarrollo:** `ruff`, `mypy`, `jsonschema` (lo usa `make contract`). **Sistema:** `ffmpeg`. SQLite viene con Python (`sqlite3`).

## Variables de entorno (`apps/api/.env`)

| Variable | Ejemplo | Uso |
| --- | --- | --- |
| `AINA_API_KEY` | (secreto) | Clave de Aina (alias compatible: `HELMCODE_API_KEY`). Nunca en el repo ni en logs |
| `AINA_BASE_URL` | `https://hackathon-api.applied-intelligence.bsc.es/v1` | Base oficial de la API AINA Hack 2026 (D57) |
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
- **Async:** todo el camino de una petición. DuckDB, ffmpeg y matplotlib van en `asyncio.to_thread`.
- **Errores:** dominio y aplicación lanzan excepciones propias (`domain/errors.py`); solo `inbound/http/errors.py` las traduce a `{"error": {"codi", "missatge"}}`, con el mensaje en catalán.
- **Logs:** `logging` estándar con `consulta_id` en cada línea. Nunca se registran la clave ni el audio.
- **Tipos:** type hints en todas las funciones públicas; `mypy --strict` en `domain/` y `application/`.
