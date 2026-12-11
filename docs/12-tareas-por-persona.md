# 12 · Tareas por persona y propiedad de ficheros

Cada fichero del repo tiene **un único dueño**. Solo su dueño (o la IA que use su dueño) lo edita. Si necesitas un cambio en un fichero que no es tuyo, se lo pides al dueño en el chat del equipo con el formato de la §3. Así 4 personas y 4 IA trabajan a la vez sin conflictos (D55).

**Corte del MVP: 8:00 del 12 de diciembre (D51).** Las horas son relativas al inicio (h 0). Si el hackathon empieza a las 10:00, **las 8:00 son la h 22**. Si empieza a otra hora, se desplaza todo igual.

## 1. Mapa de propiedad

### Backend (`apps/api/src/vida/`)

| Ruta | Dueño | Notas |
| --- | --- | --- |
| `main.py`, `settings.py`, `bootstrap.py` | Aimé | Rate limit (slowapi) incluido. `bootstrap.py` ya cablea todos los adaptadores desde P1 |
| `domain/models.py`, `domain/errors.py`, `domain/fets.py` | Aimé | Modelos completos desde P1 |
| `domain/visualitzacio.py`, `perfil.py`, `estadistica.py`, `mostreig.py` | Jose | Esqueletos creados por Aimé en P1 |
| `domain/geo.py` | Aimé | Firma fijada en P1: `puntuar_mapa(perfil, resultat) -> ChartSpec \| None` |
| `application/ports.py`, `canal_events.py`, `casos_us.py` | Aimé | Los 11 puertos completos desde P1. `casos_us.py`: lo que reciben los routers (casos de uso + puertos) |
| `application/respondre_pregunta.py` | Aimé | Orquesta; llama a los pasos de abajo |
| `application/passos/agent.py` | Gerard | Bucle del agente (tools, respaldo alia-40b) |
| `application/passos/veu.py` | Enric | `transcriure()` y `parlar()` (eventos `audio`) |
| `application/generar_informe.py` | Gerard | |
| `application/exportar_dades.py`, `gestionar_converses.py`, `ingerir_dataset.py` | Aimé | |
| `adapters/inbound/http/__init__.py` | Aimé | Registra todos los routers desde P1 |
| `adapters/inbound/http/{salut,consultes,converses,export,fonts,errors,limit,dependencies}.py` | Aimé | `POST /consultes/{id}/comandes` vive en `consultes.py` (pásale el cambio a Aimé) |
| `adapters/inbound/http/veu.py` | Enric | `POST /consultes/veu` |
| `adapters/inbound/http/audio.py` | Enric | `/audio/*`, `/tts` |
| `adapters/inbound/http/seguretat.py` | Enric | |
| `adapters/inbound/http/informes.py` | Gerard | |
| `adapters/inbound/cli/` | Aimé | |
| `adapters/outbound/aina/client.py`, `llm.py`, `decide.py`, `prompts/` | Gerard | `client.py` es el cliente OpenAI compartido |
| `adapters/outbound/aina/stt.py`, `tts.py`, `normalitzador.py` | Enric | Importan `client.py`, no lo editan |
| `adapters/outbound/duckdb/`, `export/`, `converses/` | Aimé | |
| `adapters/outbound/sqlguard/`, `fitxers/` | Enric | |
| `adapters/outbound/informe/` | Gerard | |
| `adapters/outbound/fakes/<puerto>.py` | El dueño del puerto | Los crea Aimé en P1; después cada uno mantiene el suyo |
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
| A1 | 0–1 | P1-1 Esqueleto API: dependencias, settings, `/salut`, rate limit | `p01-api/esqueleto` | `pyproject.toml`, `main.py`, `settings.py`, `http/salut.py` | — | `make dev-api` responde |
| A2 | 1–2 | P1-2/3 Modelos, errores, 11 puertos, fakes, `bootstrap.py` y **esqueletos de todos los ficheros del backend** (§2) | `p01-api/models-ports-fakes` | `domain/`, `application/`, `adapters/`, `bootstrap.py` | — | `USE_FAKES=true` arranca y mypy pasa |
| A3 | 2–3 | P1-4 `canal_events`, `POST /consultes`, SSE, `GET /consultes/{id}`, errores | `p01-api/sse` | `canal_events.py`, `http/{consultes,errors}.py` | — | `curl` muestra `events_veu.sse` en orden |
| — | 3 | **Integración `i1`** (`fase/i1-esqueleto` → `main`; abre `fase/i2-text`) | — | — | — | Demo de 1 min |
| A4 | 3–5 | P3-1 Ingesta con Polars + `dim_territori` + vistas `v_*` + catálogo YAML | `p03-datos/ingesta` | `data/`, `cli/`, `ingerir_dataset.py` | — | `make ingest` crea `vida.duckdb` |
| A5 | 5–6 | P3-3 `ConsultaDadesPort` + `CatalegPort` + `/fonts` | `p03-datos/cataleg-consulta` | `outbound/duckdb/`, `http/fonts.py` | — | Un SELECT devuelve un `Resultat` |
| A6 | 6–8 | P5-1 `RespondrePregunta` por texto | `p05-orquestacio/respondre-text` | `respondre_pregunta.py` | Agente (Gerard): fake de `passos/agent.py` | Evento `resultat` real |
| A7 | 8–9 | P5-2/3 `fets`, Parquet del resultado, guardado SQLite | `p05-orquestacio/fets-converses` | `domain/fets.py`, `outbound/converses/` | `FitxersPort` (Enric) o su fake | Respuesta guardada |
| — | 9 | **Integración `i2`** (abre `fase/i3-veu-informe`) | — | — | — | Texto de punta a punta, 4/6 preguntas |
| A8 | 9–11 | P12-1 Excel de una respuesta (tabla con nombre + gráfico nativo) | `p12-sortides/xlsx` | `outbound/export/xlsx.py`, `exportar_dades.py`, `http/export.py` | — | Se abre en Excel |
| A9 | 11–12 | P12-3 `DownloadMenu` (solo xlsx) | `p12-sortides/menu` | `export/DownloadMenu.tsx`, `textos/export.ts` | — | Descarga desde la card |
| A10 | 12–13 | P11-1 `geo.py`: códigos, `geo.capes`, puntuación del mapa | `p11-mapes/geo` | `domain/geo.py` | — | Spec de mapa válido con datos reales |
| A11 | 13–16 | P11-2 `MapaCatalunya`: coropleta y extrusión | `p11-mapes/coropleta` | `answer/map/`, `public/geo/`, `textos/mapa.ts` | — | Pinta comarcas y municipios |
| — | 14 | **Integración `i3`** (abre `fase/i4-visual`) | — | — | — | Voz e informe PDF |
| — | 16–18 | Descanso | — | — | — | Enric vigila `main` |
| — | 18 | **Integración `i4`** (abre `fase/i5-mvp`) | — | — | — | Orbe, gráficos y mapa |
| A12 | 18–22 | Ensayo de la demo con las 6 preguntas, caché de las preguntas estrella, plan B con fakes, prueba sin wifi, guion del pitch | `p15-demo/pitch` | `respondre_pregunta.py`, `README.md` | — | 6/6 tres veces seguidas |
| — | 22 (8:00) | **Integración `i5` · `v1.0-mvp`** (abre `fase/i6-extres`) | — | — | — | MVP en `main` |
| A13 | Extra | P13 Historial: `/converses` + `HistoryDrawer` | `p13-historial/…` | `http/converses.py`, `gestionar_converses.py`, `history/`, `queries/converses.ts` | — | Buscar y reabrir una conversación |
| A14 | Extra | Power BI: `dades.csv`, `.pbids`, `PowerBiMenu`; Excel de la conversación; Parquet | `p12-sortides/powerbi` | `outbound/export/`, `http/export.py`, `export/PowerBiMenu.tsx` | — | Power BI conecta por URL |
| A15 | Extra | Mapas: calor y comparativa | `p11-mapes/comparativa` | `answer/map/` | — | Dos capas sincronizadas |

