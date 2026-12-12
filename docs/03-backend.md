# 03 · Backend (`apps/api`)

Python 3.12 + FastAPI, arquitectura hexagonal. Qui és propietari de cada fitxer: `docs/12-tareas-por-persona.md`. Substitueix la «guia tècnica del backend» i aplica les decisions D25–D60 ([decisions](decisiones.md)).

## Capes i regles d'importació

| Capa | Carpeta | Conté | Pot importar | No pot importar |
| --- | --- | --- | --- | --- |
| Domini | `domain/` | Entitats i value objects, regles de visualització, estadística, LTTB, fets | stdlib, `pydantic` | FastAPI, DuckDB, openai, httpx, polars, qualsevol adaptador |
| Aplicació | `application/` | Casos d'ús, `ports.py` (11 `Protocol`), bucle de l'agent, `canal_events` | domini | qualsevol adaptador o biblioteca externa |
| Entrada | `adapters/inbound/` | Routers HTTP (REST + SSE), CLI d'ingesta | aplicació, domini | altres adaptadors |
| Sortida | `adapters/outbound/` | Una implementació per port + `fakes/` | domini, `application/ports.py` | casos d'ús, altres adaptadors |
| Composició | `bootstrap.py`, `settings.py`, `main.py` | Llegeix `.env`, decideix real o fake, munta FastAPI | tot | — |

Si una biblioteca apareix fora de la seva capa, és un error d'arquitectura. L'agent `revisor-arquitectura` ho comprova (`.claude/agents/`).

## Els 11 ports

| Port | Signatura (resum) | Adaptador real | Fake | Propietari |
| --- | --- | --- | --- | --- |
| `AgentLLMPort` | `generar_sql_directa(pregunta, esquema, historial) -> RespostaSqlDirecta` · `generar_sql(pregunta, esquema, historial, nivell) -> PasAgent` · `sintetitzar_resposta(pregunta, sql, esquema_resultat, fets, mostra, tipus_preferit) -> SintesiResposta` · `aclarir(pregunta, cobertura) -> Aclariment` · `resumir(fets) -> str` | `aina/llm.py` (`alia-40b` ràpid 1-shot i post-SQL JSON; `prelude-9b` i `alia-40b` amb raonament + tools) | SQL i síntesi fixa per pregunta d'exemple | Gerard |
| `TranscripcioPort` | `transcriure(audio: bytes, mime: str) -> str` | `aina/stt.py` (`whisper-large-v3-ca`) | text fix | Enric |
| `VeuPort` | `sintetitzar(frase: str, veu: int) -> bytes` | `aina/tts.py` (`matxa-tts-ca`, MP3, concurrència màx. 2) | MP3 de silenci | Enric |
| `DecisioPort` | `triar(pregunta, resum_cobertura, torn_previ) -> TriatgeConsulta` (Fase 2A) · `puntuar_complexitat(pregunta, taules, historial_sql) -> NivellSQL` (Fase 2B) · `comanda(text) -> Comanda` | `aina/decide.py` (`catdecide-1` via `/chat/completions` amb `AsyncOpenAI`) | sempre `dades` / `estandard` | Gerard |
| `ConsultaDadesPort` | `executar(sql: SqlValidada) -> Resultat` | `duckdb/consulta_dades.py` | llegeix fixtures | Aimé |
| `CatalegPort` | `resum() -> str` · `cobertura() -> str` · `esquema_complet() -> str` · `descriu(taula) -> Taula` · `fonts() -> list[Font]` · `taules() -> list[str]` | `duckdb/cataleg.py` (YAML amb metadades de cobertura) | YAML d'exemple | Aimé |
| `GuardaSQLPort` | `validar(sql: str) -> SqlValidada` (llança `SqlBloquejada`) | `sqlguard/guarda.py` (sqlglot) | deixa passar SELECT | Enric |
| `ExportadorPort` | `exportar(resultat, format) -> Path` | `export/` (XlsxWriter, DuckDB `COPY`) | CSV mínim | Aimé |
| `RenderInformePort` | `render(informe: DadesInforme) -> Path` | `informe/pdf.py` | PDF d'una pàgina | Gerard |
| `FitxersPort` | `desar(bytes, ext) -> id` · `obrir(id) -> Path` | `fitxers/temporals.py` | memòria | Enric |
| `ConversesPort` | `desar(resposta)` · `llistar(cerca, limit, offset)` · `obtenir(id)` · `esborrar(id?)` | `converses/sqlite.py` | memòria | Aimé |

