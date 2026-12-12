# 12 · Tareas por persona y propiedad de ficheros

Cada fichero del repo tiene **un único dueño**. Solo su dueño (o la IA que use su dueño) lo edita. Si necesitas un cambio en un fichero que no es tuyo, se lo pides al dueño en el chat del equipo con el formato de la §3. Así 4 personas y 4 IA trabajan a la vez sin conflictos (D55).

**Corte del MVP: 8:00 del 12 de diciembre (D51).** Las horas son relativas al inicio (h 0). Si el hackathon empieza a las 10:00, **las 8:00 son la h 22**. Si empieza a otra hora, se desplaza todo igual.

## 0. Estado en la integración `i3` (12 dic, 02:30 · h 16,5)

> Foto de `fase/i3-veu-informe` al abrir el PR a `main`. Leyenda de las tablas §4–§7: ✅ hecha e integrada · 🟡 a medias · ⬜ pendiente. Quedan unas **5,5 h** hasta el corte (h 22). El detalle de la prueba real de las h 12,5–14 está en el historial de git (commit `dc3ecd4`).

**Todas las tareas MVP de Aimé, Gerard y Enric están hechas, y las de Jose hasta J14.** Quedan el ensayo (A12) y los extras.

### Qué entra en `main` con `i3`

| Parte | Estado |
| --- | --- |
| Web: texto, card compacta (tabla integrada, pie en 2 filas), consulta, fuentes, `bloquejada`, «només text» para una cifra | ✅ |
| Orbe 3D con los 8 estados, latido con la voz y transición al chat (E7–E9, J10) | ✅ |
| Voz: STT, TTS por frases, `AudioQueue`, frases puente y «Torna-ho a dir» | ✅ |
| Pipeline agéntico (2A/2B, agente SQL escalonado, síntesis visual, 90 s) con G10 y la coherencia territorial de G11 | ✅ |
| Datos reales (DuckDB), conversaciones guardadas, Excel/CSV/Parquet, informe PDF | ✅ |
| 16 tipos de gráfico, PNG/SVG, `estadistica.py`, `mostreig.py` | ✅ |
| Mapas de Catalunya (coropleta, extrusión, calor, comparativa), solo con los niveles que tienen datos | ✅ |
| Guarda SQL (con E12 y E13), guarda de la pregunta, `/seguretat/bloquejades` | ✅ |
| **Niveles y granularidad (D62):** contrato, catálogo, dominio y mapa (A20), card y pestañas (J14), Fase 3b (G12), guarda y frase de voz (E13) | ✅ probado con DuckDB real y LLM falso; falta probarlo con Aina real |
| Validación no determinista del pipeline (`docs/17`) | ✅ especificación |

La integración `i3` trae también lo previsto para `i4` (orbe, gráficos ensamblados y mapa, `docs/11`): `i4` queda para lo que salga de la batería real.

### Pendiente

| Qué | Quién | Nota |
| --- | --- | --- |
| **Batería real** con Aina (municipio, comarca con mapa y niveles, evolución, pirámide, follow-up, `fora_abast`, voz) | Aimé | Seguir `docs/17`. Incluye «Població per comarques el 2024» → pregunta de niveles → Comarques + Províncies en dos pestañas |
| **`make fakes` no da datos** | Gerard | Con todos los puertos en fake, el agente SQL acaba en `sense_dades`. Ya pasaba antes de G12. Importa para el plan B de A12 |
| **Botón Power BI** en la card | Jose | Lo quitó el PR #49; aún no ha vuelto |
| **A12** · ensayo, plan B, prueba sin wifi, guion del pitch | Aimé | h 18–22 |
| Extras | — | A13, A14 🟡, A19 · J11, J12 🟡 |

### Siguientes pasos (h 16,5 → h 22)

**Aimé:** PR `i3` → `main` (necesita permiso) y abrir `fase/i4-visual` · batería real · A12 · extras A19, A14, A13.

**Gerard:** arreglar `make fakes` (`passos/agent.py`, `fakes/llm.py`) · apoyar la batería con `docs/17`.

**Jose:** volver a poner el botón Power BI · extras J12 y J11.

**Enric:** tres preguntas por voz seguidas con respuestas reales · h 16–18: vigilar `main` mientras Aimé descansa.

## 0b. Fase `i4` · qué hace (definida el 12 dic)

`i3` ya trajo el orbe, los gráficos ensamblados y el mapa. `i4` tiene cuatro líneas de trabajo, y todas salen de `fase/i4-visual`:

| Línea | Qué | Quién | Rama | Prioridad |
| --- | --- | --- | --- | --- |
| **1 · Pruebas de punta a punta** | Batería real con Aina por texto y voz: puntos fuertes y flojos, velocidad y calidad. Sale un informe con las preguntas que funcionan para la demo (G13). Si Gerard acepta, también diseña el ensayo (A12 → G14) | Gerard | `p15-demo/proves-e2e` | **MVP**: va antes que todo lo demás |
| **2 · Rediseño** | Cliente objetivo definido (A21 ✅, `docs/18` §6, D63). Jose rediseña la UI: tokens, tema oscuro, layout, orbe, composer y card (J15). Enric rediseña los gráficos y los mapas (E14), con los tokens de J15 | Jose · Enric | `p02-web/redisseny` (J15) · la de E14, cuando empiece | Extra: no empieza hasta cerrar o descartar lo MVP de cada persona |
| **3 · Datos del INE** | Investigar qué datos del INE (y del SEPE) sirven para el ámbito Espanya y después ingerirlos (A19) | Aimé | `p03-datos/espanya` | Extra |
| **4 · Modo comprobador** | Comprobar con datos una afirmación del usuario (`docs/23`, D65): veredicto en Python, contrato opcional, etiqueta en la card y línea de referencia (A25–A31). **✅ Hecho**: 9/9 con Aina real, texto y voz (`docs/23` §11) | Aimé | `p17-comprovador/implementacio` | Extra |

Los fallos que salgan de G13 los arregla el dueño de cada fichero, en su propia rama desde `fase/i4-visual`. G13 solo mide y documenta.

**Se comprueba al mergear `i4` a `main`:** informe G13 con dos pasadas, preguntas de la demo elegidas, brief del rediseño cerrado y los fallos graves de G13 arreglados o con plan B.