## 5. Jose · web base, respuesta, gráficos y orbe (estados y deformación)

| # | Horas | Tarea | Rama | Ficheros | Necesita (mientras tanto) | Hecho cuando |
| --- | --- | --- | --- | --- | --- | --- |
| J1 | 0–1 | P2-1 Vite + React 19 + Tailwind + shadcn + todas las librerías + `make types` | `p02-web/esqueleto` | `package.json`, `vite.config.ts`, `components.json`, `main.tsx` | — | `make dev-web` |
| J2 | 1–2 | P2-2 `client.ts`, `sse.ts` (cada evento llama a una acción de slice), mocks | `p02-web/cliente-sse-mocks` | `api/` | — | `make mocks` recibe `resultat` |
| J3 | 2–3 | P2-3/4 `store.ts`, `orbMachine.ts` con los 8 estados, layouts con orbe provisional, `theme/` y **esqueletos de todos los ficheros del frontend** (§2) | `p02-web/store-layouts` | `state/`, `app/`, `theme/`, esqueletos | — | Cambia de layout con el mock |
| J4 | 3–5 | P6-1/2 `RespostaCard`, Markdown, `DataTable`, `QueryExplainer`, `FontBadge` | `p06-resposta/card` | `chat/`, `answer/` | — | Pinta `resposta_barres.json` |
| J5 | 5–7 | P6-3 `VizRenderer` + `chartFactory` de `barres`, `linia`, `kpi`, `taula` | `p06-resposta/grafics-base` | `answer/chartFactory/` | — | 4 tipos pintados |
| J6 | 7–8 | P6-4 `TextComposer` + estados especiales con 4 preguntas genéricas (D49) | `p06-resposta/composer` | `composer/`, `chat/`, `textos/suggeriments.ts` | — | Pregunta por texto contra el mock |
| J7 | 8–9 | P7-1 `perfil.py` | `p07-viz/perfil` | `domain/perfil.py` | — | Perfil de las 6 preguntas |
| J8 | 9–12 | P7-2/3 Reglas de `barres`, `linia`, `kpi`, `taula`, `piramide`, `histograma` + alternativas + `estadistica.py` + `mostreig.py` | `p07-viz/regles` | `domain/{visualitzacio,estadistica,mostreig}.py` | — | Fixtures válidos de esos tipos |
| J9 | 12–13 | P7-4 `chartFactory` de `piramide` e `histograma` | `p07-viz/chartfactory-mvp` | `answer/chartFactory/` | — | Pintados con datos reales |
| J10 | 13–14 | P7-5 `VizSwitcher` (principal ↔ alternativas, `motiu`) | `p07-viz/switcher` | `answer/VizSwitcher.tsx` | — | Cambia de gráfico |
| J11 | 14–15 | Transición del orbe a la izquierda con Motion (estado `transicio_al_xat`) | `p02-web/transicio` | `app/Layout*.tsx`, `state/orbMachine.ts` | `OrbScene` (Enric) o el orbe provisional | < 600 ms sin saltos |
| J12 | Extra (desde h 15) | P16 Deformación táctil gaussiana (D46) | `p16-orbe-tactil/deformacio` | `orb/useOrbTouch.ts`, `orb/shaders/deformacio.glsl` | `OrbScene` (Enric) | Se hunde donde tocas y rebota |
| — | 19–21 | Descanso | — | — | — | — |
| J13 | Extra | Los 9 tipos de gráfico restantes (regla + plantilla, uno por rama) | `p07-viz/<tipus>` | `domain/visualitzacio.py`, `answer/chartFactory/<tipus>.ts` | — | Un fixture por tipo |
| J14 | Extra | PNG/SVG del gráfico | `p07-viz/export-imatge` | `answer/VizSwitcher.tsx` | — | Descarga la imagen |