`USE_FAKES=true` posa tots els ports en fake; `FAKE_PORTS=tts,stt` només alguns. Noms vàlids: `llm, stt, tts, decide, consulta, cataleg, guarda, export, informe, fitxers, converses`. `GET /salut` diu quins ports són en fake.

## Casos d'ús

| Cas d'ús | Entrada | Passos | Esdeveniments SSE |
| --- | --- | --- | --- |
| `RespondrePregunta` | `NovaConsulta` o àudio | STT → Fase 2A triatge cobertura/intenció/follow-up (`catdecide-1`) → (si requereix BD) Fase 2B score complexitat SQL (`catdecide-1`) → agent SQL escalonat (`A(nr)→P(r)→A(r)`) + guarda + DuckDB → Python (`esquema + fets + mostra <=20`) → `alia-40b (nr)` JSON (redacció + explicació + frases + visualitzacions) → validació/assemblatge `ChartSpec` en Python → SSE `resultat` + TTS frase a frase en paral·lel (`Semaphore(2)`) → desar a `ConversesPort` i Parquet | `transcripcio`, `estat`, `audio`, `resultat`, `fi`, `error` |
| `ExportarDades` | `consulta_id`, format | Llegeix el Parquet desat → `ExportadorPort` | — |
| `GenerarInforme` | `NouInforme` (activat manualment des del frontend, D59) | Respostes desades → fets → resum `alia-40b (nr)` → `RenderInformePort` | — (polling) |
| `GestionarConverses` | llistar, veure, esborrar | `ConversesPort` | — |
| `IngerirDataset` | CLI | Descàrrega → Polars neteja → DuckDB + YAML del catàleg | — |

**Exportar i informar mai repeteixen la consulta:** reutilitzen el Parquet del `Resultat`.

**Mode comprovador** (`docs/23`): dins de `RespondrePregunta`, si `NovaConsulta.mode == "comprovar"` o la frase és una afirmació, `application/passos/comprovacio.py` extreu l'afirmació (`alia-40b`), consulta la dada (SQL determinista per a població i renda d'Espanya, agent per a la resta) i `domain/comprovacio.py` decideix el veredicte. La `Resposta` porta `comprovacio` i el text comença per l'etiqueta del veredicte.

## Domini: què calcula

| Mòdul | Responsabilitat |
| --- | --- |
| `models.py` | `Pregunta`, `ConsultaSQL`, `SqlValidada`, `Resultat`, `Resposta`, `Font`, `Fet`, `ChartSpec`, `Geo`, `Explicacio`, `TriatgeConsulta`, `NivellSQL`, `PropostaVisualitzacio`, `SintesiResposta`… (pydantic, noms en català, igual que el contracte) |
| `visualitzacio.py` | **Validador i assemblador determinista (D58):** valida les propostes de visualització de l'agent (`principal` + 0–3 `alternatives`), comprova existència/compatibilitat de columnes, invoca `estadistica.py`/`mostreig.py`/`geo.py` i retorna `Visualitzacio` vàlida (fallback a `taula` si falla). Propietari: Gerard (D60) |
| `estadistica.py` | Bins d'histograma (Freedman–Diaconis, de 5 a 30 bins), quartils per al boxplot, piràmide (homes en negatiu) |
| `mostreig.py` | LTTB per a sèries de més de 2.000 punts; `top_n` + «Altres» per a categories |
| `fets.py` | Màxim, mínim, total, variació, rang i `files_totals`; són la base numèrica de l'LLM (juntament amb una mostra ≤ 20 files) |
| `comprovacio.py` | **Mode comprovador (`docs/23`):** llegeix quantitats en català, detecta afirmacions, decideix el veredicte amb toleràncies (`cert`, `aproximat`, `fals`, `no_comprovable`) i prepara la instrucció de síntesi. Pur, sense I/O |
| `geo.py` | Valida codis Idescat i construeix `geo.capes` per als `ChartSpec` de tipus `mapa` proposats per l'agent; `visualitzacio.py` el crida |

> `perfil.py` queda obsolet/fora del camí principal (D58): l'agent post-SQL selecciona les visualitzacions coherents a partir de la pregunta i l'esquema/mostra retornats per DuckDB.

## L'agent (D56–D58)

