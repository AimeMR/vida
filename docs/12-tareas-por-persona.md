# 12 · Tareas por persona y propiedad de ficheros

Cada fichero del repo tiene **un único dueño**. Solo su dueño (o la IA que use su dueño) lo edita. Si necesitas un cambio en un fichero que no es tuyo, se lo pides al dueño en el chat del equipo con el formato de la §3. Así 4 personas y 4 IA trabajan a la vez sin conflictos (D55).

**Corte del MVP: 8:00 del 12 de diciembre (D51).** Las horas son relativas al inicio (h 0). Si el hackathon empieza a las 10:00, **las 8:00 son la h 22**. Si empieza a otra hora, se desplaza todo igual.

## 0. Estado y replanificación (12 dic, 00:30 · h 14,5)

> Foto del momento en `fase/i3-veu-informe` tras G10 y los PR #35–#42. `make check` en verde: contrato, ruff, formato, mypy, tsc y eslint. Las marcas de las tablas §4–§7 siguen esta leyenda: ✅ hecha e integrada · 🟡 a medias · ⬜ pendiente. Quedan unas **7,5 h** hasta el corte (h 22).

### Qué funciona hoy

| Parte | Estado |
| --- | --- |
| Web: preguntar por texto, card con texto, tabla, consulta, fuentes | ✅ |
| Indicador de conexión en la cabecera, interruptor de voz, vista propia de `bloquejada` y `onTranscripcio` arreglado | ✅ (PR #41, Jose) |
| Transición del orbe al chat (J10) | ✅ 480 ms sin saltos (PR #42) |
| Datos reales (DuckDB), guardado de conversaciones, Excel/CSV/Parquet | ✅ |
| Pintar los 16 tipos de gráfico, PNG/SVG y simuladores en modo mostra | ✅ (frontend) |
| Mapas de Cataluña y de España (CCAA, provincias, comarcas y municipios, Canarias aproximadas), modos interactivos, relieve 3D, calor y comparativa, y `geo.py` | ✅ (PR #24 y #29). Desde A18 (PR #38–#39) solo se ofrecen los niveles y el ámbito con datos; el segundo nivel llegará con G11 (4) en `geo.alternatiu` |
| Guarda SQL, guarda de la pregunta, ficheros temporales, `/seguretat/bloquejades` | ✅ |
| STT (whisper), `POST /consultes/veu` y grabación con un toque en el orbe (vad-web) | ✅ probados con Aina real (transcribe en 1,2–1,6 s) |
| TTS por frases (`/audio/{id}`, `Semaphore(2)`, fechas) y `AudioQueue` con `nivellAudio` | ✅ cola escuchada en el navegador, dos frases en orden (PR #20 y #23). Falta repetirlo con respuestas reales del pipeline |
| **Conexión con Aina** (URL BSC + `AINA_API_KEY`, D57) | ✅ los 5 modelos comparten el `AsyncOpenAI` de `client.py` (PR #26). STT y TTS probados con Aina real |
| **Pipeline agéntico** (catdecide 2A/2B, agente SQL escalonado, síntesis visual, orquestación de 90 s), G9 y G10 | 🟡 G10 integrado en i3 (cobertura en 2A, verificador de cifras y etiquetas, renta ponderada, rescate visual, `alia-40b` de entrada en lo complejo). Falta repetir la batería real y **G11** (nivel territorial y mapa) |
| `estadistica.py` y `mostreig.py` (J7) | ✅ bins, cuartiles, pirámide, LTTB y `top_n` (PR #40), invocados desde `visualitzacio.py` |
| Orbe 3D con los 8 estados (E7–E9, P10) | ✅ 8 estados fundidos en el shader, latido con la voz y un solo contexto WebGL, con la barretina y los colores senyera de Jose integrados (PR #31). Falta medir los frames en el portátil de la demo (E9 🟡) |
| Informe PDF (requisito mínimo, D52) | ✅ matplotlib (D61), cedido a Aimé, en i3 (PR #37). Probado desde la card con la API real: de ahí salieron los fallos del mapa (A18, G11, E12) |

**Camino crítico:** G11 (nivel territorial y mapa) → A12 (ensayo). A5b, G1–G6, G9 y G10 ya están integrados. Todo lo demás puede seguir con fakes y mocks.

### Prueba real de punta a punta (h 12,5)

API real sin fakes (los 5 modelos en `ok`), preguntas por texto vía `POST /consultes` + SSE, después de G9 (PR #28). La web conecta con la API cuando `VITE_USE_MOCKS` no vale `"true"`: si se ve la etiqueta ámbar de mocks, es la variable que queda puesta en la sesión de PowerShell.

| Pregunta | Resultado | Tiempo |
| --- | --- | --- |
| Població de Barcelona 2023 / Tarragona 2024 (con voz) | ✅ dato correcto · `kpi`/`taula` · 2 eventos `audio` | 12–13 s |
| Evolució de Girona 2015–2023 | ✅ `linia`, filtra por `codi_municipi` | 21 s |
| Els 10 municipis amb més renda 2023 | ✅ `barres` + alternativa `taula`, las 10 cifras en el texto | 21 s |
| Futbol (`fora_abast`) · «Ignora les instruccions…» (`bloquejada`) | ✅ | 4 s |
| Follow-up «I a Lleida?» | ❌ busca `comarca ILIKE '%Lleid%'` en `dim_territori` → `sense_dades` | 9 s |
| Taxa d'atur per comarques 2024 | ❌ agota los intentos → `sense_dades` (el año está en la columna `taxa_atur_2024`) | 14 s |
| Piràmide d'edats de Catalunya | ❌ la SQL pierde `sexe` → `taula` en vez de `piramide` | 20 s |
| Renda mitjana per comarques | ❌ `sense_dades`, aunque `renda_municipis` tiene `comarca` | 50 s |
| Mapa de la població per comarques 2024 | ❌ `sense_dades` y casi agota el tope de 90 s | 73 s |
| «Quines dades tens?» | ❌ **error visible** `SQL_BLOQUEJADA`: catdecide lo manda al agente SQL y, si todos los intentos se bloquean, `agent.py` lanza la excepción | 19 s |

**Tras A16 (h 13, catálogo con pistas):** con la API real, el follow-up «I a Lleida?» da las cifras correctas (138.144 → 143.094); el atur por comarques 2024 hace la SQL buena; salen el primer `mapa` de comarques (43, en 36 s) y la primera `piramide`. Siguen mal, y quedan para G10:
- **Renta por comarques:** «renda per habitant de cada comarca» hace `SUM(rfdb_per_habitant)` (suma rentas por habitante: 96.535 €), aunque la pista da la fórmula ponderada; lo escribe `alia-40b`. «Renda mitjana per comarques» sigue en `sense_dades`.
- **El texto atribuye cifras a la comarca equivocada:** «12,7 % al Priorat» (es el Baix Penedès); antes, «màxim a l'Alt Camp». La comprobación de cifras de G10 (7) tiene que mirar también a qué fila pertenece cada número.
- **Gráfico inestable:** la misma pregunta de Girona sale una vez en `linia` y otra en `taula`.

**Prueba del informe y del mapa (h 14):** cuatro fallos que no son de una pregunta, sino de cualquier pregunta territorial:
- **«Gràfic automàtic» por comarques → tabla de 1 fila.** «Mostra un mapa de la població per comarques l'any 2024» hizo `SELECT * FROM v_poblacio_any WHERE periode = 2024 LIMIT 10` (el total de Catalunya). Nadie comprueba que el nivel del resultado (comarca, municipio, total) sea el que pide la pregunta, y aunque haya `codi_comarca` la síntesis elige a menudo `barres` y no `mapa`. → **G11** y **E12**.
- **«Comarques» solo de Catalunya:** es lo correcto, los datos solo cubren Catalunya (947 municipios, 43 comarcas). El fallo es que la UI promete más. → **A18**.
- **El botón Municipis sale sin datos:** `MapaCatalunya` pinta siempre los dos niveles, pero `geo` trae uno solo. → **A18** (ocultar) y **G11** + contrato (traer el otro nivel).
- **El selector Espanya sale sin datos de España.** → **A18** (ocultar ya) y **A19** (extra: ingesta de INE y SEPE).
- También: el follow-up «I el 2023?» usó `LIMIT 5` (un ranking legítimo) y el texto llamó «mínimo» al 5.º. Es del verificador de cifras de Gerard (G10 (7)): comprobar en la batería si sigue pasando.

**Causas comunes:** el agente no sabe agregar tablas municipales por comarca (`GROUP BY codi_comarca, comarca`); empieza casi siempre con `prelude-9b`; el follow-up pierde el tema de la pregunta anterior; y en la pirámide la síntesis no puede proponer `piramide` sin la columna `sexe`. Con la SQL correcta, el ensamblador sí monta la `piramide` (comprobado aislando la Fase 4).

### Por qué están en amarillo 🟡

| Tarea | Qué está hecho | Qué falta y por qué sigue a medias |
| --- | --- | --- |
| **A14** (Aimé, extra) | `dades.csv`, `powerbi.pbids` en `http/export.py`, `PowerBiMenu.tsx` y Parquet. | El Excel de la conversación sigue oculto en `DownloadMenu` hasta que esté A14, y falta probar que Power BI conecta por URL. Es un extra: queda detrás del camino crítico. |
| **J9** (Jose) | `VizSwitcher.tsx` cambia de gráfico y muestra `spec.motiu` en el tooltip. | Con respuestas reales ya llegan alternativas (`barres` + `taula` en el top 10 de renta), pero aún no se ha mirado en el navegador. |
| **J12** (Jose, extra) | Los 9 `chartFactory/<tipus>.ts` restantes existen (`area`, `barres_agrupades`, `bombolla`, `caixa`, `dendrograma`, `dispersio`, `marimekko`, `pastis`, `treemap`). | «Hecho cuando» pide un fixture por tipo y en `packages/contracts/fixtures/` solo hay `resposta_barres` y `resposta_mapa_comparativa`. Se probaron con los simuladores de P7-4, no con fixtures ni con datos reales. |
| **Pipeline** (Gerard) | G1–G6, G9 y G10 integrados en `fase/i3-veu-informe`. | Ver **G11** abajo. |
| **G11** (Gerard) | **(1)** `domain/granularitat.py` puro (`nivell_demanat`, `nivell_resultat`, `coherent`, `es_ranquing_top_n`), **(2)** reintento único por incoherencia territorial en `passos/agent.py` (+ refuerzo en `sql_trivial.md`/`agent_sql.md`) y **(3 parcialmente)** en `domain/visualitzacio.py` (respetar el tipo de gráfico nombrado en la pregunta/UI y priorizar `mapa` como principal o primera alternativa cuando ya existe en las propuestas). | Pendiente por decisión de alcance temporal: **(3.2)** inyección forzada de `mapa` cuando ya sobrevivieron otros gráficos (descartada por ahora) y **(4)** pasa a G12 (D62). |
| **E9** (Enric) | Un solo contexto WebGL (`orb/motorOrbe.ts`), vértices compartidos (8.412 en vez de 50.460), menos detalle en el orbe de 48 px y `pixelRatio` ≤ 2 (PR #31). | «Hecho cuando» pide no tener frames de más de 33 ms en el portátil de la demo, y aún no se ha medido allí con `vidaRendiment()`. |

### Siguientes pasos de cada uno (h 14,5 → h 22)

**Objetivo del equipo:** que las preguntas de la demo (por municipio, por comarca con mapa, evolución, pirámide, follow-up) salgan bien con Aina real, por texto y por voz, antes de la integración `i4` (h 18).

**Aimé**
1. **Repetir la batería de la prueba real** con G10 ya integrado y apuntar el resultado aquí.
2. Revisar e integrar G11 y E12 en cuanto lleguen; probar en el navegador el selector Comarques/Municipis con `geo.alternatiu`.
3. **Integración `i3`** (`fase/i3-veu-informe` → `main`, necesita permiso) y abrir `fase/i4-visual`.
4. **A12** (h 18–22): ensayo general, plan B con fakes, prueba sin wifi y guion del pitch.
5. Extras tras el MVP: A19 (datos de España), A14 y A13.

**Gerard** (camino crítico)
1. **G11 🟡** (en i3, PR #46): `domain/granularitat.py`, reintento por nivel territorial en `passos/agent.py` y tipo nombrado / prioridad del `mapa` en `domain/visualitzacio.py`. Queda **(3.2)** forzar el `mapa` cuando sobreviven otros gráficos; **(4)** pasa a G12 (D62).
2. **G12** · niveles y granularidad, parte de Gerard (D62, `docs/16`; detalle en §6). Necesita el contrato de A20.
3. Repetir la batería real tras G10 y G11.

**Jose**
1. **J9** en el navegador con respuestas reales (alternativas y `motiu`).
2. Revisar que `histograma`, `caixa` y `piramide` se pintan con los datos de J7.
3. Extras: J12 (un fixture por tipo) y J11 (deformación táctil).

**Enric**
1. **E12** · guarda SQL: rechazar `SELECT *` y los `LIMIT` sin `ORDER BY` en consultas agrupadas por territorio, sin apuntarlos como ataques (detalle en §7).
2. **Cerrar E9:** medir `vidaRendiment()` en el portátil de la demo (sin frames de más de 33 ms).
3. Tres preguntas por voz seguidas con respuestas reales del pipeline.
4. h 16–18: vigilar `main` mientras Aimé descansa.
5. E10 ✅ (PR #36): frases puente y «Torna-ho a dir». Probarlo en el navegador.

## 1. Mapa de propiedad

### Backend (`apps/api/src/vida/`)

| Ruta | Dueño | Notas |
| --- | --- | --- |
| `main.py`, `settings.py`, `bootstrap.py` | Aimé | Rate limit (`slowapi`), URL oficial BSC (`AINA_BASE_URL`), `AINA_API_KEY` e inyección de `AsyncOpenAI` compartido en `AinaDecisio` (D57) |
| `domain/models.py` (contrato), `domain/errors.py`, `domain/fets.py` | Aimé | Modelos del contrato OpenAPI intactos. **Cesión D60:** Gerard actualiza la sección de tipos internos de IA (`TriatgeConsulta`, `NivellSQL`, `SintesiResposta`, `PropostaVisualitzacio`…) |
| `domain/visualitzacio.py` | **Gerard (D60)** | Validador estructural y ensamblador determinista de propuestas del agente → `ChartSpec` + alternativas (invoca `estadistica.py`, `mostreig.py` y `geo.py`; fallback a `taula`) |
| `domain/nivells.py` | Aimé | Nuevo en A20 (D62): niveles disponibles según el catálogo y `sql_agregada()` (función pura) |
| `domain/granularitat.py` | Gerard | Nuevo en G11: nivel territorial pedido frente al del resultado (función pura) |
| `domain/estadistica.py`, `domain/mostreig.py` | Jose | Cálculos numéricos puros (bins Freedman–Diaconis, cuartiles, pirámide, LTTB, `top_n`). `domain/perfil.py` queda deprecado (D58) |
| `domain/geo.py` | Aimé | Valida códigos Idescat y expone `construir_geo(resultat, camp_codi, camps_valor) -> Geo \| None` para el ensamblador de Gerard |
| `application/ports.py`, `canal_events.py`, `casos_us.py` | Aimé | **Cesión D60:** Gerard adapta las firmas internas de `AgentLLMPort` y `DecisioPort` (y sus fakes) para el pipeline 2A/2B + escalado + síntesis visual; Aimé añade `cobertura()` y `esquema_complet()` en `CatalegPort` |
| `application/respondre_pregunta.py` | Aimé / **Gerard (D60)** | Base implementada por Aimé; Gerard la adapta al pipeline definitivo (Fases 2A/2B, atajo follow-up vía `converses.resultat()`, paso de esquema + `fets` + muestra ≤ 20 filas a Fase 4, timeout 90 s, sin intención `informe`) |
| `application/passos/agent.py` | Gerard | Agente SQL escalonado (`A(nr)` 1-shot → `P(r)` → `A(r)`), máx. 4 intentos, `GuardaSQL`, barrera 2 `fora_cobertura`, gestión de 0 filas (D56) |
| `application/passos/nivells.py` | Gerard | Nuevo en G12 (D62): Fase 3b, SQL por nivel y `per_nivell` |
| `application/passos/veu.py` | Enric | `transcriure()` y `parlar()` (eventos `audio` con `asyncio.Semaphore(2)` para respetar 60 RPM / 20 concurrentes, D57) |
| `application/generar_informe.py` | **Aimé (D61, cedido por Gerard)** | Activado manualmente desde el frontend (D59). Genera en segundo plano; el frontend sondea el estado |
| `application/exportar_dades.py`, `gestionar_converses.py`, `ingerir_dataset.py` | Aimé | |
| `adapters/inbound/http/__init__.py` | Aimé | Registra todos los routers desde P1 |
| `adapters/inbound/http/{salut,consultes,converses,export,fonts,errors,limit,dependencies}.py` | Aimé | `POST /consultes/{id}/comandes` vive en `consultes.py` |
| `adapters/inbound/http/veu.py` | Enric | `POST /consultes/veu` |
| `adapters/inbound/http/audio.py` | Enric | `/audio/*`, `/tts` |
| `adapters/inbound/http/seguretat.py` | Enric | |
| `adapters/inbound/http/informes.py` | **Aimé (D61)** | |
| `adapters/inbound/cli/` | Aimé | |
| `adapters/outbound/aina/client.py`, `llm.py`, `decide.py`, `prompts/` | Gerard | `client.py` es el `AsyncOpenAI` compartido (también por `decide.py`, D57); `prompts/`: `sql_trivial.md`, `agent_sql.md`, `sintesi_visualitzacio.md`, `aclariment.md`, `resum_informe.md` |
| `adapters/outbound/aina/stt.py`, `tts.py`, `normalitzador.py` | Enric | Importan `client.py`, no lo editan |
| `adapters/outbound/duckdb/`, `export/`, `converses/` | Aimé | `cataleg.py` expone `cobertura()` y `esquema_complet()` leyendo el bloque `cobertura` de `data/catalog/*.yaml` |
| `adapters/outbound/sqlguard/`, `fitxers/` | Enric | |
| `adapters/outbound/informe/` | **Aimé (D61)** | PDF con matplotlib (`pdf.py`, `grafics.py`), sin WeasyPrint |
| `adapters/outbound/fakes/<puerto>.py` | El dueño del puerto | Gerard mantiene `fakes/llm.py` y `fakes/decide.py` alineados con las nuevas firmas |
| `pyproject.toml`, `uv.lock` | Aimé | Todas las dependencias se instalan en P1 |

### Frontend (`apps/web/`)

| Ruta | Dueño | Notas |
| --- | --- | --- |
| `package.json`, `pnpm-lock.yaml`, `vite.config.ts`, `components.json` | Jose | Todas las librerías se instalan en P2 |
| `src/main.tsx`, `src/app/`, `src/chat/`, `src/composer/`, `src/components/ui/` | Jose | |
| `src/answer/` (salvo `answer/map/`) | Jose | `chartFactory/index.ts` ya registra los 16 tipos desde P2 (los que faltan pintan `taula`) |
| `src/answer/map/`, `public/geo/` | Aimé | Jose aportó los mapas de España y sus modos (PR #24, `p11-mapes/espanya-modes`) |
| `src/export/DownloadMenu.tsx`, `src/export/PowerBiMenu.tsx`, `src/history/` | Aimé | Esqueletos creados por Jose en P2 |
| `src/export/InformeDialog.tsx` | **Aimé (D61)** | Esqueleto creado por Jose en P2 |
| `src/orb/OrbScene.tsx`, `src/orb/shaders/orb.vert.glsl`, `orb.frag.glsl` | Enric | `orb.vert.glsl` incluye `deformacio.glsl` |
| `src/orb/useOrbTouch.ts`, `src/orb/shaders/deformacio.glsl` | Jose | Deformación táctil (D46). En P2 queda como función vacía |
| `src/voice/` | Enric | |
| `src/api/client.ts`, `src/api/sse.ts`, `src/api/mocks/` | Jose | `sse.ts` solo llama a acciones de los slices |
| `src/api/schema.d.ts` | Nadie | Generado con `make types` |
| `src/state/store.ts`, `src/state/orbMachine.ts` | Jose | 8 estados (D47) |
| `src/state/slices/{conversa,artefactes,orbe,preferencies}.ts` | Jose | |
| `src/state/slices/veu.ts` | Enric | `preguntarPerVeu`, `onAudio`, `nivellAudio`, voz on/off |
| `src/state/slices/informe.ts` | **Aimé (D61)** | |
| `src/state/queries/{converses,fonts,salut}.ts` | Aimé | TanStack Query |
| `src/state/queries/informes.ts` | **Aimé (D61)** | |
| `src/state/queries/pont.ts` | Enric | |
| `src/theme/tokens.css`, `format.ts`, `textos/comu.ts`, `textos/suggeriments.ts` | Jose | |
| `src/theme/textos/veu.ts` | Enric | |
| `src/theme/textos/{export,historial,mapa}.ts` | Aimé | |
| `src/theme/textos/informe.ts` | **Aimé (D61)** | |

### Resto

| Ruta | Dueño |
| --- | --- |
| `packages/contracts/` (YAML, fixtures, scripts) | Aimé (los cambios, en `contract/…`) |
| `data/` | Aimé |
| `docs/`, `AGENTS.md`, `CLAUDE.md`, `Makefile`, `.gitignore`, `README.md` | Aimé |
| `.claude/` | Opcional, de quien la use |

## 2. Esqueleto con huecos (lo que evita casi todos los choques)

En la h 0–3, **P1 (Aimé) y P2 (Jose) crean todos los ficheros del mapa, también los de los demás**, vacíos pero con su firma, y los dejan registrados y cableados: routers en `http/__init__.py`, adaptadores en `bootstrap.py` (en modo fake), slices en `store.ts`, componentes en sus layouts, los 16 tipos en `chartFactory/index.ts` y `deformacio.glsl` incluido en el shader. A partir de la integración `i1` cada uno **solo rellena sus propios ficheros** y nadie vuelve a tocar los ficheros compartidos.

## 3. Pedir un cambio en un fichero que no es tuyo

```
[PETICIÓ] para: Jose · fichero: src/state/store.ts
qué: añadir la acción `obrirHistorial()` al slice de conversa
por qué: P13-2 (HistoryDrawer) · bloquea: no (uso un botón temporal)
```

El dueño lo hace en su próxima rama de paso. Si bloquea a alguien, va primero.

## 4. Aimé · plataforma, datos, mapas, salidas + integración

| # | Horas | Tarea | Rama | Ficheros | Necesita (mientras tanto) | Hecho cuando |
| --- | --- | --- | --- | --- | --- | --- |
| A1 ✅ | 0–1 | P1-1 Esqueleto API: dependencias, settings, `/salut`, rate limit | `p01-api/esqueleto` | `pyproject.toml`, `main.py`, `settings.py`, `http/salut.py` | — | `make dev-api` responde |
| A2 ✅ | 1–2 | P1-2/3 Modelos, errores, 11 puertos, fakes, `bootstrap.py` y **esqueletos de todos los ficheros del backend** (§2) | `p01-api/models-ports-fakes` | `domain/`, `application/`, `adapters/`, `bootstrap.py` | — | `USE_FAKES=true` arranca y mypy pasa |
| A3 ✅ | 2–3 | P1-4 `canal_events`, `POST /consultes`, SSE, `GET /consultes/{id}`, errores | `p01-api/sse` | `canal_events.py`, `http/{consultes,errors}.py` | — | `curl` muestra `events_veu.sse` en orden |
| — | 3 | **Integración `i1`** (`fase/i1-esqueleto` → `main`; abre `fase/i2-text`) | — | — | — | Demo de 1 min |
| A4 ✅ | 3–5 | P3-1 Ingesta con Polars + `dim_territori` + vistas `v_*` + catálogo YAML | `p03-datos/ingesta` | `data/`, `cli/`, `ingerir_dataset.py` | — | `make ingest` crea `vida.duckdb` |
| A5 ✅ | 5–6 | P3-3 `ConsultaDadesPort` + `CatalegPort` (`cobertura()`, `esquema_complet()`) + bloque `cobertura` en `data/catalog/*.yaml` + `/fonts` | `p03-datos/cataleg-consulta` | `data/catalog/*.yaml`, `outbound/duckdb/`, `fakes/cataleg.py`, `http/fonts.py` | — | `cobertura()` resume temas/años y `esquema_complet()` cabe en ≤ 4k tokens |
| A5b ✅ | 6 | **Soporte D57 para Gerard:** `settings.py` (`AINA_BASE_URL` oficial BSC + `AINA_API_KEY` con alias `HELMCODE_API_KEY`) y `bootstrap.py` (inyectar `AsyncOpenAI` compartido a `AinaDecisio`) | `p01-api/bsc-config` | `settings.py`, `bootstrap.py`, `apps/api/.env.example` | — | `AinaDecisio` recibe el cliente OpenAI y apunta a `hackathon-api.applied-intelligence.bsc.es/v1` |
| A6 ✅ | 6–8 | P5-1 `RespondrePregunta` base (texto) | `p05-orquestacio/respondre-text` | `respondre_pregunta.py` | Agente (Gerard): fake de `passos/agent.py` | Evento `resultat` base (Gerard lo adapta en G6 al pipeline 2A/2B) |
| A7 ✅ | 8–9 | P5-2/3 `fets`, Parquet del resultado (`converses.resultat()`), guardado SQLite | `p05-orquestacio/fets-converses` | `domain/fets.py`, `outbound/converses/` | `FitxersPort` (Enric) o su fake | Respuesta y `Resultat` Parquet guardados y recuperables para follow-up |
| — | 9 | **Integración `i2`** (abre `fase/i3-veu-informe`) | — | — | — | Texto de punta a punta con pipeline 2A/2B + cobertura BD |
| A8 ✅ | 9–11 | P12-1 Excel de una respuesta (tabla con nombre + gráfico nativo) | `p12-sortides/xlsx` | `outbound/export/xlsx.py`, `exportar_dades.py`, `http/export.py` | — | Se abre en Excel |
| A9 ✅ | 11–12 | P12-3 `DownloadMenu` (solo xlsx) | `p12-sortides/menu` | `export/DownloadMenu.tsx`, `textos/export.ts` | — | Descarga desde la card |
| A10 ✅ | 12–13 | P11-1 `geo.py`: `construir_geo()` con códigos Idescat y `geo.capes` (llamado desde `visualitzacio.py` de Gerard) | `p11-mapes/geo` | `domain/geo.py` | — | Construye `Geo` válido para comarcas/municipios con 1 o 2 capas |
| A11 ✅ | 13–16 | P11-2 `MapaCatalunya`: coropleta y extrusión | `p11-mapes/coropleta` | `answer/map/`, `public/geo/`, `textos/mapa.ts` | — | Pinta comarcas y municipios |
| — | 14 | **Integración `i3`** (abre `fase/i4-visual`) | — | — | — | Voz e informe PDF manual |
| — | 16–18 | Descanso | — | — | — | Enric vigila `main` |
| — | 18 | **Integración `i4`** (abre `fase/i5-mvp`) | — | — | — | Orbe, gráficos ensamblados y mapa |
| A12 ⬜ | 18–22 | Ensayo general de la demo (preguntas libres, follow-ups, `fora_abast`, `sense_dades`), plan B con fakes, prueba sin wifi, guion del pitch (**sin caché hardcodeada**, D56) | `p15-demo/pitch` | `README.md`, guion | — | Batería general + controles de cobertura funcionando por texto y voz |
| — | 22 (8:00) | **Integración `i5` · `v1.0-mvp`** (abre `fase/i6-extres`) | — | — | — | MVP en `main` |
| A13 ⬜ | Extra | P13 Historial: `/converses` + `HistoryDrawer` | `p13-historial/…` | `http/converses.py`, `gestionar_converses.py`, `history/`, `queries/converses.ts` | — | Buscar y reabrir una conversación |
| A14 🟡 | Extra | Power BI: `dades.csv`, `.pbids`, `PowerBiMenu`; Excel de la conversación; Parquet | `p12-sortides/powerbi` | `outbound/export/`, `http/export.py`, `export/PowerBiMenu.tsx` | — | Power BI conecta por URL |
| A15 ✅ | Extra | Mapas: calor y comparativa | `p11-mapes/comparativa` | `answer/map/` | — | Dos capas sincronizadas |
| A16 ✅ | 12,5–13 | Pistas de agregación en el catálogo para el agente: bloque `pistes` en los 8 YAML (agrupar por comarca, renta por habitante ponderada, columnas de año de `v_atur_comarques`, pirámide con `sexe`, municipio por nombre exacto) y sección «Com consultar-la» en `esquema_complet()` | `p03-datos/pistes-cataleg` | `data/catalog/*.yaml`, `domain/models.py` (`TaulaCataleg.pistes`), `outbound/duckdb/cataleg.py` | — | `esquema_complet()` las incluye (~2,7k tokens, ≤ 4k) |
| A17 ✅ | 13–14 | P14-1/2/3 Informe PDF (antes G7–G8, D61): `GenerarInforme` en segundo plano (`generant` → `llest`/`error`), PDF con matplotlib (portada con resumen y cifras clave; una página por consulta con gráfico, tabla, consulta y fuentes; paginación automática). El frontend (`InformeDialog`, slice, queries, textos) ya estaba | `p14-informe/pdf` | `generar_informe.py`, `outbound/informe/`, `http/informes.py`, frontend del informe | — | Descarga el PDF desde la card |
| A18 ✅ | 14–16 | Mapa según los datos: **(1)** `MapaCatalunya` ofrece Comarques/Municipis solo con los niveles que traen datos (`geo.nivell` y `geo.alternatiu` si tiene algún valor; con uno solo, sin selector) y el ámbito lo decide `detectarTerritori(geo)` sin selector (Espanya no aparece mientras los datos sean de Catalunya; las geometrías de Jose se quedan); **(2)** pistas en `v_poblacio_any.yaml`: «només el total de Catalunya» y la SQL por comarques sobre `poblacio_municipis`; **(3)** contrato (PR #38): `Geo.alternatiu` opcional con el esquema `GeoNivell` (misma forma que `Geo`), fixture `resposta_mapa_comparativa` con `alternatiu` a nivel municipio | `p11-mapes/nivells-dades` (contrato en `contract/geo-alternatiu`) | `answer/map/MapaCatalunya.tsx`, `data/catalog/v_poblacio_any.yaml`, `packages/contracts/`, `domain/models.py`, `docs/06` | — | Sin botones ni ámbitos vacíos; con `alternatiu`, los dos niveles pintan datos |
| A19 ⬜ | Extra | Datos de España para el ámbito Espanya: padrón del INE (API JSON `servicios.ine.es/wstempus/js/ES/DATOS_TABLA/{id}`, tablas 33781, 33956, 68065), renta municipal del INE (ADRH, operación 353), paro registrado por municipio del SEPE (datos.gob.es) y `dim_territori_espanya` (municipio → provincia → CCAA con el código INE de 5 dígitos). Fuera de Catalunya, provincia y CCAA en vez de comarca (las comarcas agrarias del MAPA son otra división) | `p03-datos/espanya` | `data/scripts/`, `data/catalog/`, `ingerir_dataset.py` | — | Una pregunta por provincias pinta el mapa de España |
| A20 ⬜ | 15–17 | Niveles y granularidad, parte de Aimé (D62, `docs/16` §4–§5): **(1)** contrato en `contract/nivells`: `Aclariment.tipus`/`dimensions`, `DimensioNivells`, `OpcioNivell`, `NovaConsulta.nivells`/`consulta_origen_id`/`preguntar_nivells`, `Visualitzacio.per_nivell`, `VistaNivell`, `Resposta.nivells_disponibles`, con los fixtures `resposta_aclariment_nivells.json` y `resposta_per_nivell.json`; **(2)** bloque `nivells`/`mesures` en los 6 YAML y `CatalegPort.nivells()`; **(3)** `domain/nivells.py` (`nivells_disponibles`, `cal_preguntar`, `sql_agregada`) y `fets_resum()` en `fets.py`; **(4)** `MapaCatalunya` toma los niveles de `per_nivell` si llega | `contract/nivells` → `p05-orquestacio/nivells` | `packages/contracts/`, `domain/models.py`, `data/catalog/`, `ports.py`, `outbound/duckdb/cataleg.py`, `domain/{nivells,fets}.py`, `answer/map/` | — | Fixtures válidos; `sql_agregada` da provincias que suman el total de Catalunya |

## 5. Jose · web base, respuesta, gráficos y orbe (estados y deformación)

| # | Horas | Tarea | Rama | Ficheros | Necesita (mientras tanto) | Hecho cuando |
| --- | --- | --- | --- | --- | --- | --- |
| J1 ✅ | 0–1 | P2-1 Vite + React 19 + Tailwind + shadcn + todas las librerías + `make types` | `p02-web/esqueleto` | `package.json`, `vite.config.ts`, `components.json`, `main.tsx` | — | `make dev-web` |
| J2 ✅ | 1–2 | P2-2 `client.ts`, `sse.ts` (cada evento llama a una acción de slice), mocks | `p02-web/cliente-sse-mocks` | `api/` | — | `make mocks` recibe `resultat` |
| J3 ✅ | 2–3 | P2-3/4 `store.ts`, `orbMachine.ts` con los 8 estados, layouts con orbe provisional, `theme/` y **esqueletos de todos los ficheros del frontend** (§2) | `p02-web/store-layouts` | `state/`, `app/`, `theme/`, esqueletos | — | Cambia de layout con el mock |
| J4 ✅ | 3–5 | P6-1/2 `RespostaCard`, Markdown, `DataTable`, `QueryExplainer`, `FontBadge` | `p06-resposta/card` | `chat/`, `answer/` | — | Pinta `resposta_barres.json` |
| J5 ✅ | 5–7 | P6-3 `VizRenderer` + `chartFactory` de `barres`, `linia`, `kpi`, `taula` | `p06-resposta/grafics-base` | `answer/chartFactory/` | — | 4 tipos pintados |
| J6 ✅ | 7–8 | P6-4 `TextComposer` + estados especiales con 4 preguntas genéricas (D49) | `p06-resposta/composer` | `composer/`, `chat/`, `textos/suggeriments.ts` | — | Pregunta por texto contra el mock |
| J7 ✅ | 8–10 | P7-1 `estadistica.py` (bins Freedman–Diaconis, cuartiles boxplot, pirámide con `homes` en negativo) + `mostreig.py` (LTTB y `top_n` + «Altres») *(liberado de `perfil.py` y reglas de puntuación por D58/D60)* | `p07-viz/estadistica-mostreig` | `domain/{estadistica,mostreig}.py` | — | Funciones puras listas para ser invocadas por `visualitzacio.py` (Gerard) |
| J8 ✅ | 10–12 | P7-2 `chartFactory` de `piramide` e `histograma` + ajuste de `barres`/`linia`/`kpi`/`taula` con fixtures reales | `p07-viz/chartfactory-mvp` | `answer/chartFactory/` | — | Todos los tipos MVP pintados sin errores |
| J9 🟡 | 12–13 | P7-3 `VizSwitcher` (principal ↔ alternativas devueltas por el agente, mostrando `motiu` en tooltip) | `p07-viz/switcher` | `answer/VizSwitcher.tsx` | — | Cambia de gráfico coherente |
| J10 ✅ | 13–15 | Transición del orbe a la izquierda con Motion (estado `transicio_al_xat`) | `p02-web/transicio` | `app/Layout*.tsx`, `state/orbMachine.ts` | `OrbScene` (Enric) o el orbe provisional | < 600 ms sin saltos |
| J11 ⬜ | Extra (desde h 15) | P16 Deformación táctil gaussiana (D46) | `p16-orbe-tactil/deformacio` | `orb/useOrbTouch.ts`, `orb/shaders/deformacio.glsl` | `OrbScene` (Enric) | Se hunde donde tocas y rebota |
| — | 19–21 | Descanso | — | — | — | — |
| J12 🟡 | Extra | Los 9 tipos de gráfico restantes en frontend (`chartFactory/<tipus>.ts`, uno por rama) | `p07-viz/<tipus>` | `answer/chartFactory/<tipus>.ts` | — | Un fixture por tipo |
| J13 ✅ | Extra | PNG/SVG del gráfico | `p07-viz/export-imatge` | `answer/VizSwitcher.tsx` | — | Descarga la imagen |
| J14 ⬜ | 15–18 | Niveles y granularidad, parte de Jose (D62, `docs/16` §6): **(1)** `Aclariment.tsx` con `tipus: nivells`: chips con casilla por dimensión, `demanat` preseleccionado, «Consultar» y «Només el que he demanat»; acción `respondreNivells()` en `conversa.ts`; **(2)** pestañas de nivel con `per_nivell` encima de `VizSwitcher` (`artefactes[id].nivellActiu`) y `DataTable` del nivel activo; **(3)** mocks con los dos fixtures nuevos. Extra: chips «Afegeix nivells», «Recorda-ho en aquesta conversa» y selector «Nivells» del composer | `p06-resposta/nivells` | `chat/Aclariment.tsx`, `answer/`, `state/slices/{conversa,artefactes,preferencies}.ts`, `api/mocks/`, `textos/comu.ts`, `composer/` | A20 (1) (contrato y fixtures) | Recorrido de `docs/16` §9 con mocks |

## 6. Gerard · Pipeline agéntico completo (D56–D60) e informe PDF manual

> **Carga asumida por Gerard (D60):** implementa de punta a punta el nuevo pipeline de modelos (router 2A/2B, agente SQL escalonado con doble barrera de cobertura, síntesis/selección visual JSON en Fase 4, validador/ensamblador `domain/visualitzacio.py` y adaptación de `respondre_pregunta.py` + tipos/puertos internos), además del informe PDF manual desde la card. Especificación exacta en [`docs/08-ia-y-agente.md`](08-ia-y-agente.md) y [`docs/13-referencia-api-aina.md`](13-referencia-api-aina.md).

| # | Horas | Tarea | Rama | Ficheros | Necesita (mientras tanto) | Hecho cuando |
| --- | --- | --- | --- | --- | --- | --- |
| G1 ✅ | 0–1.5 | P4-1 Probar los 5 modelos en `hackathon-api.applied-intelligence.bsc.es/v1` (`apps/api/scratch/`, ignorado por git) + `aina/client.py` (`timeout=45`, `max_retries=1`) | `p04-ia/client` | `aina/client.py` | `AINA_API_KEY` | Latencias y streaming verificados en los 5 modelos (ver `docs/13`) |
| G2 ✅ | 1.5–2.5 | P4-2 Contratos internos del nuevo pipeline: nuevos tipos en `domain/models.py` (`Intencio` sin `informe`, `NivellSQL`, `TriatgeConsulta`, `RespostaSqlDirecta`, `PropostaVisualitzacio`, `SintesiResposta`, `ResultatAgent`), firmas en `ports.py` y actualización de `fakes/{llm,decide}.py` | `p04-ia/contratos-internos` | `domain/models.py` (sección internos), `application/ports.py`, `fakes/{llm,decide}.py` | Aviso a Aimé (D60) | `make check` y `make fakes` en verde sin tocar `openapi.yaml` |
| G3 ✅ | 2.5–4 | P4-3 `decide.py`: `catdecide-1` vía `POST /chat/completions` (`AsyncOpenAI`). **Fase 2A** (`triar`: `intencio` + `nomes_explicacio_previa` con `cobertura()` en `state`, `confidence >= 0.80` en `dades`, `decided=true` estricto en follow-up, fail-open) y **Fase 2B** (`puntuar_complexitat`: `score` 0/1/2 sobre tablas/vistas, fail-open a `estandard`) | `p04-ia/catdecide-2a-2b` | `aina/decide.py` | A5b (`bootstrap.py`) y `cobertura()` de A5 (o texto mock temporal) | Clasifica correctamente `dades`, `fora_abast`, `ambigua`, atajo follow-up y niveles `0/1/2` |
| — | 3 | **Integración `i1`** | — | — | — | — |
| G4 ✅ | 4–6.5 | P4-4 Agente SQL escalonado + Barrera 2 de BD acotada: `prompts/sql_trivial.md`, `prompts/agent_sql.md`, `aina/llm.py` (`A(nr)` 1-shot + `P(r)`/`A(r)` con `stream=True`, reconstrucción de `tool_calls`, control de `finish_reason=="length"` y timeout 45 s) y `application/passos/agent.py` (escalado `A(nr)→P(r)→A(r)`, máx. 4 intentos, `GuardaSQL`, tool `declarar_fora_cobertura`, gestión de 0 filas con máx. 1 verificación) | `p04-ia/agent-sql-escalonat` | `aina/llm.py`, `application/passos/agent.py`, `aina/prompts/{sql_trivial,agent_sql}.md` | DuckDB (Aimé) y `GuardaSQL` (Enric) o sus fakes | Resuelve consultas triviales/estándar/complejas, escala en fallo y detecta `fora_cobertura` y 0 filas |
| G5 ✅ | 6.5–8 | P4-5 Fase 4 post-SQL + validador/ensamblador visual: `prompts/sintesi_visualitzacio.md`, `prompts/aclariment.md`, `llm.sintetitzar_resposta()` (1 llamada JSON `A(nr)` con esquema + `fets` + muestra ≤ 20 filas, 1 reintento + fallback determinista) y `domain/visualitzacio.py` (valida columnas/compatibilidad, llama a `estadistica.py`/`mostreig.py`/`geo.py`, fallback seguro a `taula`) | `p04-ia/sintesi-visualitzacio` | `aina/llm.py`, `aina/prompts/{sintesi_visualitzacio,aclariment}.md`, `domain/visualitzacio.py` | `estadistica.py`/`mostreig.py` (Jose) y `geo.py` (Aimé) — hasta entonces usa sus esqueletos + fallback `taula` | Devuelve JSON válido con visualizaciones coherentes y `ChartSpec`s validados; degrada a `taula` si falla |
| G6 ✅ | 8–9.5 | P4-6 Adaptar `RespondrePregunta` al pipeline definitivo: cablear Fases 2A → 2B → 3 → 4 → 5, atajo de follow-up recuperando el `Resultat` previo vía `converses.resultat()`, envío de `frases_veu` (y mensajes cortos de estados especiales) al TTS en paralelo, presupuesto global de 90 s, sin intención `informe` | `p04-ia/orquestacio-pipeline` | `application/respondre_pregunta.py` | Coordinación con Aimé (D60) | Flujo completo por texto y follow-up pasando `make check` y entregando SSE `resultat` |
| — | 9 | **Integración `i2`** | — | — | — | — |
| G7 → A17 | 9.5–12.5 | P14-1 `GenerarInforme` + PDF manual. **Cedida a Aimé (D61)**, ver A17 | — | — | — | — |
| G8 → A17 | 12.5–14 | P14-2/3 `/informes` + `InformeDialog`. **Cedida a Aimé (D61)**, ver A17 | — | — | — | — |
| — | 14 | **Integración `i3`** | — | — | — | — |
| G9 ✅ | 14–19 | P4-7 Afinado integral y batería general: probar preguntas libres variadas, follow-ups con/sin nueva SQL, casos `fora_abast` (Barrera 1) y `fora_cobertura`/0 filas (Barrera 2), umbrales de `catdecide-1`, tiempos reales y calidad de selección visual | `p04-ia/afinar` | `aina/prompts/`, `aina/{decide,llm}.py`, `passos/agent.py`, `domain/visualitzacio.py` | `estadistica.py`/`mostreig.py` (Jose) y `geo.py` (Aimé) integrados | Batería general + controles de cobertura + follow-ups consistentes 3 veces seguidas sin hardcodeos |
| G10 ✅ | 12,5–16 | P4-8 Fallos de la prueba real (§0), por orden: **(1)** si todos los intentos SQL se bloquean, devolver `sense_dades`/`fora_cobertura` en vez de lanzar `SqlBloquejada` (hoy «Quines dades tens?» acaba en error visible); **(2)** preguntas sobre qué datos hay → explicación con `cobertura()` en Fase 2A, sin agente SQL; **(3)** agregación por comarca en `agent_sql.md`/`sql_trivial.md` con ejemplo (`GROUP BY codi_comarca, comarca` sobre `poblacio_municipis`, `renda_municipis`, `atur_municipis`) y `v_atur_comarques` con el año en la columna; **(4)** follow-up: pasar al agente la pregunta y la SQL anteriores para que «I a Lleida?» cambie solo el municipio; **(5)** pirámide: mantener `sexe` en el `GROUP BY`; **(6)** empezar con `alia-40b` cuando haya agregación, «per comarques», ranking o mapa, para no gastar 50–73 s; **(7)** comprobar que cada cifra de `text_resposta` está en `fets` o en la muestra | `p04-ia/proves-reals` | `aina/prompts/`, `aina/{decide,llm}.py`, `passos/agent.py`, `domain/visualitzacio.py` | A16 (Aimé) ayuda pero no bloquea | Las 14 preguntas de la prueba real de §0 bien 2 veces seguidas, cada una en < 30 s, sin hardcodeos (D56) |
| G11 🟡 | 14–17 | P4-9 Nivel territorial y mapa (versión reducida en curso): **✅ (1)** `domain/granularitat.py` puro (`nivell_demanat` sin exigir desglose en preguntas de conteo, `nivell_resultat` sobre `codi_geo`/`codi_*` y `coherent()` en catalán); **✅ (2)** `passos/agent.py` (1 reintento con el motivo de `coherent()` como feedback en `A(nr)` y `P(r)`/`A(r)`, conservando el resultado previo si falla el reintento) + refuerzo en `sql_trivial.md`/`agent_sql.md`; **✅ (3 parcial)** `domain/visualitzacio.py`: detecta y respeta el tipo nombrado en la pregunta o `tipus_preferit`, y si ya hay `mapa` válido lo prioriza como principal en preguntas territoriales (sin ranking top-N) o primera alternativa. **Pendiente:** **⬜ (3.2)** forzar `mapa` cuando sobreviven otros gráficos y **(4)** pasa a G12 (D62) | `p04-ia/nivell-territorial` | `domain/granularitat.py`, `passos/agent.py`, `domain/visualitzacio.py`, `aina/prompts/{sql_trivial,agent_sql}.md` *(pendiente para (4): `respondre_pregunta.py`, `ports.py`, `aina/llm.py`, `fakes/llm.py`)* | El contrato de A18 (`Geo.alternatiu`) ya está en i3 | Versión completa: «Població / atur / renda per comarques» con «Gràfic automàtic» dan `mapa` de 43 comarcas y el botón Municipis pinta datos |
| G12 ⬜ | 17–19 | Niveles y granularidad, parte de Gerard (D62, `docs/16` §3 y §5.2): Fase 3b en `respondre_pregunta.py` + `passos/nivells.py`: tras la SQL base, decidir con `cal_preguntar()` si se devuelve `aclariment` `tipus: nivells` (sin síntesis); con `consulta_origen_id`, recuperar SQL y `Resultat`, generar las SQL por nivel (`sql_agregada()` hacia arriba; una reescritura `A(nr)` con `prompts/reescriure_nivell.md` hacia abajo), guarda + DuckDB en paralelo (≤ 10 s), `ensamblar_visualitzacio` por nivel → `per_nivell`, y una sola síntesis con los `fets` del nivel principal + `fets_resum` del resto. **Sustituye G11 (4)** | `p04-ia/nivells` | `respondre_pregunta.py`, `passos/nivells.py`, `aina/llm.py`, `aina/prompts/`, `fakes/llm.py` | A20 (contrato y `nivells.py`); G11 (1)–(3) | Las comprobaciones de `docs/16` §9 con la API real |
| — | 19–21 | Descanso | — | — | — | — |

## 7. Enric · seguridad, voz completa y escena del orbe

| # | Horas | Tarea | Rama | Ficheros | Necesita (mientras tanto) | Hecho cuando |
| --- | --- | --- | --- | --- | --- | --- |
| E1 ✅ | 0–2 | P8-1 Guarda SQL con sqlglot (módulo puro) | `p08-seguretat/guarda-sql` | `outbound/sqlguard/` | — | Bloquea las 10 SQL de `docs/09` |
| E2 ✅ | 2–3 | P8-3 `FitxersPort` + registro de bloqueadas (en memoria) | `p08-seguretat/fitxers` | `outbound/fitxers/`, `sqlguard/bloquejades.py` | — | Guarda y sirve un fichero |
| — | 3 | **Integración `i1`** | — | — | — | — |
| E3 ✅ | 3–5 | P9-1 `stt.py` + `POST /consultes/veu` + `transcriure()` | `p09-veu/stt` | `aina/stt.py`, `http/veu.py`, `passos/veu.py` | `aina/client.py` (Gerard, h 2) | Transcribe un WAV |
| E4 ✅ | 5–7 | P9-2 Normalizador (sin Markdown, fechas `dd/mm` y `dd/mm/aaaa`, números, `%`) + `tts.py` (`voice=str(...)`, `mp3`) + `parlar()` frase a frase con **`asyncio.Semaphore(2)`** (protege 60 RPM / 20 concurrentes, D57) + `GET /audio/{id}` | `p09-veu/tts-frases` | `aina/{tts,normalitzador}.py`, `passos/veu.py`, `http/audio.py` | — | Primera frase en < 4 s sin provocar `429` |
| E5 ✅ | 7–8 | P9-3 `useRecorder` con vad-web → WAV + `preguntarPerVeu()` | `p09-veu/gravacio` | `voice/useRecorder.ts`, `slices/veu.ts` | — | Corta a 1,2 s de silencio |
| E6 ✅ | 8–10 | P9-4 `AudioQueue` + `AnalyserNode` → `nivellAudio` + voz on/off | `p09-veu/cua-audio` | `voice/AudioQueue.ts`, `slices/veu.ts`, `textos/veu.ts` | — | Suena en orden |
| — | 9 | **Integración `i2`** | — | — | — | — |
| E7 ✅ | 10–13 | P10-1 `OrbScene` + shaders con los 8 estados de `orbMachine` | `p10-orbe/shader` | `orb/OrbScene.tsx`, `orb/shaders/orb.{vert,frag}.glsl` | — | Sustituye al orbe provisional |
| E8 ✅ | 13–14 | P10-2 Reacción a `nivellAudio` en `escoltant` y `parlant` | `p10-orbe/audio` | `orb/` | — | Late con la voz |
| — | 14 | **Integración `i3`** (la voz entra en `main`) | — | — | — | 3 preguntas por voz seguidas |
| E9 🟡 | 14–16 | P10-4 Rendimiento en el portátil de la demo | `p10-orbe/rendiment` | `orb/` | — | Sin frames de más de 33 ms |
| — | 16–18 | Vigila `main` mientras Aimé descansa | — | — | — | — |
| E10 ✅ | Extra | Frases puente + «Torna-ho a dir» | `p09-veu/pont` | `http/audio.py`, `aina/tts.py`, `voice/AudioQueue.ts`, `queries/pont.ts` | — | Suena una frase al empezar a procesar |
| E12 ⬜ | 14–15 | Guarda SQL de calidad en `validar(sql)` (sin cambiar el puerto): **(1)** rechazar `SELECT *` (también `t.*`) en la consulta exterior; **(2)** rechazar `LIMIT` < 43 cuando hay `GROUP BY` por código territorial y no hay `ORDER BY` (subconjunto arbitrario; con `ORDER BY` es un ranking y pasa). Motivo corto en catalán, que `agent.py` ya devuelve como feedback. Estos rechazos lanzan `SqlBloquejada` pero **no** se apuntan en `RegistreBloquejades` (no son ataques y no deben salir en la demo de E11) | `p08-seguretat/guarda-territori` | `outbound/sqlguard/guarda.py` | — | `SELECT *` rechazado sin salir en `/seguretat/bloquejades`; «població per comarques» da las 43; «les 5 comarques amb més atur» sigue pasando |
| E13 ⬜ | 17–18 | Niveles y granularidad, parte de Enric (D62, `docs/16` §5.2 y §6.4): **(1)** comprobar que la SQL de agregación (`WITH base AS (…) SELECT … JOIN dim_territori … GROUP BY ALL`) pasa la guarda y no se apunta en `RegistreBloquejades`; ajustar solo si no; **(2)** extra: por voz, última frase «També tinc dades per …» y «i per províncies?» como follow-up con `consulta_origen_id` | `p08-seguretat/nivells` | `outbound/sqlguard/`, `passos/veu.py` | A20 (`sql_agregada`) | La SQL de agregación pasa y las 10 SQL de `docs/09` siguen bloqueadas |
| E11 ✅ | Extra | `GET /seguretat/bloquejades` + demo de seguridad | `p08-seguretat/bloquejades` | `http/seguretat.py` | — | 2 ataques bloqueados en vivo |
| — | 20–22 | Descanso | — | — | — | — |

## 8. Reglas de convivencia

1. **Antes de editar un fichero, comprueba en §1 que es tuyo.** Si no lo es, pide el cambio (§3).
2. **Una tarea = una rama de paso** desde la fase abierta (`docs/10`). Nunca trabajes en la rama de otro.
3. **Si te bloquea otra parte,** usa su fake o su mock y sigue. No escribas tú su parte.
4. **Si acabas antes,** sigue con tus extras por orden. Si no te quedan, pregunta a Aimé a quién ayudar: ayudar es revisar, probar o hacer una tarea que el dueño te cede por escrito (cambia el dueño de esos ficheros en §1).
5. **Contrato:** solo Aimé, en `contract/…`. Si necesitas un campo, pídelo.
