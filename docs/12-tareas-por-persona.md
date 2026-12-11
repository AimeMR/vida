# 12 · Tareas por persona y propiedad de ficheros

Cada fichero del repo tiene **un único dueño**. Solo su dueño (o la IA que use su dueño) lo edita. Si necesitas un cambio en un fichero que no es tuyo, se lo pides al dueño en el chat del equipo con el formato de la §3. Así 4 personas y 4 IA trabajan a la vez sin conflictos (D55).

**Corte del MVP: 8:00 del 12 de diciembre (D51).** Las horas son relativas al inicio (h 0). Si el hackathon empieza a las 10:00, **las 8:00 son la h 22**. Si empieza a otra hora, se desplaza todo igual.

## 0. Estado y replanificación (11 dic, 21:30 · h 11,5)

> Foto del momento en `fase/i2-text`. Las marcas de las tablas §4–§7 siguen esta leyenda: ✅ hecha e integrada · 🟡 a medias · ⬜ pendiente. Quedan unas **10,5 h** hasta el corte (h 22).

### Qué funciona hoy

| Parte | Estado |
| --- | --- |
| Web: preguntar por texto, card con texto, tabla, consulta, fuentes | ✅ |
| Datos reales (DuckDB), guardado de conversaciones, Excel/CSV/Parquet | ✅ |
| Pintar los 16 tipos de gráfico, PNG/SVG y simuladores en modo mostra | ✅ (frontend) |
| Mapa de Cataluña (`MapaCatalunya`, 43 comarcas y 947 municipios) y `geo.py` | ✅ |
| Guarda SQL, guarda de la pregunta, ficheros temporales, `/seguretat/bloquejades` | ✅ |
| STT (whisper), `POST /consultes/veu` y grabación con un toque en el orbe (vad-web) | ✅ probados con Aina real (transcribe en 1,2–1,6 s) |
| TTS por frases (`/audio/{id}`) y `AudioQueue` con `nivellAudio` | 🟡 funcionan, faltan 2 ajustes y oírlos en el navegador (ver «Por qué en amarillo») |
| **Conexión con Aina** (URL BSC + `AINA_API_KEY`, D57) | 🟡 ya responde STT/TTS reales; falta que `AinaDecisio` use el `AsyncOpenAI` compartido |
| **Pipeline agéntico** (catdecide 2A/2B, agente SQL, síntesis y gráficos) | ⬜ sin código: hoy responde el fake |
| Orbe 3D con los 8 estados (E7–E9) | ⬜ |
| Informe PDF (requisito mínimo, D52) | ⬜ |

**Camino crítico:** A5b (conexión) → G1–G6 (pipeline de Gerard) → A12 (ensayo). Todo lo demás puede seguir con fakes y mocks.

### Por qué están en amarillo 🟡