## 6. Gerard · IA e informe PDF

| # | Horas | Tarea | Rama | Ficheros | Necesita (mientras tanto) | Hecho cuando |
| --- | --- | --- | --- | --- | --- | --- |
| G1 | 0–2 | P4-1 Probar los 6 modelos (`apps/api/scratch/`, ignorado por git) + `aina/client.py` | `p04-ia/client` | `aina/client.py` | Clave de Aina (si no hay: prompts) | Latencias medidas (ver `docs/13`) |
| G2 | 2–3 | P4-2 `decide.py`: triaje con una pregunta `choice` | `p04-ia/catdecide` | `aina/decide.py` | — | Clasifica las 4 intenciones |
| — | 3 | **Integración `i1`** | — | — | — | — |
| G3 | 3–7 | P4-3 Agente: `llm.py` + `passos/agent.py` (tools, streaming, respaldo alia-40b) + `agent_sql.md` | `p04-ia/agente-sql` | `aina/llm.py`, `application/passos/agent.py`, `aina/prompts/` | DuckDB (Aimé) o su fake hasta h 6 | 4 de 6 preguntas |
| G4 | 7–9 | P4-4 Redacción, explicación (LLM + plantilla) y aclaración | `p04-ia/redaccio` | `aina/llm.py`, `aina/prompts/` | — | Texto en catalán solo a partir de `fets` |
| — | 9 | **Integración `i2`** | — | — | — | — |
| G5 | 9–12 | P14-1 `GenerarInforme` + PDF (Jinja2, WeasyPrint, matplotlib) + `resum_informe.md` | `p14-informe/pdf` | `generar_informe.py`, `outbound/informe/`, `aina/prompts/` | Parquet de resultados (Aimé) o fixture | PDF con gráfico, hechos y resumen |
| G6 | 12–14 | P14-2/3 `/informes` + `InformeDialog` con sondeo | `p14-informe/endpoints-dialog` | `http/informes.py`, `export/InformeDialog.tsx`, `slices/informe.ts`, `queries/informes.ts`, `textos/informe.ts` | — | Descarga el PDF desde la card |
| — | 14 | **Integración `i3`** | — | — | — | — |
| G7 | 14–19 | P4-5 Afinar prompts y vistas `v_*` hasta 6 de 6 (vistas: pídeselas a Aimé) | `p04-ia/afinar` | `aina/prompts/`, `passos/agent.py` | — | 6/6 tres veces seguidas |
| — | 19–21 | Descanso | — | — | — | — |
| G8 | Extra | Pedir el informe por voz («Fes-me un informe») | `p14-informe/veu` | `aina/decide.py`, `generar_informe.py` | Paso en `respondre_pregunta.py` (petición a Aimé) | Genera el PDF por voz |