- **Triatge en dos passos amb `catdecide-1` (`/chat/completions`):**
  - **Fase 2A:** sobre `pregunta + resum de cobertura de la BD` (+ resum breu de l'últim torn si és follow-up), decideix `intencio` (`dades`, `fora_abast`, `ambigua`, `no_ho_diu`) i, si hi ha historial, `nomes_explicacio_previa` (`noul`). Llindar `confidence >= 0.80` per a `dades`; `decided == true` estricte per activar la drecera de follow-up sense SQL. Fail-open a `dades` si falla.
  - **Fase 2B (només si requereix BD):** sobre `pregunta (+ últimes SQLs) + llista de taules/vistes`, puntua `complexitat_sql` (`score` `0` trivial / `1` estàndard / `2` complexa). Fail-open a `1` (`estandard`).
- **Agent SQL escalonat (màx. 4 intents totals, escalat cap amunt `A(nr) → P(r) → A(r)`):**
  - Nivell `0` (`trivial_1_taula`): `alia-40b` ràpid 1-shot sense tools (`temp=0.1`, `enable_thinking=False`). Si falla guarda, DuckDB o dona 0 files → escala immediatament a `P(r)`.
  - Nivell `1` (`estandard`): `prelude-9b` amb raonament (`temp=0.6`, `top_p=0.95`, `max_tokens=16384`, `stream=True`) + tools (`executa_sql`, `descriu_taula`).
  - Nivell `2` (`complexa` o suport després de fallades a `P(r)`): `alia-40b` amb raonament (`temp=0.1`, `frequency_penalty=0.2`, `max_tokens=16384`, `stream=True`) + tools.
- **Doble barrera de BD acotada:** l'esquema injectat inclou metadades de cobertura (anys, àmbit, llindars). Si la dada demanada no existeix a la BD, l'agent declara `fora_cobertura` sense inventar SQL; davant de 0 files a DuckDB, es fa com a màxim 1 verificació de filtre/topònim abans de respondre `estat = sense_dades` explicant la cobertura disponible.
- **Post-SQL (1 crida JSON a `alia-40b` ràpid):** rep esquema + `fets` + mostra (≤ 20 files) —mai la taula sencera— i retorna `text_resposta`, `explicacio`, `frases_veu` (sense Markdown) i `visualitzacions` (principal + 0–3 alternatives). Python valida i assembla els `ChartSpec` finals (1 reintent si JSON invàlid; fallback a resum `fets` + plantilla `sqlglot` + `taula`).
- **Prompts:** `adapters/outbound/aina/prompts/*.md`, en català. Especificació completa a [08](08-ia-y-agente.md) i [13](13-referencia-api-aina.md).

## Estructura de carpetes

```
apps/api/
├─ pyproject.toml
├─ AGENTS.md                 # regles per a qualsevol IA (CLAUDE.md només l'importa)
└─ src/vida/
   ├─ domain/
   │  ├─ models.py
   │  ├─ perfil.py              # obsolet (D58)
   │  ├─ visualitzacio.py       # validador i assemblador des de propostes de l'agent (Gerard, D60)
   │  ├─ estadistica.py
   │  ├─ mostreig.py
   │  ├─ fets.py
   │  ├─ geo.py                 # codis territorials, geo.capes (Aimé)
   │  └─ errors.py              # SqlBloquejada, ForaAbast, ModelNoDisponible, SenseDades…
   ├─ application/
   │  ├─ ports.py               # 11 Protocol
   │  ├─ respondre_pregunta.py  # cas d'ús (Aimé)
   │  ├─ passos/
   │  │  ├─ agent.py            # bucle de l'agent (Gerard)
   │  │  └─ veu.py              # transcriure() i parlar() (Enric)
   │  ├─ exportar_dades.py
   │  ├─ generar_informe.py
   │  ├─ gestionar_converses.py
   │  ├─ ingerir_dataset.py
   │  ├─ canal_events.py        # registre de consultes + asyncio.Queue per consulta
   │  └─ casos_us.py            # Ports + CasosUs: el que bootstrap construeix i reben els routers
   ├─ adapters/
   │  ├─ inbound/
   │  │  ├─ http/               # consultes, converses, export, fonts, salut, errors (Aimé) · veu, audio, seguretat (Enric) · informes (Gerard)
   │  │  └─ cli/ingest.py
   │  └─ outbound/
   │     ├─ aina/               # client.py, llm.py, decide.py, prompts/ (Gerard) · stt.py, tts.py, normalitzador.py (Enric)
   │     ├─ duckdb/             # consulta_dades.py, cataleg.py
   │     ├─ sqlguard/           # guarda.py, bloquejades.py
   │     ├─ export/             # exportador.py, xlsx.py, csv.py, parquet.py (el .pbids el munta ExportarDades)
   │     ├─ informe/            # pdf.py, grafics.py, templates/*.html
   │     ├─ fitxers/temporals.py
   │     ├─ converses/sqlite.py
   │     └─ fakes/              # un fake per port; llegeixen packages/contracts/fixtures
   ├─ bootstrap.py
   ├─ settings.py
   └─ main.py
```

> El paquet es diu `vida`, ja no `xifra` ni `equip6`. Si canvia el nom del producte, es canvia només a `pyproject.toml` i als imports.

## Dependències

| Biblioteca | Capa | Ús |
| --- | --- | --- |
| `pydantic` v2 | domini, entrada | value objects i esquemes |
| `fastapi`, `uvicorn[standard]` | entrada | REST, OpenAPI |
| `sse-starlette` | entrada | SSE amb keep-alive |
| `python-multipart` | entrada | pujada d'àudio |
| `slowapi` | entrada | rate limit per IP |
| `typer` | entrada (CLI) | `make ingest` |
| `pydantic-settings` | composició | `.env` |
| `openai` | sortida (Aina) | els 5 models Aina: `prelude-9b`, `alia-40b`, `catdecide-1`, `whisper-large-v3-ca`, `matxa-tts-ca` (API compatible amb OpenAI) |
| `httpx` | entrada (CLI ingesta) | descàrrega de dades obertes (`make ingest`) |
| `duckdb` | sortida (dades) | consultes read_only, `COPY … TO parquet` |
| `sqlglot` | sortida (seguretat) | anàlisi sintàctica i validació |
| `xlsxwriter` | sortida (export) | Excel amb taula amb nom + gràfic nadiu |
| `matplotlib` | sortida (informe) | PDF amb `PdfPages` (D61; `jinja2` i `weasyprint` continuen instal·lats però l'informe ja no els fa servir) |
| `pyyaml` | sortida (catàleg) | catàleg YAML |
| `polars` | només ingesta | neteja de CSV |

**Desenvolupament:** `ruff`, `mypy`, `jsonschema` (el fa servir `make contract`). **Sistema:** `ffmpeg`. SQLite ve amb Python (`sqlite3`).

## Variables d'entorn (`apps/api/.env`)

| Variable | Exemple | Ús |
| --- | --- | --- |
| `AINA_API_KEY` | (secret) | Clau d'Aina (àlies compatible: `HELMCODE_API_KEY`). Mai al repo ni als logs |
| `AINA_BASE_URL` | `https://hackathon-api.applied-intelligence.bsc.es/v1` | Base oficial de l'API AINA Hack 2026 (D57) |
| `USE_FAKES` | `false` | Tots els ports en fake |
| `FAKE_PORTS` | `tts,stt` | Només alguns ports en fake |
| `DUCKDB_PATH` | `../../data/vida.duckdb` | Dades |
| `SQLITE_PATH` | `../../data/vida_converses.sqlite` | Historial |
| `TMP_DIR` | `/tmp/vida` | Parquet, MP3, PDF |
| `TTS_VOICE` | `3` | Veu de matxa (0–7) |
| `CORS_ORIGIN` | `http://localhost:5173` | Origen del frontend |
| `RATE_LIMIT` | `30/minute` | slowapi |
| `SQL_TIMEOUT_S` | `5` | Timeout de DuckDB |

## Convencions

- **Noms:** domini i contracte en català (`Resposta`, `consulta_id`); peces tècniques en anglès (`XlsxExporter`). Fitxers en snake_case.
- **Async:** tot el camí d'una petició. DuckDB, ffmpeg i matplotlib van a `asyncio.to_thread`.
- **Errors:** domini i aplicació llancen excepcions pròpies (`domain/errors.py`); només `inbound/http/errors.py` les tradueix a `{"error": {"codi", "missatge"}}`, amb el missatge en català.
- **Logs:** `logging` estàndard amb `consulta_id` a cada línia. Mai es registren la clau ni l'àudio.
- **Tipus:** type hints a totes les funcions públiques; `mypy --strict` a `domain/` i `application/`.