| Tarea | Qué está hecho | Qué falta y por qué sigue a medias |
| --- | --- | --- |
| **A5b** (Aimé) | `AINA_BASE_URL` oficial del BSC y `AINA_API_KEY` con alias `HELMCODE_API_KEY` en `settings.py`, `bootstrap.py` y `.env.example` (PR #16). La clave ya funciona: Enric ha probado STT y TTS reales. | `bootstrap.py` aún construye `AinaDecisio(settings.aina_base_url, clau)` con URL y clave, no con el `AsyncOpenAI` compartido que pide D57. Hasta que Gerard escriba `decide.py` (G3) y `client.py` (G1), que hoy son esqueletos, no hay un cliente que compartir. |
| **A14** (Aimé, extra) | `dades.csv`, `powerbi.pbids` en `http/export.py`, `PowerBiMenu.tsx` y Parquet. | El Excel de la conversación sigue oculto en `DownloadMenu` hasta que esté A14, y falta probar que Power BI conecta por URL. Es un extra: queda detrás del camino crítico. |
| **J9** (Jose) | `VizSwitcher.tsx` cambia de gráfico y muestra `spec.motiu` en el tooltip. | Las alternativas y el `motiu` los debe devolver el agente (G5, `visualitzacio.py`, hoy esqueleto). Solo se ha comprobado con fixtures, no con propuestas reales. |
| **J12** (Jose, extra) | Los 9 `chartFactory/<tipus>.ts` restantes existen (`area`, `barres_agrupades`, `bombolla`, `caixa`, `dendrograma`, `dispersio`, `marimekko`, `pastis`, `treemap`). | «Hecho cuando» pide un fixture por tipo y en `packages/contracts/fixtures/` solo hay `resposta_barres` y `resposta_mapa_comparativa`. Se probaron con los simuladores de P7-4, no con fixtures ni con datos reales. |
| **E4** (Enric) | Matxa TTS por frases, normalizador y `parlar()` con eventos `audio`. Primera frase a 2,2 s con Aina real. | `PARALLEL_TTS` está en 3 y D57 exige `Semaphore(2)`. Al normalizador le faltan las fechas `dd/mm` y `dd/mm/aaaa`. |
| **E6** (Enric) | `AudioQueue` con orden, frase perdida, `clear` y `nivellAudio`, probada en Node. | Falta oírla en un navegador real, y el interruptor de voz on/off: `respostaVeu` existe en `preferencies.ts` (Jose) pero nada lo cambia en la interfaz. |

### Orden de trabajo hasta el MVP

**Aimé**
1. **A5b** 🟡 · conexión con Aina: URL BSC y `AINA_API_KEY` con alias hechos y la clave ya funciona. Falta que `AinaDecisio` (Gerard) reciba el `AsyncOpenAI` compartido.
2. **A5** ✅ · `cobertura()` (Fase 2A) y `esquema_complet()` (agente SQL, ~2k tokens) hechos, con bloque `cobertura` en los 8 YAML. Desbloquea G3 y G4.
3. **A10** ✅ · `construir_geo(resultat, camp_codi, camps_valor) -> Geo | None` y `spec_mapa(...)` (el `ChartSpec` de mapa entero, con `mode_mapa`) en `domain/geo.py`. Listo para G5.
4. **Petición de Enric** ✅ · estado `bloquejada` en el contrato y `revisar_pregunta()` antes de catdecide en `respondre_pregunta.py`. Falta que Jose le dé título propio en la web (hoy cae en el de `sense_dades`).
5. **Propuesta (a confirmar con Gerard):** Aimé asume el informe PDF (G7–G8). Si Gerard lo cede por escrito, se cambia el dueño en §1.
6. **A12** · ensayo general de la demo (h 18–22). Sin guion del pitch en la documentación.

**Gerard** (camino crítico)
1. **Sin avances todavía:** `client.py`, `decide.py`, `llm.py`, `agent.py`, `visualitzacio.py` y `generar_informe.py` siguen siendo esqueletos. A5 y A10 ya están, así que G3–G5 no esperan a nadie.
2. G1 → G2 → G3 → G4 → G5 → G6.
3. **Recomendación:** primero la versión mínima de punta a punta (SQL en un intento con `alia-40b`, síntesis con fallback a `taula`) y después el escalado `P(r)`/`A(r)` y el afinado (G9).

**Jose**
1. **J7** ⬜ · `estadistica.py` y `mostreig.py` siguen en esqueleto (29 y 15 líneas). Los necesita G5 para `piramide`, `histograma`, `caixa` y LTTB.
2. **J9** · `VizSwitcher` con el `motiu` del agente en el tooltip.
3. **J10** · transición del orbe a la izquierda.

**Enric** (al día en voz; el orbe 3D está entero por hacer)
1. **E3** ✅ y **E5** ✅ probadas con Aina real.
2. Cerrar **E4** 🟡 (`Semaphore(2)` y fechas `dd/mm`) y **E6** 🟡 (oírla en el navegador).
3. **E7–E9** orbe 3D, aún entero por hacer. Plan B: si no llega, la demo usa el orbe provisional de Jose.

## 1. Mapa de propiedad

### Backend (`apps/api/src/vida/`)

| Ruta | Dueño | Notas |
| --- | --- | --- |
| `main.py`, `settings.py`, `bootstrap.py` | Aimé | Rate limit (`slowapi`), URL oficial BSC (`AINA_BASE_URL`), `AINA_API_KEY` e inyección de `AsyncOpenAI` compartido en `AinaDecisio` (D57) |
| `domain/models.py` (contrato), `domain/errors.py`, `domain/fets.py` | Aimé | Modelos del contrato OpenAPI intactos. **Cesión D60:** Gerard actualiza la sección de tipos internos de IA (`TriatgeConsulta`, `NivellSQL`, `SintesiResposta`, `PropostaVisualitzacio`…) |
| `domain/visualitzacio.py` | **Gerard (D60)** | Validador estructural y ensamblador determinista de propuestas del agente → `ChartSpec` + alternativas (invoca `estadistica.py`, `mostreig.py` y `geo.py`; fallback a `taula`) |
| `domain/estadistica.py`, `domain/mostreig.py` | Jose | Cálculos numéricos puros (bins Freedman–Diaconis, cuartiles, pirámide, LTTB, `top_n`). `domain/perfil.py` queda deprecado (D58) |
| `domain/geo.py` | Aimé | Valida códigos Idescat y expone `construir_geo(resultat, camp_codi, camps_valor) -> Geo \| None` para el ensamblador de Gerard |
| `application/ports.py`, `canal_events.py`, `casos_us.py` | Aimé | **Cesión D60:** Gerard adapta las firmas internas de `AgentLLMPort` y `DecisioPort` (y sus fakes) para el pipeline 2A/2B + escalado + síntesis visual; Aimé añade `cobertura()` y `esquema_complet()` en `CatalegPort` |
| `application/respondre_pregunta.py` | Aimé / **Gerard (D60)** | Base implementada por Aimé; Gerard la adapta al pipeline definitivo (Fases 2A/2B, atajo follow-up vía `converses.resultat()`, paso de esquema + `fets` + muestra ≤ 20 filas a Fase 4, timeout 90 s, sin intención `informe`) |
| `application/passos/agent.py` | Gerard | Agente SQL escalonado (`A(nr)` 1-shot → `P(r)` → `A(r)`), máx. 4 intentos, `GuardaSQL`, barrera 2 `fora_cobertura`, gestión de 0 filas (D56) |
| `application/passos/veu.py` | Enric | `transcriure()` y `parlar()` (eventos `audio` con `asyncio.Semaphore(2)` para respetar 60 RPM / 20 concurrentes, D57) |
| `application/generar_informe.py` | Gerard | Activado manualmente desde el frontend (D59) |
| `application/exportar_dades.py`, `gestionar_converses.py`, `ingerir_dataset.py` | Aimé | |
| `adapters/inbound/http/__init__.py` | Aimé | Registra todos los routers desde P1 |
| `adapters/inbound/http/{salut,consultes,converses,export,fonts,errors,limit,dependencies}.py` | Aimé | `POST /consultes/{id}/comandes` vive en `consultes.py` |
| `adapters/inbound/http/veu.py` | Enric | `POST /consultes/veu` |
| `adapters/inbound/http/audio.py` | Enric | `/audio/*`, `/tts` |
| `adapters/inbound/http/seguretat.py` | Enric | |
| `adapters/inbound/http/informes.py` | Gerard | |
| `adapters/inbound/cli/` | Aimé | |
| `adapters/outbound/aina/client.py`, `llm.py`, `decide.py`, `prompts/` | Gerard | `client.py` es el `AsyncOpenAI` compartido (también por `decide.py`, D57); `prompts/`: `sql_trivial.md`, `agent_sql.md`, `sintesi_visualitzacio.md`, `aclariment.md`, `resum_informe.md` |
| `adapters/outbound/aina/stt.py`, `tts.py`, `normalitzador.py` | Enric | Importan `client.py`, no lo editan |
| `adapters/outbound/duckdb/`, `export/`, `converses/` | Aimé | `cataleg.py` expone `cobertura()` y `esquema_complet()` leyendo el bloque `cobertura` de `data/catalog/*.yaml` |
| `adapters/outbound/sqlguard/`, `fitxers/` | Enric | |
| `adapters/outbound/informe/` | Gerard | |
| `adapters/outbound/fakes/<puerto>.py` | El dueño del puerto | Gerard mantiene `fakes/llm.py` y `fakes/decide.py` alineados con las nuevas firmas |
| `pyproject.toml`, `uv.lock` | Aimé | Todas las dependencias se instalan en P1 |

### Frontend (`apps/web/`)

| Ruta | Dueño | Notas |
| --- | --- | --- |
| `package.json`, `pnpm-lock.yaml`, `vite.config.ts`, `components.json` | Jose | Todas las librerías se instalan en P2 |
| `src/main.tsx`, `src/app/`, `src/chat/`, `src/composer/`, `src/components/ui/` | Jose | |
| `src/answer/` (salvo `answer/map/`) | Jose | `chartFactory/index.ts` ya registra los 16 tipos desde P2 (los que faltan pintan `taula`) |
| `src/answer/map/`, `public/geo/` | Aimé | |
| `src/export/DownloadMenu.tsx`, `src/export/PowerBiMenu.tsx`, `src/history/` | Aimé | Esqueletos creados por Jose en P2 |
| `src/export/InformeDialog.tsx` | Gerard | Esqueleto creado por Jose en P2 |
| `src/orb/OrbScene.tsx`, `src/orb/shaders/orb.vert.glsl`, `orb.frag.glsl` | Enric | `orb.vert.glsl` incluye `deformacio.glsl` |
| `src/orb/useOrbTouch.ts`, `src/orb/shaders/deformacio.glsl` | Jose | Deformación táctil (D46). En P2 queda como función vacía |
| `src/voice/` | Enric | |
| `src/api/client.ts`, `src/api/sse.ts`, `src/api/mocks/` | Jose | `sse.ts` solo llama a acciones de los slices |
| `src/api/schema.d.ts` | Nadie | Generado con `make types` |
| `src/state/store.ts`, `src/state/orbMachine.ts` | Jose | 8 estados (D47) |
| `src/state/slices/{conversa,artefactes,orbe,preferencies}.ts` | Jose | |
| `src/state/slices/veu.ts` | Enric | `preguntarPerVeu`, `onAudio`, `nivellAudio`, voz on/off |
| `src/state/slices/informe.ts` | Gerard | |
| `src/state/queries/{converses,fonts,salut}.ts` | Aimé | TanStack Query |
| `src/state/queries/informes.ts` | Gerard | |
| `src/state/queries/pont.ts` | Enric | |
| `src/theme/tokens.css`, `format.ts`, `textos/comu.ts`, `textos/suggeriments.ts` | Jose | |
| `src/theme/textos/veu.ts` | Enric | |
| `src/theme/textos/{export,historial,mapa}.ts` | Aimé | |
| `src/theme/textos/informe.ts` | Gerard | |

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
| A5b 🟡 | 6 | **Soporte D57 para Gerard:** `settings.py` (`AINA_BASE_URL` oficial BSC + `AINA_API_KEY` con alias `HELMCODE_API_KEY`) y `bootstrap.py` (inyectar `AsyncOpenAI` compartido a `AinaDecisio`) | `p01-api/bsc-config` | `settings.py`, `bootstrap.py`, `apps/api/.env.example` | — | `AinaDecisio` recibe el cliente OpenAI y apunta a `hackathon-api.applied-intelligence.bsc.es/v1` |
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

## 5. Jose · web base, respuesta, gráficos y orbe (estados y deformación)

| # | Horas | Tarea | Rama | Ficheros | Necesita (mientras tanto) | Hecho cuando |
| --- | --- | --- | --- | --- | --- | --- |
| J1 ✅ | 0–1 | P2-1 Vite + React 19 + Tailwind + shadcn + todas las librerías + `make types` | `p02-web/esqueleto` | `package.json`, `vite.config.ts`, `components.json`, `main.tsx` | — | `make dev-web` |
| J2 ✅ | 1–2 | P2-2 `client.ts`, `sse.ts` (cada evento llama a una acción de slice), mocks | `p02-web/cliente-sse-mocks` | `api/` | — | `make mocks` recibe `resultat` |
| J3 ✅ | 2–3 | P2-3/4 `store.ts`, `orbMachine.ts` con los 8 estados, layouts con orbe provisional, `theme/` y **esqueletos de todos los ficheros del frontend** (§2) | `p02-web/store-layouts` | `state/`, `app/`, `theme/`, esqueletos | — | Cambia de layout con el mock |
| J4 ✅ | 3–5 | P6-1/2 `RespostaCard`, Markdown, `DataTable`, `QueryExplainer`, `FontBadge` | `p06-resposta/card` | `chat/`, `answer/` | — | Pinta `resposta_barres.json` |
| J5 ✅ | 5–7 | P6-3 `VizRenderer` + `chartFactory` de `barres`, `linia`, `kpi`, `taula` | `p06-resposta/grafics-base` | `answer/chartFactory/` | — | 4 tipos pintados |
| J6 ✅ | 7–8 | P6-4 `TextComposer` + estados especiales con 4 preguntas genéricas (D49) | `p06-resposta/composer` | `composer/`, `chat/`, `textos/suggeriments.ts` | — | Pregunta por texto contra el mock |
| J7 ⬜ | 8–10 | P7-1 `estadistica.py` (bins Freedman–Diaconis, cuartiles boxplot, pirámide con `homes` en negativo) + `mostreig.py` (LTTB y `top_n` + «Altres») *(liberado de `perfil.py` y reglas de puntuación por D58/D60)* | `p07-viz/estadistica-mostreig` | `domain/{estadistica,mostreig}.py` | — | Funciones puras listas para ser invocadas por `visualitzacio.py` (Gerard) |
| J8 ✅ | 10–12 | P7-2 `chartFactory` de `piramide` e `histograma` + ajuste de `barres`/`linia`/`kpi`/`taula` con fixtures reales | `p07-viz/chartfactory-mvp` | `answer/chartFactory/` | — | Todos los tipos MVP pintados sin errores |
| J9 🟡 | 12–13 | P7-3 `VizSwitcher` (principal ↔ alternativas devueltas por el agente, mostrando `motiu` en tooltip) | `p07-viz/switcher` | `answer/VizSwitcher.tsx` | — | Cambia de gráfico coherente |
| J10 ⬜ | 13–15 | Transición del orbe a la izquierda con Motion (estado `transicio_al_xat`) | `p02-web/transicio` | `app/Layout*.tsx`, `state/orbMachine.ts` | `OrbScene` (Enric) o el orbe provisional | < 600 ms sin saltos |
| J11 ⬜ | Extra (desde h 15) | P16 Deformación táctil gaussiana (D46) | `p16-orbe-tactil/deformacio` | `orb/useOrbTouch.ts`, `orb/shaders/deformacio.glsl` | `OrbScene` (Enric) | Se hunde donde tocas y rebota |
| — | 19–21 | Descanso | — | — | — | — |
| J12 🟡 | Extra | Los 9 tipos de gráfico restantes en frontend (`chartFactory/<tipus>.ts`, uno por rama) | `p07-viz/<tipus>` | `answer/chartFactory/<tipus>.ts` | — | Un fixture por tipo |
| J13 ✅ | Extra | PNG/SVG del gráfico | `p07-viz/export-imatge` | `answer/VizSwitcher.tsx` | — | Descarga la imagen |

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
| G7 ⬜ | 9.5–12.5 | P14-1 `GenerarInforme` + PDF manual (Jinja2, WeasyPrint, matplotlib) + `resum_informe.md` (`alia-40b` rápido) | `p14-informe/pdf` | `generar_informe.py`, `outbound/informe/`, `aina/prompts/resum_informe.md` | Parquet de resultados (Aimé) o fixture | PDF con gráfico, hechos y resumen |
| G8 ⬜ | 12.5–14 | P14-2/3 `/informes` + `InformeDialog` con sondeo (disparo manual desde la card, D59) | `p14-informe/endpoints-dialog` | `http/informes.py`, `export/InformeDialog.tsx`, `slices/informe.ts`, `queries/informes.ts`, `textos/informe.ts` | — | Descarga el PDF desde la card |
| — | 14 | **Integración `i3`** | — | — | — | — |
| G9 ⬜ | 14–19 | P4-7 Afinado integral y batería general: probar preguntas libres variadas, follow-ups con/sin nueva SQL, casos `fora_abast` (Barrera 1) y `fora_cobertura`/0 filas (Barrera 2), umbrales de `catdecide-1`, tiempos reales y calidad de selección visual | `p04-ia/afinar` | `aina/prompts/`, `aina/{decide,llm}.py`, `passos/agent.py`, `domain/visualitzacio.py` | `estadistica.py`/`mostreig.py` (Jose) y `geo.py` (Aimé) integrados | Batería general + controles de cobertura + follow-ups consistentes 3 veces seguidas sin hardcodeos |
| — | 19–21 | Descanso | — | — | — | — |

## 7. Enric · seguridad, voz completa y escena del orbe

| # | Horas | Tarea | Rama | Ficheros | Necesita (mientras tanto) | Hecho cuando |
| --- | --- | --- | --- | --- | --- | --- |
| E1 ✅ | 0–2 | P8-1 Guarda SQL con sqlglot (módulo puro) | `p08-seguretat/guarda-sql` | `outbound/sqlguard/` | — | Bloquea las 10 SQL de `docs/09` |
| E2 ✅ | 2–3 | P8-3 `FitxersPort` + registro de bloqueadas (en memoria) | `p08-seguretat/fitxers` | `outbound/fitxers/`, `sqlguard/bloquejades.py` | — | Guarda y sirve un fichero |
| — | 3 | **Integración `i1`** | — | — | — | — |
| E3 ✅ | 3–5 | P9-1 `stt.py` + `POST /consultes/veu` + `transcriure()` | `p09-veu/stt` | `aina/stt.py`, `http/veu.py`, `passos/veu.py` | `aina/client.py` (Gerard, h 2) | Transcribe un WAV |
| E4 🟡 | 5–7 | P9-2 Normalizador (sin Markdown, fechas `dd/mm` y `dd/mm/aaaa`, números, `%`) + `tts.py` (`voice=str(...)`, `mp3`) + `parlar()` frase a frase con **`asyncio.Semaphore(2)`** (protege 60 RPM / 20 concurrentes, D57) + `GET /audio/{id}` | `p09-veu/tts-frases` | `aina/{tts,normalitzador}.py`, `passos/veu.py`, `http/audio.py` | — | Primera frase en < 4 s sin provocar `429` |
| E5 ✅ | 7–8 | P9-3 `useRecorder` con vad-web → WAV + `preguntarPerVeu()` | `p09-veu/gravacio` | `voice/useRecorder.ts`, `slices/veu.ts` | — | Corta a 1,2 s de silencio |
| E6 🟡 | 8–10 | P9-4 `AudioQueue` + `AnalyserNode` → `nivellAudio` + voz on/off | `p09-veu/cua-audio` | `voice/AudioQueue.ts`, `slices/veu.ts`, `textos/veu.ts` | — | Suena en orden |
| — | 9 | **Integración `i2`** | — | — | — | — |
| E7 ⬜ | 10–13 | P10-1 `OrbScene` + shaders con los 8 estados de `orbMachine` | `p10-orbe/shader` | `orb/OrbScene.tsx`, `orb/shaders/orb.{vert,frag}.glsl` | — | Sustituye al orbe provisional |
| E8 ⬜ | 13–14 | P10-2 Reacción a `nivellAudio` en `escoltant` y `parlant` | `p10-orbe/audio` | `orb/` | — | Late con la voz |
| — | 14 | **Integración `i3`** (la voz entra en `main`) | — | — | — | 3 preguntas por voz seguidas |
| E9 ⬜ | 14–16 | P10-4 Rendimiento en el portátil de la demo | `p10-orbe/rendiment` | `orb/` | — | Sin frames de más de 33 ms |
| — | 16–18 | Vigila `main` mientras Aimé descansa | — | — | — | — |
| E10 ⬜ | Extra | Frases puente + «Torna-ho a dir» | `p09-veu/pont` | `http/audio.py`, `aina/tts.py`, `voice/AudioQueue.ts`, `queries/pont.ts` | — | Suena una frase al empezar a procesar |
| E11 ✅ | Extra | `GET /seguretat/bloquejades` + demo de seguridad | `p08-seguretat/bloquejades` | `http/seguretat.py` | — | 2 ataques bloqueados en vivo |
| — | 20–22 | Descanso | — | — | — | — |

## 8. Reglas de convivencia

1. **Antes de editar un fichero, comprueba en §1 que es tuyo.** Si no lo es, pide el cambio (§3).
2. **Una tarea = una rama de paso** desde la fase abierta (`docs/10`). Nunca trabajes en la rama de otro.
3. **Si te bloquea otra parte,** usa su fake o su mock y sigue. No escribas tú su parte.
4. **Si acabas antes,** sigue con tus extras por orden. Si no te quedan, pregunta a Aimé a quién ayudar: ayudar es revisar, probar o hacer una tarea que el dueño te cede por escrito (cambia el dueño de esos ficheros en §1).
5. **Contrato:** solo Aimé, en `contract/…`. Si necesitas un campo, pídelo.