## 7. Enric · seguridad, voz completa y escena del orbe

| # | Horas | Tarea | Rama | Ficheros | Necesita (mientras tanto) | Hecho cuando |
| --- | --- | --- | --- | --- | --- | --- |
| E1 | 0–2 | P8-1 Guarda SQL con sqlglot (módulo puro) | `p08-seguretat/guarda-sql` | `outbound/sqlguard/` | — | Bloquea las 10 SQL de `docs/09` |
| E2 | 2–3 | P8-3 `FitxersPort` + registro de bloqueadas (en memoria) | `p08-seguretat/fitxers` | `outbound/fitxers/`, `sqlguard/bloquejades.py` | — | Guarda y sirve un fichero |
| — | 3 | **Integración `i1`** | — | — | — | — |
| E3 | 3–5 | P9-1 `stt.py` + `POST /consultes/veu` + `transcriure()` | `p09-veu/stt` | `aina/stt.py`, `http/veu.py`, `passos/veu.py` | `aina/client.py` (Gerard, h 2) | Transcribe un WAV |
| E4 | 5–7 | P9-2 Normalizador + `tts.py` por frases + `parlar()` (eventos `audio`) + `GET /audio/{id}` | `p09-veu/tts-frases` | `aina/{tts,normalitzador}.py`, `passos/veu.py`, `http/audio.py` | — | Primera frase en < 4 s |
| E5 | 7–8 | P9-3 `useRecorder` con vad-web → WAV + `preguntarPerVeu()` | `p09-veu/gravacio` | `voice/useRecorder.ts`, `slices/veu.ts` | — | Corta a 1,2 s de silencio |
| E6 | 8–10 | P9-4 `AudioQueue` + `AnalyserNode` → `nivellAudio` + voz on/off | `p09-veu/cua-audio` | `voice/AudioQueue.ts`, `slices/veu.ts`, `textos/veu.ts` | — | Suena en orden |
| — | 9 | **Integración `i2`** | — | — | — | — |
| E7 | 10–13 | P10-1 `OrbScene` + shaders con los 8 estados de `orbMachine` | `p10-orbe/shader` | `orb/OrbScene.tsx`, `orb/shaders/orb.{vert,frag}.glsl` | — | Sustituye al orbe provisional |
| E8 | 13–14 | P10-2 Reacción a `nivellAudio` en `escoltant` y `parlant` | `p10-orbe/audio` | `orb/` | — | Late con la voz |
| — | 14 | **Integración `i3`** (la voz entra en `main`) | — | — | — | 3 preguntas por voz seguidas |
| E9 | 14–16 | P10-4 Rendimiento en el portátil de la demo | `p10-orbe/rendiment` | `orb/` | — | Sin frames de más de 33 ms |
| — | 16–18 | Vigila `main` mientras Aimé descansa | — | — | — | — |
| E10 | Extra | Frases puente + «Torna-ho a dir» | `p09-veu/pont` | `http/audio.py`, `aina/tts.py`, `voice/AudioQueue.ts`, `queries/pont.ts` | — | Suena una frase al empezar a procesar |
| E11 | Extra | `GET /seguretat/bloquejades` + demo de seguridad | `p08-seguretat/bloquejades` | `http/seguretat.py` | — | 2 ataques bloqueados en vivo |
| — | 20–22 | Descanso | — | — | — | — |

## 8. Reglas de convivencia

1. **Antes de editar un fichero, comprueba en §1 que es tuyo.** Si no lo es, pide el cambio (§3).
2. **Una tarea = una rama de paso** desde la fase abierta (`docs/10`). Nunca trabajes en la rama de otro.
3. **Si te bloquea otra parte,** usa su fake o su mock y sigue. No escribas tú su parte.
4. **Si acabas antes,** sigue con tus extras por orden. Si no te quedan, pregunta a Aimé a quién ayudar: ayudar es revisar, probar o hacer una tarea que el dueño te cede por escrito (cambia el dueño de esos ficheros en §1).
5. **Contrato:** solo Aimé, en `contract/…`. Si necesitas un campo, pídelo.