**Estado al mergear a `main` (12 dic, PR #78):** informe G13 ✅ · preguntas de la demo ✅ (`docs/24`, verificadas con Aina real; faltan los ensayos) · brief del rediseño 🟡 (J15: puntos (3)–(5); E14: leyenda del mapa 3D) · fallos graves de G13 🟡 (F8 y F13 a medias; los casos inestables están en «no preguntar» de `docs/24`).

## 0c. Fase `i5` · qué hace (abierta el 12 dic)

`i4` ya está en `main` (PR #78). Todo lo que queda se implementa en **`fase/i5-mvp`**, que sale de `main`. Cada tarea va en su rama de paso (`pNN-…/…`) desde `fase/i5-mvp` y vuelve por PR. Al acabar, `fase/i5-mvp` → `main` con la etiqueta `v1.0-mvp`.

| # | Qué | Quién | Tarea | Prioridad |
| --- | --- | --- | --- | --- |
| 1 | Conversación de respaldo con los pasos 1–6 del guion y dos ensayos con cronómetro (`docs/24` §6–§7) | Aimé (con el equipo) | A12 | **MVP** |
| 2 | F8 (`edat >= 65` sin sumar) y F13 (`GROUP BY` con `index_rfdb`) de G13 | Gerard | G13 | **MVP** |
| 3 | Segunda medición tras las correcciones R1–R6 de `docs/20` | Gerard | G13 | **MVP** |
| 4 | El texto de respaldo que aún sale en «Gràfic de barres de la població per comarques el 2024» y el texto que confunde renta con habitantes en el rànquing de renta (`docs/24` §5) | Gerard | G13 | MVP |
| 5 | Puntos (3)–(5) del brief del rediseño (card, salidas en primer plano, confianza) | Jose | J15 | MVP |
| 6 | Leyenda de altura y color y etiquetas del mapa 3D | Enric | E14 | MVP |
| 7 | `apps/web/.vite/` en los `ignores` de eslint (la caché de Vite rompe `eslint .`) | Jose | J15 | MVP |
| 8 | ✅ Fichero `LICENSE` (Apache-2.0, como dice el README) y `NOTICE` con el copyright del equipo | Aimé | A12 | MVP |
| 9 | Datos de España: renta municipal (fase 2) y paro del SEPE (fase 3) | Aimé | A19 | Extra |
| 10 | Historial (A13), Power BI (A14), deformación táctil (J11), gráficos restantes (J12) | Según `docs/12` | A13, A14, J11, J12 | Extra |

**Se comprueba al mergear `i5` a `main`:** `make check` en verde, los dos ensayos de la demo hechos y apuntados en `docs/24` §7, y las preguntas del guion otra vez verificadas con Aina real.

## 1. Mapa de propiedad

### Backend (`apps/api/src/vida/`)

| Ruta | Dueño | Notas |
| --- | --- | --- |
| `main.py`, `settings.py`, `bootstrap.py` | Aimé | Rate limit (`slowapi`), URL oficial BSC (`AINA_BASE_URL`), `AINA_API_KEY` e inyección de `AsyncOpenAI` compartido en `AinaDecisio` (D57) |
| `domain/models.py` (contrato), `domain/errors.py`, `domain/fets.py` | Aimé | Modelos del contrato OpenAPI intactos. **Cesión D60:** Gerard actualiza la sección de tipos internos de IA (`TriatgeConsulta`, `NivellSQL`, `SintesiResposta`, `PropostaVisualitzacio`…) |
| `domain/visualitzacio.py` | **Gerard (D60)** | Validador estructural y ensamblador determinista de propuestas del agente → `ChartSpec` + alternativas (invoca `estadistica.py`, `mostreig.py` y `geo.py`; fallback a `taula`) |
| `domain/nivells.py` | Aimé | A20 (D62): niveles disponibles según el catálogo, cuándo preguntar y `sql_agregada()` (funciones puras) |
| `domain/granularitat.py` | Gerard | Nuevo en G11: nivel territorial pedido frente al del resultado (función pura) |
| `domain/estadistica.py`, `domain/mostreig.py` | Jose | Cálculos numéricos puros (bins Freedman–Diaconis, cuartiles, pirámide, LTTB, `top_n`). `domain/perfil.py` queda deprecado (D58) |
| `domain/geo.py` | Aimé | Valida códigos Idescat y expone `construir_geo(resultat, camp_codi, camps_valor) -> Geo \| None` para el ensamblador de Gerard |
| `application/ports.py`, `canal_events.py`, `casos_us.py` | Aimé | **Cesión D60:** Gerard adapta las firmas internas de `AgentLLMPort` y `DecisioPort` (y sus fakes) para el pipeline 2A/2B + escalado + síntesis visual; Aimé añade `cobertura()` y `esquema_complet()` en `CatalegPort` |
| `application/respondre_pregunta.py` | Aimé / **Gerard (D60)** | Base implementada por Aimé; Gerard la adapta al pipeline definitivo (Fases 2A/2B, atajo follow-up vía `converses.resultat()`, paso de esquema + `fets` + muestra ≤ 20 filas a Fase 4, timeout 90 s, sin intención `informe`). **G12 (Aimé, cedida):** la Fase 3b (niveles, D62) |
| `application/passos/agent.py` | Gerard | Agente SQL escalonado (`A(nr)` 1-shot → `P(r)` → `A(r)`), máx. 4 intentos, `GuardaSQL`, barrera 2 `fora_cobertura`, gestión de 0 filas (D56) |
| `application/passos/nivells.py` | **Aimé (G12, cedida por Gerard)** | Fase 3b (D62): niveles que se ofrecen, SQL por nivel y `per_nivell` |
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
| `src/answer/` (salvo `answer/map/` y `answer/chartFactory/`) | Jose | |
| `src/answer/chartFactory/` | **Enric (D64)** | Cedido por Jose para el rediseño de los gráficos (E14). `index.ts` ya registra los 16 tipos desde P2 (los que faltan pintan `taula`). J12 queda en pausa o pasa a Enric
| `src/answer/map/`, `public/geo/` | **Enric (D64)** | Antes de Aimé (A11, A15, A18, A20). Jose aportó los mapas de España y sus modos (PR #24) |
| `src/export/DownloadMenu.tsx` | **Jose (D64)** | Cedido por Aimé para poner imagen, Excel y PDF en primer plano (J15) |
| `src/export/PowerBiMenu.tsx`, `src/history/` | Aimé | Esqueletos creados por Jose en P2 |
| `src/export/InformeDialog.tsx` | **Aimé (D61)** | Esqueleto creado por Jose en P2 |
| `src/orb/OrbScene.tsx`, `src/orb/shaders/orb.vert.glsl`, `orb.frag.glsl` | Enric | `orb.vert.glsl` incluye `deformacio.glsl` |
| `src/orb/useOrbTouch.ts`, `src/orb/shaders/deformacio.glsl` | Jose | Deformación táctil (D46). En P2 queda como función vacía |
| `src/voice/` | Enric | |
| `src/api/client.ts`, `src/api/sse.ts`, `src/api/mocks/` | Jose | `sse.ts` solo llama a acciones de los slices |
| `src/api/schema.d.ts` | Nadie | Generado con `make types` |
| `src/state/store.ts`, `src/state/orbMachine.ts` | Jose | 8 estados (D47) |
| `src/state/slices/{conversa,artefactes,orbe,preferencies}.ts` | Jose | `preferencies`: interruptor claro/oscuro (J15) |
| `src/state/slices/veu.ts` | Enric | `preguntarPerVeu`, `onAudio`, `nivellAudio`, voz on/off |
| `src/state/slices/informe.ts` | **Aimé (D61)** | |
| `src/state/queries/{converses,fonts,salut}.ts` | Aimé | TanStack Query |
| `src/state/queries/informes.ts` | **Aimé (D61)** | |
| `src/state/queries/pont.ts` | Enric | |
| `src/theme/tokens.css`, `format.ts`, `textos/comu.ts`, `textos/suggeriments.ts` | Jose | `tokens.css`: tokens nuevos y tema oscuro (J15) |
| `src/theme/textos/veu.ts` | Enric | |
| `src/theme/textos/{export,historial}.ts` | Aimé | |
| `src/theme/textos/mapa.ts` | **Enric (D64)** | |
| `src/theme/textos/informe.ts` | **Aimé (D61)** | |

### Resto

| Ruta | Dueño |
| --- | --- |
| `packages/contracts/` (YAML, fixtures, scripts) | Aimé (los cambios, en `contract/…`) |
| `data/` | Aimé |
| `docs/`, `AGENTS.md`, `CLAUDE.md`, `Makefile`, `.gitignore`, `README.md` | Aimé |
| `docs/19-proves-e2e.md`, `docs/20-proves-e2e-experimentals.md` | **Gerard** (G13 y su rama experimental) |
| `docs/24-guio-demo.md` | **Aimé** (A12): guion del pitch |
| `.claude/` | Opcional, de quien la use |

**Excepción (D65):** en las tareas del modo comprobador (A25–A31, rama `p17-comprovador/implementacio`), Aimé puede modificar cualquier fichero de este mapa. Avisa en el PR a los dueños de los ficheros que toque.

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
| A12 🟡 | 18–22 | **🟡 Guion hecho** (`docs/24`, borrador): pitch de 3 min en 8 pasos con plan B por paso, preguntas de reserva y lista de qué no preguntar. **✅ Preguntas verificadas** con Aina real (tres pasadas, `docs/24` §8). **Falta:** la conversación de respaldo y dos ensayos con cronómetro. Lo hace Aimé (G14 no llegó a arrancar). Ensayo general de la demo (preguntas libres, follow-ups, `fora_abast`, `sense_dades`), plan B con fakes, prueba sin wifi, guion del pitch (**sin caché hardcodeada**, D56) | `p15-demo/pitch` | `README.md`, guion | — | Batería general + controles de cobertura funcionando por texto y voz |
| — | 22 (8:00) | **Integración `i5` · `v1.0-mvp`** (abre `fase/i6-extres`) | — | — | — | MVP en `main` |
| A13 ⬜ | Extra | P13 Historial: `/converses` + `HistoryDrawer` | `p13-historial/…` | `http/converses.py`, `gestionar_converses.py`, `history/`, `queries/converses.ts` | — | Buscar y reabrir una conversación |
| A14 🟡 | Extra | Power BI: `dades.csv`, `.pbids`, `PowerBiMenu`; Excel de la conversación; Parquet | `p12-sortides/powerbi` | `outbound/export/`, `http/export.py`, `export/PowerBiMenu.tsx` | — | Power BI conecta por URL |
| A15 ✅ | Extra | Mapas: calor y comparativa | `p11-mapes/comparativa` | `answer/map/` | — | Dos capas sincronizadas |
| A16 ✅ | 12,5–13 | Pistas de agregación en el catálogo para el agente: bloque `pistes` en los 8 YAML (agrupar por comarca, renta por habitante ponderada, columnas de año de `v_atur_comarques`, pirámide con `sexe`, municipio por nombre exacto) y sección «Com consultar-la» en `esquema_complet()` | `p03-datos/pistes-cataleg` | `data/catalog/*.yaml`, `domain/models.py` (`TaulaCataleg.pistes`), `outbound/duckdb/cataleg.py` | — | `esquema_complet()` las incluye (~2,7k tokens, ≤ 4k) |
| A17 ✅ | 13–14 | P14-1/2/3 Informe PDF (antes G7–G8, D61): `GenerarInforme` en segundo plano (`generant` → `llest`/`error`), PDF con matplotlib (portada con resumen y cifras clave; una página por consulta con gráfico, tabla, consulta y fuentes; paginación automática). El frontend (`InformeDialog`, slice, queries, textos) ya estaba | `p14-informe/pdf` | `generar_informe.py`, `outbound/informe/`, `http/informes.py`, frontend del informe | — | Descarga el PDF desde la card |
| A18 ✅ | 14–16 | Mapa según los datos: **(1)** `MapaCatalunya` ofrece Comarques/Municipis solo con los niveles que traen datos (`geo.nivell` y `geo.alternatiu` si tiene algún valor; con uno solo, sin selector) y el ámbito lo decide `detectarTerritori(geo)` sin selector (Espanya no aparece mientras los datos sean de Catalunya; las geometrías de Jose se quedan); **(2)** pistas en `v_poblacio_any.yaml`: «només el total de Catalunya» y la SQL por comarques sobre `poblacio_municipis`; **(3)** contrato (PR #38): `Geo.alternatiu` opcional con el esquema `GeoNivell` (misma forma que `Geo`), fixture `resposta_mapa_comparativa` con `alternatiu` a nivel municipio | `p11-mapes/nivells-dades` (contrato en `contract/geo-alternatiu`) | `answer/map/MapaCatalunya.tsx`, `data/catalog/v_poblacio_any.yaml`, `packages/contracts/`, `domain/models.py`, `docs/06` | — | Sin botones ni ámbitos vacíos; con `alternatiu`, los dos niveles pintan datos |
| A19 🟡 | Extra (i4) | Datos de España para el ámbito Espanya. **✅ Investigación** (`docs/21`). **✅ Fase 1:** contrato `Geo.ambit` + `provincia`/`ccaa` (`contract/geo-espanya`), `ine_padro` e `ine_renda` en la ingesta, tablas `dim_territori_espanya`, `poblacio_municipis_espanya`, `renda_provincies_espanya`, `renda_ccaa_espanya` y `geo.py` con ámbito. **✅ Mapa** con `nivell: provincia|ccaa` (Enric, PR #64). **✅ Niveles D62 para España** (`docs/16` §5.5). **✅ Probado con Aina real** (`docs/22` §5): arreglados con permiso de Gerard: SQL suelta en `A(nr)`, nivel `ccaa` en `granularitat`, mapa delante con provincias/CCAA de España, mensaje de cobertura. **Pendiente:** fases 2 (renta municipal) y 3 (paro SEPE). **Primero se investiga** y se deja en `docs/21-datos-ine.md`: qué tablas sirven (padrón del INE por municipio, sexo y edad, API JSON `servicios.ine.es/wstempus/js/ES/DATOS_TABLA/{id}`, tablas 33781, 33956, 68065; renta municipal ADRH, operación 353; paro registrado por municipio del SEPE en datos.gob.es), con años, nivel más fino, licencia, límites de descarga y qué medidas son sumables para D62. **Después se ingiere** lo que salga recomendado, con `dim_territori_espanya` (municipio → provincia → CCAA con el código INE de 5 dígitos, frente a los 6 de Idescat). Fuera de Catalunya, provincia y CCAA en vez de comarca (las comarcas agrarias del MAPA son otra división) | `p03-datos/espanya` | `docs/21-datos-ine.md`, `data/scripts/`, `data/catalog/`, `ingerir_dataset.py` | — | `docs/21` con las tablas elegidas y una llamada que funciona; una pregunta por provincias pinta el mapa de España |
| A20 ✅ | 15–17 | Niveles y granularidad, parte de Aimé (D62, `docs/16` §4–§5): **✅ (1)** contrato (PR #48): `Aclariment.tipus`/`dimensions`, `DimensioNivells`, `OpcioNivell`, `NovaConsulta.nivells`/`consulta_origen_id`/`preguntar_nivells`, `Visualitzacio.per_nivell`, `VistaNivell`, `Resposta.nivells_disponibles` y los fixtures `resposta_aclariment_nivells.json` y `resposta_per_nivell.json`; **✅ (2)** (PR #51) bloques `nivells`/`mesures` en los 7 YAML de datos y `CatalegPort.nivells()`/`mesures()`; **✅ (3)** `domain/nivells.py` (`nivells_disponibles`, `com_calcular`, `cal_preguntar`, `text_pregunta`, `sql_agregada`), `NoAgregable` en `errors.py` y `fets_resum()` en `fets.py`; **✅ (4)** con `per_nivell`, `MapaCatalunya` deja el nivel a las pestañas de J14 (sin su selector ni `geo.alternatiu`) | `contract/nivells` → `p05-orquestacio/nivells-cataleg` → `p05-orquestacio/nivells-domini` → `p11-mapes/per-nivell` | `packages/contracts/`, `domain/{models,nivells,fets,errors}.py`, `data/catalog/`, `ports.py`, `outbound/duckdb/cataleg.py`, `fakes/cataleg.py`, `answer/map/` | — | Fixtures válidos; `sql_agregada` da provincias y comarcas que suman el total de Catalunya (8.034.743 en 2024) ✅ |
| A21 ✅ | i4 | Cliente objetivo para el rediseño: repartir el cuestionario de `docs/18` (equipo y, si se puede, un mentor), juntar las respuestas en la §6 y pasar a Jose el brief con una o dos fichas de cliente | `p15-demo/client-objectiu` | `docs/18-cuestionario-cliente-objetivo.md` | — | Brief cerrado y aceptado por Jose (`docs/18` §6, D63) |
| A25 ✅ | Extra (i4) | Contrato del modo comprobador (`docs/23` §6): `NovaConsulta.mode`, `Resposta.comprovacio`, `Comprovacio`; dos fixtures; `make contract && make types`; modelos pydantic. Commit propio (D65: puede tocar cualquier fichero) | `p17-comprovador/implementacio` | `openapi.yaml`, `fixtures/`, `schema.d.ts`, `domain/models.py` | — | `make contract` en verde |
| A26 ✅ | Extra (i4) | `domain/comprovacio.py`: leer cantidades, veredicto (`docs/23` §4), afirmación → pregunta y `comprovar()` (D65: puede tocar cualquier fichero) | `p17-comprovador/implementacio` | `domain/comprovacio.py` | A25 | Los 9 casos de `docs/23` §5 dan el veredicto esperado |
| A27 ✅ | Extra (i4) | Intención `afirmacio` en Fase 2A, prompt `extreure_afirmacio.md`, `extreure_afirmacio()` en el puerto con fake; la verificación de cifras acepta el valor afirmado (D65: puede tocar cualquier fichero) | `p17-comprovador/implementacio` | `aina/decide.py`, `aina/llm.py`, `prompts/`, `ports.py`, `fakes/` | A25 | Las 9 frases se detectan y extraen con Aina real |
| A28 ✅ | Extra (i4) | Rama de comprobación en `RespondrePregunta` (extraer → pregunta → agente → `comprovar`) (D65: puede tocar cualquier fichero) | `p17-comprovador/implementacio` | `respondre_pregunta.py` | A26, A27 | Los 9 casos de punta a punta con fakes y con Aina real |
| A29 ✅ | Extra (i4) | Etiqueta de veredicto en la card y botón «Comprova-ho» en el composer (D65: puede tocar cualquier fichero) | `p17-comprovador/implementacio` | `chat/`, `composer/`, `theme/textos/`, `api/mocks/` | A25 | Con `make mocks`, en claro y en oscuro |
| A30 ✅ | Extra (i4) | Línea de referencia con el valor afirmado (barras y KPI) y veredicto delante en la voz (D65: puede tocar cualquier fichero) | `p17-comprovador/implementacio` | `chartFactory/barres.ts`, `KpiView.tsx`, `passos/veu.py` | A25 | La línea aparece con «Dit: …» |
| A31 ✅ | Extra (i4) | Batería de `docs/23` §5 con Aina real, dos pasadas, texto y voz; resultados en `docs/23` §11 (D65: puede tocar cualquier fichero) | `p17-comprovador/implementacio` | `docs/23` | A28–A30 | 9/9 correctos las dos veces y < 30 s |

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
| J9 ✅ | 12–13 | P7-3 `VizSwitcher` (principal ↔ alternativas devueltas por el agente, mostrando `motiu` en tooltip) | `p07-viz/switcher` | `answer/VizSwitcher.tsx` | — | Cambia de gráfico coherente |
| J10 ✅ | 13–15 | Transición del orbe a la izquierda con Motion (estado `transicio_al_xat`) | `p02-web/transicio` | `app/Layout*.tsx`, `state/orbMachine.ts` | `OrbScene` (Enric) o el orbe provisional | < 600 ms sin saltos |
| J11 ⬜ | Extra (desde h 15) | P16 Deformación táctil gaussiana (D46) | `p16-orbe-tactil/deformacio` | `orb/useOrbTouch.ts`, `orb/shaders/deformacio.glsl` | `OrbScene` (Enric) | Se hunde donde tocas y rebota |
| — | 19–21 | Descanso | — | — | — | — |
| J12 🟡 | Extra | Los 9 tipos de gráfico restantes en frontend (`chartFactory/<tipus>.ts`, uno por rama) | `p07-viz/<tipus>` | `answer/chartFactory/<tipus>.ts` | — | Un fixture por tipo |
| J13 ✅ | Extra | PNG/SVG del gráfico | `p07-viz/export-imatge` | `answer/VizSwitcher.tsx` | — | Descarga la imagen |
| J14 ✅ | 15–18 | Niveles y granularidad, parte de Jose (D62, `docs/16` §6): **(1)** `Aclariment.tsx` con `tipus: nivells`: chips con casilla por dimensión, `demanat` preseleccionado, «Consultar» y «Només el que he demanat»; acción `respondreNivells()` en `conversa.ts`; **(2)** pestañas de nivel con `per_nivell` encima de `VizSwitcher` (`artefactes[id].nivellActiu`) y `DataTable` del nivel activo; **(3)** mocks con los dos fixtures nuevos. Extra: chips «Afegeix nivells», «Recorda-ho en aquesta conversa» y selector «Nivells» del composer | `p06-resposta/nivells` | `chat/Aclariment.tsx`, `answer/`, `state/slices/{conversa,artefactes,preferencies}.ts`, `api/mocks/`, `textos/comu.ts`, `composer/` | A20 (1) (contrato y fixtures) | Recorrido de `docs/16` §9 con mocks |
| J15 🟡 | Extra (i4) | **🟡 En `i4` (PR #69, rama `p02-web/ui-ux-i4`):** modo oscuro con interruptor, botón Power BI en las respuestas, pestaña de gráficos por conversación, iconos de tipo en el historial, orbe y layout; también rediseñó 6 tipos de `chartFactory/` (barras, barras agrupadas, línea, área, pastel, pirámide), que desde D64 son de Enric. Falta comprobar (3)–(5) contra el brief. Rediseño de la UI según el brief de `docs/18` §6 (D63, D64): **(1)** tokens nuevos en `theme/tokens.css` (sobrio e institucional, cercano, transparente) y tema oscuro con interruptor guardado en `preferencies`; **(2)** layout de escritorio con el orbe siempre visible (en el chat, a la izquierda con un tamaño digno, D04) y el composer al mismo nivel que el micrófono; **(3)** card en el orden frase → tabla compacta → gráfico → mapa → fuente, con `QueryExplainer` y alternativas plegados («Altres gràfics») y el `motiu` visible bajo el gráfico; **(4)** imagen, Excel y PDF en primer plano en la card, CSV y Parquet en el menú; **(5)** pulir el recorrido «wow» del inicio: orbe → pregunta por voz → transición → card. Sin cambios de contrato | `p02-web/redisseny` | `theme/tokens.css`, `textos/comu.ts`, `app/`, `composer/`, `components/ui/`, `chat/`, `answer/` (salvo `chartFactory/` y `map/`), `export/DownloadMenu.tsx`, `state/slices/preferencies.ts` | — | Con `make mocks`, el recorrido voz → card → descarga sigue el brief en claro y en oscuro |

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
| G11 ✅ | 14–17 | P4-9 Nivel territorial y mapa (versión reducida en curso): **✅ (1)** `domain/granularitat.py` puro (`nivell_demanat` sin exigir desglose en preguntas de conteo, `nivell_resultat` sobre `codi_geo`/`codi_*` y `coherent()` en catalán); **✅ (2)** `passos/agent.py` (1 reintento con el motivo de `coherent()` como feedback en `A(nr)` y `P(r)`/`A(r)`, conservando el resultado previo si falla el reintento) + refuerzo en `sql_trivial.md`/`agent_sql.md`; **✅ (3 parcial)** `domain/visualitzacio.py`: detecta y respeta el tipo nombrado en la pregunta o `tipus_preferit`, y si ya hay `mapa` válido lo prioriza como principal en preguntas territoriales (sin ranking top-N) o primera alternativa. **Pendiente:** **⬜ (3.2)** forzar `mapa` cuando sobreviven otros gráficos y **(4)** pasa a G12 (D62) | `p04-ia/nivell-territorial` | `domain/granularitat.py`, `passos/agent.py`, `domain/visualitzacio.py`, `aina/prompts/{sql_trivial,agent_sql}.md` *(pendiente para (4): `respondre_pregunta.py`, `ports.py`, `aina/llm.py`, `fakes/llm.py`)* | El contrato de A18 (`Geo.alternatiu`) ya está en i3 | Versión completa: «Població / atur / renda per comarques» con «Gràfic automàtic» dan `mapa` de 43 comarcas y el botón Municipis pinta datos |
| G12 ✅ | 17–19 | **Cedida a Aimé.** Niveles y granularidad, parte de Gerard (D62, `docs/16` §3 y §5.2): Fase 3b en `respondre_pregunta.py` + `passos/nivells.py`: tras la SQL base, decidir con `cal_preguntar()` si se devuelve `aclariment` `tipus: nivells` (sin síntesis); con `consulta_origen_id`, recuperar SQL y `Resultat`, generar las SQL por nivel (`sql_agregada()` hacia arriba; una reescritura `A(nr)` con `prompts/reescriure_nivell.md` hacia abajo), guarda + DuckDB en paralelo (≤ 10 s), `ensamblar_visualitzacio` por nivel → `per_nivell`, y una sola síntesis con los `fets` del nivel principal + `fets_resum` del resto. **Sustituye G11 (4)** | `p04-ia/nivells` | `respondre_pregunta.py`, `passos/nivells.py`, `aina/llm.py`, `aina/prompts/`, `fakes/llm.py` | A20 (contrato y `nivells.py`); G11 (1)–(3) | Las comprobaciones de `docs/16` §9 con la API real |
| — | 19–21 | Descanso | — | — | — | — |
| G13 ✅ | i4 | **✅ Entregado** `docs/19` (dos pasadas, 19/37 preguntas seguras, fallos F1–F14 con dueño). **Arreglados y probados con Aina real:** F1 y F11 (PR #70), F4 (PR #72), F2 (barrera de códigos escritos a mano y filtro por nombre), F3, F5, F9 y F10 (`p04-ia/fallos-g13`). **Arreglados sin prueba real:** F6 (frase de niveles por voz), F7 (Aina caída → `MODEL_NO_DISPONIBLE`), F12 (atajo para «resum-m'ho») y F14 (`A(r)` a 30 s). **Parciales:** F8 (filtra por `edat >= 65` pero no suma) y F13 (el modelo aún hace `GROUP BY` con `index_rfdb`). Pruebas de punta a punta con Aina real, por texto y voz, siguiendo `docs/17` (niveles 1 y 2, banco `E01`–`E30`, oráculos `INV-*`). **Mide:** latencia por fase (2A, 2B, SQL, síntesis, primera frase de voz; p50 y p95), intentos SQL y escalados, aciertos de cifra (contra `fets`), coherencia del gráfico y del mapa, follow-ups, niveles (D62), `fora_abast`, `sense_dades` y casos *flaky*. **Entrega** `docs/19-proves-e2e.md` con: puntos fuertes, puntos flojos ordenados por gravedad y dueño, tabla de velocidad, y tres listas de preguntas para la demo (seguras, con riesgo y a evitar). No arregla código: abre una petición (§3) al dueño de cada fallo | `p15-demo/proves-e2e` | `docs/19-proves-e2e.md`, `apps/api/scratch/evals/` (ignorado por git) | `make fakes` arreglado ayuda, no bloquea | Dos pasadas completas con la API real; cada pregunta segura sale bien las dos veces y en < 30 s |
| G14 ⏸️ | i4 (si Gerard acepta) | **Sin arrancar: el guion lo ha hecho Aimé en A12 (`docs/24`).** Gerard puede revisarlo y proponer cambios. Texto original: diseño del ensayo a partir de G13. Guion de la demo (orden de preguntas, quién habla, tiempos), plan B (qué se enseña si Aina cae o va lenta: `make fakes` o conversación guardada, **sin caché hardcodeada**, D56), prueba sin wifi y momentos de riesgo. Aimé hace el ensayo y mantiene `README.md` | `p15-demo/pitch` | `docs/20-guio-demo.md` | G13 | Un ensayo completo cronometrado siguiendo el guion |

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
| E9 ✅ | 14–16 | P10-4 Rendimiento en el portátil de la demo | `p10-orbe/rendiment` | `orb/` | — | Sin frames de más de 33 ms |
| — | 16–18 | Vigila `main` mientras Aimé descansa | — | — | — | — |
| E10 ✅ | Extra | Frases puente + «Torna-ho a dir» | `p09-veu/pont` | `http/audio.py`, `aina/tts.py`, `voice/AudioQueue.ts`, `queries/pont.ts` | — | Suena una frase al empezar a procesar |
| E12 ✅ | 14–15 | Guarda SQL de calidad en `validar(sql)` (sin cambiar el puerto): **(1)** rechazar `SELECT *` (también `t.*`) en la consulta exterior; **(2)** rechazar `LIMIT` < 43 cuando hay `GROUP BY` por código territorial y no hay `ORDER BY` (subconjunto arbitrario; con `ORDER BY` es un ranking y pasa). Motivo corto en catalán, que `agent.py` ya devuelve como feedback. Estos rechazos lanzan `SqlBloquejada` pero **no** se apuntan en `RegistreBloquejades` (no son ataques y no deben salir en la demo de E11) | `p08-seguretat/guarda-territori` | `outbound/sqlguard/guarda.py` | — | `SELECT *` rechazado sin salir en `/seguretat/bloquejades`; «població per comarques» da las 43; «les 5 comarques amb més atur» sigue pasando |
| E13 ✅ | 17–18 | Niveles y granularidad, parte de Enric (D62, `docs/16` §5.2 y §6.4): **(1)** comprobar que la SQL de agregación (`WITH base AS (…) SELECT … JOIN dim_territori … GROUP BY ALL`) pasa la guarda y no se apunta en `RegistreBloquejades`; ajustar solo si no; **(2)** extra: por voz, última frase «També tinc dades per …» y «i per províncies?» como follow-up con `consulta_origen_id` | `p08-seguretat/nivells` | `outbound/sqlguard/`, `passos/veu.py` | A20 (`sql_agregada`) | La SQL de agregación pasa y las 10 SQL de `docs/09` siguen bloqueadas |
| E11 ✅ | Extra | `GET /seguretat/bloquejades` + demo de seguridad | `p08-seguretat/bloquejades` | `http/seguretat.py` | — | 2 ataques bloqueados en vivo |
| — | 20–22 | Descanso | — | — | — | — |
| E14 🟡 | Extra (i4) | **🟡 En `i4` (PR #71, rama `p11-mapes/redisseny-grafics`):** mapa nocturno con relieve topográfico por capas, entrada animada, controles de vidrio y paralaje con el botón derecho. Los 6 gráficos los rediseñó Jose en J15; falta (2) leyenda y etiquetas de la extrusión. Rediseño de los gráficos y los mapas según el brief de `docs/18` §6 (D63, D64): **(1)** gráficos más impresionantes: animación de entrada, etiquetas de valor, títulos llanos que repiten la pregunta y paleta con los tokens de J15 en claro y oscuro; **(2)** mapa 3D más fácil de entender: leyenda de altura y color, cámara inicial legible, etiquetas de las comarcas más altas y tooltip con nombre y cifra. Sin cambios de contrato. Enric pasa a ser el dueño de `chartFactory/` y de los mapas | Por crear cuando empiece | `answer/chartFactory/`, `answer/map/`, `public/geo/`, `textos/mapa.ts` | J15 (tokens) o los actuales | Con `make mocks`, los fixtures de gráficos y mapas siguen el brief; en la extrusión se ve qué comarca es la más alta y cuánto vale sin pasar el ratón |

## 8. Reglas de convivencia

1. **Antes de editar un fichero, comprueba en §1 que es tuyo.** Si no lo es, pide el cambio (§3).
2. **Una tarea = una rama de paso** desde la fase abierta (`docs/10`). Nunca trabajes en la rama de otro.
3. **Si te bloquea otra parte,** usa su fake o su mock y sigue. No escribas tú su parte.
4. **Si acabas antes,** sigue con tus extras por orden. Si no te quedan, pregunta a Aimé a quién ayudar: ayudar es revisar, probar o hacer una tarea que el dueño te cede por escrito (cambia el dueño de esos ficheros en §1).
5. **Contrato:** solo Aimé, en `contract/…`. Si necesitas un campo, pídelo.
