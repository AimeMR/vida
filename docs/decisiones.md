# Registro de decisiones

Se añade una fila por cada cambio; nunca se borra una fila (si una decisión cambia, se marca como **Sustituida por Dxx**).

## Producto y arquitectura base

| # | Ámbito | Decisión | Estado |
| --- | --- | --- | --- |
| D01 | Producto | Reto 4: análisis de datos con lenguaje natural en catalán | Aceptada |
| D02 | Producto | Se usa sobre todo con la voz: orbe con push-to-talk como pantalla de inicio | Aceptada |
| D03 | Producto | Nombre "VIDA" (Visualització Intel·ligent de Dades Analítiques), antes provisional "Xifra" (base 15.5: sin marcas de terceros) | Aceptada |
| D04 | Producto | Al responder, el orbe se va a la izquierda y el centro queda para la conversación | Aceptada |
| D05 | Producto | Cada consulta se ve en SQL y explicada con palabras (LLM, con plantilla de respaldo) | Aceptada |
| D06 | Frontend | React + Vite + TS; three.js; ECharts; TanStack Table | Aceptada (versión: D38; mapa: D33; orbe: D46, D47) |
| D07 | Frontend | Paleta pastel con blanco y amarillo como colores principales | Aceptada |
| D08 | Arquitectura | Monorepo: `apps/api`, `apps/web`, `packages/contracts`, `data` | Aceptada |
| D09 | Arquitectura | Primero el contrato: OpenAPI como fuente de verdad, tipos generados | Aceptada |
| D10 | Backend | Python 3.12 + FastAPI con arquitectura hexagonal | Aceptada |
| D11 | Datos | DuckDB en solo lectura con datos abiertos precargados | Aceptada |
| D12 | IA | Agente con `prelude-9b` + tools; `alia-40b` de respaldo | **Ampliada por D56** |
| D13 | IA | Voz con whisper-large-v3-ca y matxa-tts-ca; triaje con catdecide-1 | **Actualizada por D57** |
| D14 | IA | El tipo de gráfico lo deciden reglas del dominio, no el LLM | **Sustituida por D58** |
| D15 | API | POST + SSE | Aceptada |
| D16 | Interacción | Push-to-talk, sin palabra de activación | Aceptada |
| D17 | Seguridad | Mínima y demostrable: guarda SQL, solo lectura, rate limit, secreto en el backend | Aceptada |
| D18 | Equipo | Parejas frontend (Jose, Enric) y backend (Gerard, Aimé); Aimé integra; trunk-based | Aceptada (trunk-based sustituido por D45; reparto por partes en D55) |
| D19 | Datos | Los datasets los elegimos nosotros (Idescat, Dades Obertes) | **Pendiente** (confirmar con Eurecat) |
| D20 | Legal | Licencia Apache-2.0 | Propuesta |
| D21 | Export | Excel por respuesta y por conversación (tabla con nombre, hoja de consulta y fuentes, gráfico nativo); CSV y Parquet | Aceptada |
| D22 | Power BI | Tres niveles: importar .xlsx/.parquet, conector Web a la URL CSV, fichero .pbids | Propuesta |
| D23 | Informes | PDF en el servidor (Jinja2 → WeasyPrint, matplotlib) | Sustituida por D61 |
| D24 | Informes | Los números los calcula el dominio; el LLM solo redacta el resumen | Aceptada |

## Stack

Resumen: ChartSpec principal + alternativas desde el backend; Tailwind + shadcn/ui, Motion, TanStack Query, MapLibre, vad-web; Polars en la ingesta; TTS por frases y frases puente; Parquet temporal por resultado; SQLite para conversaciones. Detalle en [04](04-frontend.md) y [05](05-contrato-api.md).

## Contrato, visualización y herramientas

| # | Ámbito | Decisión | Descartado | Motivo |
| --- | --- | --- | --- | --- |
| D25 | Seguridad | **Sin autenticación en la demo.** `Authorization` reservada en el contrato | JWT (login, logout, /me) | No aporta a la demo y cuesta horas; se añade en producción sin romper el contrato |
| D26 | Visualización | **Modelo híbrido:** el backend envía un `ChartSpec` semántico con datos ya agregados; el frontend lo traduce con su `chartFactory` y puede filtrar y ordenar en local, pero no reagrega | Solo backend; solo frontend | Une el "backend decide" con la `chartFactory` de Jose; tabla, gráfico, Excel y PDF cuadran |
| D27 | Visualización | Bins de histograma y cuartiles de boxplot los calcula el dominio; fuera `echarts-stat` | Cálculo en el cliente | Consecuencia de D26: el PDF (matplotlib) y el Excel necesitan los mismos números |
| D28 | Visualización | Catálogo de **16 tipos**: los 9 del backend + `area`, `pastis`, `bombolla`, `caixa`, `histograma`, `dendrograma`, `marimekko`. Barras verticales y horizontales son un tipo con `opcions.orientacio` | 9 o 12 tipos | Lo pide el equipo; asumimos más reglas y más plantillas |
| D29 | Contrato | Filas como **array de objetos** | `columnes` + `files` como arrays | Encaja directo con ECharts `dataset`, TanStack Table y los tipos generados |
| D30 | Contrato | Las alternativas llegan **juntas en `resultat`** | Segunda fase por SSE o polling | Calcularlas con reglas cuesta milisegundos |
| D31 | Export | **Datos desde el backend** (xlsx, csv, parquet, pbids); **imagen en el cliente** (PNG/SVG del gráfico y del mapa). Fuera ExcelJS | Todo en el cliente | Power BI necesita la tabla con nombre, la URL CSV y el Excel de la conversación entera |
| D32 | Mapas | Códigos **Idescat**: comarca de 2 dígitos, municipio de 6 dígitos (con dígito de control), siempre como texto | INE de 5 dígitos | Coincide con Idescat y la cartografía del ICGC |
| D33 | Mapas | MapLibre con 4 modos: coropleta, extrusión 3D, calor y comparativa (split screen). `geo.capes` con 1 o 2 capas. three.js solo para el orbe | Mapa en three.js; deck.gl | Menos código; comparativa con dos capas |
| D34 | Voz | Subida en **WAV 16 kHz mono** (salida de vad-web); WebM aceptado como respaldo con ffmpeg | Solo WebM/Opus | Sin conversión en el camino normal |
| D35 | Contrato | `text_resposta` en **Markdown limitado** (negritas, cursivas, listas, enlaces; sin tablas ni HTML) | GFM completo; texto plano | La tabla ya va aparte; menos riesgo de render roto |
| D36 | Historial | Listar, buscar (`?cerca=` en el servidor), ver, borrar una o todas; la conversación nueva se crea con `conversa_id: null` | Búsqueda en el cliente | Lo pide Jose; SQLite con `LIKE` normalizado basta |
| D37 | Contrato | Nombres en **catalán y snake_case** (`conversa_id`, no `conversationId`). `artifactId` = `consulta_id` | Inglés y camelCase | Coherencia con el dominio y los docs ya escritos |
| D38 | Frontend | **React 19** | React 18 | Estable y compatible con todo el stack |
| D39 | Frontend | Tema **pastel claro** + tamaño de fuente (pequeño/grande) en `localStorage`. Oscuro preparado en tokens, no diseñado | Claro y oscuro · **tema oscuro sustituido por D63** | Foco en la demo |
| D40 | Contrato | `taula` hasta **2.000 filas** (antes 500), igual que el techo por `ChartSpec` | 500 | El cliente filtra y ordena en local sobre lo recibido |
| D41 | Herramientas | **Sustituida por D53.** La configuración de agentes de IA del repo es **solo de Claude Code** (`CLAUDE.md`, `.claude/`). Nada de Gemini ni del agente de Antigravity. Antigravity se usa como editor | `AGENTS.md`, `.agent/` | Decisión del equipo |
| D42 | Backend | Puerto nº 11 `ConversesPort` (SQLite) y caso de uso `GestionarConverses` | Guardar en `canal_events` | El historial tiene que sobrevivir a reinicios |
| D43 | Backend | El paquete Python pasa a llamarse `vida` (antes `xifra` y `equip6`) | — | Nombre del producto |
| D44 | Contrato | `NovaConsulta.resposta_veu: bool` sustituye al `mode: text/voice` | Campo `mode` | Se puede preguntar por voz y pedir la respuesta sin voz, y al revés |
| D45 | Equipo | **Ramas por fase:** sin commits directos a `main`; los pasos con varios commits van en su rama y entran en la rama de fase por PR sin permiso; los PR a `main` piden permiso | Trunk-based (D18) | Decisión del equipo |

## Orbe, voz, UX y alcance

| # | Ámbito | Decisión | Sustituye / modifica | Motivo |
| --- | --- | --- | --- | --- |
| D46 | Orbe | Deformación táctil sobre three.js + GLSL: raycasting del puntero, desplazamiento gaussiano angular en el vertex shader, conservación de volumen y retorno elástico amortiguado. `orb/` emite acciones al store. **La hace Jose, después del MVP** | Amplía D06/D33 | Hace la demo más vistosa |
| D47 | Orbe | Máquina de 8 estados: `repos`, `pressionat_deformat`, `escoltant`, `processant`, `pensant`, `transicio_al_xat`, `parlant`, `error`. El nombre propuesto `presionad_deformad` se normaliza a catalán (`pressionat_deformat`) | Sustituye la máquina de 5 estados | Propuesta de Jose |
| D48 | Voz | Enric desarrolla también el frontend de voz (vad-web, `AudioQueue`). La voz sigue en el MVP; frases puente y «Torna-ho a dir» pasan a después del MVP | Concreta el dueño de `voice/` | La voz es el centro del producto (D02) |
| D49 | UX | En `fora_abast`, `aclariment` y `sense_dades` se muestran 4 preguntas genéricas fijas del frontend; si llega `aclariment.opcions`, se usan esas. El backend no genera sugerencias del catálogo | Modifica el tratamiento de los estados especiales | Más simple y siempre da una salida al usuario |
| D50 | Accesibilidad | Sin requisitos formales de accesibilidad (contraste, `aria-live`, atajos) | Retira la convención de accesibilidad y la tarea P15-2 | Prioridad de entrega |
| D51 | Alcance | El MVP tiene que estar en `main` a las 8:00 del segundo día como muy tarde. Todo lo demás va después (lista actualizada en D52) | Reordena las prioridades de `docs/01` | Vender la demo más bonita y funcional posible |

## Equipo y reparto

| # | Ámbito | Decisión | Sustituye / modifica | Motivo |
| --- | --- | --- | --- | --- |
| D52 | Alcance | **El informe PDF (desde la card) es requisito mínimo del MVP. Power BI es un extra:** URL CSV estable, `.pbids` y `PowerBiMenu` van después del MVP. El Excel de una respuesta sigue en el MVP | Modifica D22 y D51 | Requisito del reto; Power BI no es imprescindible para la demo |
| D53 | Herramientas | **Reglas para cualquier IA** (Claude, OpenAI/Codex, Gemini): las reglas viven en `AGENTS.md` (raíz y una por carpeta principal), en Markdown sin sintaxis propia de ninguna herramienta. `CLAUDE.md` solo importa `AGENTS.md`. La configuración de Claude Code (`.claude/`) es opcional y queda comentada en `.gitignore` | Sustituye D41 | Cada miembro usa una IA distinta |
| D54 | Equipo | **Fases = integraciones:** `fase/i1-esqueleto`, `fase/i2-text`, `fase/i3-veu-informe`, `fase/i4-visual`, `fase/i5-mvp`, `fase/i6-extres`. Ramas de paso `pNN-<parte>/<tarea>` contra la fase abierta en ese momento | Concreta D45 | Une el flujo de ramas con el plan por partes |
| D55 | Equipo | **Propiedad exclusiva de ficheros:** cada fichero o carpeta tiene un único dueño (`docs/12-tareas-por-persona.md`). Ni una persona ni su IA editan ficheros de otro: se pide el cambio al dueño | Amplía D45 | Que no haya conflictos entre 4 personas y 4 IA |

## Pipeline agéntico definitivo (D56–D60)

| # | Ámbito | Decisión | Sustituye / modifica | Motivo |
| --- | --- | --- | --- | --- |
| D56 | IA | **Pipeline agéntico escalonado con doble barrera de BD acotada y router en dos pasos (2A/2B):** `catdecide-1` en 2A evalúa `intencio` (`dades`/`fora_abast`/`ambigua`/`no_ho_diu`) con resumen de cobertura de la BD + `nomes_explicacio_previa` (`noul`, solo si hay historial); si requiere BD, 2B puntúa `complexitat_sql` (`score` 0/1/2) en un `state` limpio. El agente SQL arranca en el tier elegido (`0`: `alia-40b` rápido 1-shot sin tools · `1`: `prelude-9b` con razonamiento + tools · `2`: `alia-40b` con razonamiento + tools) con escalado unidireccional hacia arriba (`ANR → PR → AR`, máx. 4 intentos), `GuardaSQL` obligatoria y detección explícita de `fora_cobertura` / 0 filas → `sense_dades`. Sin caché hardcodeada de preguntas estrella | Amplía D12 | Minimiza latencia en consultas simples, evita mezclar decisiones dispares en CatDecide, protege ante preguntas fuera de la BD acotada y mantiene generalidad real |
| D57 | IA | **Especificación oficial AINA Hack 2026:** URL base `https://hackathon-api.applied-intelligence.bsc.es/v1`, clave `AINA_API_KEY`, `catdecide-1` vía `POST /chat/completions` con el SDK `AsyncOpenAI` (no `/systemone`), cuota de equipo de **60 req/min y 20 concurrentes**, `stream=True` obligatorio en razonamiento (timeout 45 s/llamada, 90 s globales, evita corte `408`) y concurrencia acotada (`Semaphore(2)`) en `matxa-tts-ca` | Actualiza D13 | Alineación exacta con `AINA_Hack_2026__Guia_dels_models.html` |
| D58 | Visualización | **Selección de visualizaciones dirigida por el agente + ensamblado determinista en Python:** tras DuckDB, Python calcula esquema + `fets` + muestra (≤ 20 filas) —nunca la tabla cruda entera— y una sola llamada JSON a `alia-40b` rápido (`enable_thinking=False`) produce `text_resposta`, `explicacio`, `frases_veu` y `visualitzacions` (principal + 0–3 alternativas coherentes con `codificacio`, `opcions` y `motiu`). Python valida columnas y aplica solo cálculos exactos (`estadistica`, `mostreig`, `geo`), con fallback determinista a `taula` si falla el JSON | **Sustituye D14** (actualiza D26) | Permite que el agente elija las opciones de visualización coherentes con la pregunta y los datos sin perder exactitud matemática ni romper ECharts/MapLibre/Excel/PDF |
| D59 | Alcance | **Generación de informes PDF solo manual desde el frontend:** se retira la intención `informe` del router de respuestas (`catdecide-1`) y la tarea de pedir informe por voz; este pipeline se centra exclusivamente en generar respuestas visualizables + voz para el frontend | Modifica D52 y flujo de `docs/08` | Reduce ramas del router y enfoca el pipeline agéntico en respuestas interactivas |
| D60 | Equipo | **Gerard asume el desarrollo íntegro del nuevo pipeline agéntico:** `aina/{client,llm,decide}.py`, `aina/prompts/*`, `passos/agent.py`, el ensamblador/validador `domain/visualitzacio.py` y la adaptación de `application/respondre_pregunta.py` + firmas internas en `ports.py`/`models.py` (en coordinación con Aimé). Jose queda liberado de `perfil.py` y las reglas de puntuación (mantiene `estadistica.py`, `mostreig.py` y todo el frontend de gráficos) | Concreta D55 | Un único responsable de punta a punta para el rediseño del pipeline de modelos |
| D61 | Informes | **El informe PDF se dibuja solo con matplotlib (`PdfPages`), sin WeasyPrint ni Jinja2, y pasa a Aimé:** portada con resumen y cifras clave, y una página por consulta con gráfico, tabla, consulta y fuentes. El resumen se compone con los textos ya redactados de cada respuesta, sin llamada nueva al LLM. Gerard cede G7–G8 (`generar_informe.py`, `outbound/informe/`, `http/informes.py` y el frontend del informe) | Sustituye D23 | WeasyPrint necesita GTK/Pango del sistema y en Windows falla (`libgobject-2.0-0`); matplotlib ya está instalado y funciona en el portátil de la demo. Gerard sigue en G10, el camino crítico |
| D62 | Visualización | **Cuando los datos de una pregunta existen a más de un nivel (territorio, sexo, edad), se pregunta al usuario qué niveles quiere ver, y la respuesta trae una vista por nivel (`visualitzacio.per_nivell`):** solo se ofrecen niveles con datos (A18); los niveles más gruesos que la SQL base se calculan con agregación SQL determinista sobre `dim_territori` según las reglas del bloque `nivells`/`mesures` del catálogo, y los más finos con una sola reescritura `A(nr)`. Por voz no se bloquea: se responde al nivel pedido y se mencionan los demás. Diseño en `docs/16` | Vigente | El usuario pedía comarcas y no sabía que había municipios, provincias o el total; generaliza `Geo.alternatiu` a cualquier gráfico sin que el LLM calcule ni invente cifras |
| D63 | Frontend | **Rediseño de la UI para el cliente objetivo de `docs/18`:** ciudadano sin formación en datos (principal) y técnico municipal que prepara informes (secundario), en escritorio y mitad voz, mitad texto. Card en el orden frase → tabla compacta → gráfico → mapa → fuente; SQL y alternativas plegados; `motiu` visible bajo el gráfico; imagen, Excel y PDF en primer plano; tono institucional, cercano y transparente; orbe siempre visible; **tema claro y oscuro con interruptor** | Sustituye a D39 en lo del tema oscuro | Cuestionario A21 contestado por Aimé y Jose; el jurado tiene que ver impacto visual en 3 minutos |
| D64 | Equipo | **Reparto del rediseño (D63) y de los datos de España:** Jose rediseña la UI (tokens, tema oscuro, layout, orbe, composer y card, J15) y recibe de Aimé `DownloadMenu.tsx`. Enric rediseña los gráficos y los mapas (E14) y pasa a ser el dueño de `answer/chartFactory/`, `answer/map/`, `public/geo/` y `textos/mapa.ts` (cedidos por Jose y por Aimé). Aimé investiga los datos del INE y después los ingiere (A19) | Concreta D55 y D63 | Jose ya lleva la web, el estado y la card; Enric tiene sus tareas MVP hechas y ya domina three.js y el rendimiento visual; los datos de España son el siguiente paso del ámbito Espanya |
| D65 | Equipo | **El modo comprobador (`docs/23`) lo implementa entero Aimé (A25–A31)**, con permiso para modificar cualquier fichero del repo (backend, frontend, contrato, prompts y gráficos) en una sola rama, `p17-comprovador/implementacio`, que sale de `fase/i4-visual` y vuelve por PR. El cambio de contrato va en su propio commit. Se avisa en el PR a los dueños de los ficheros tocados | Excepción a la propiedad de ficheros (`docs/12` §1) solo para estas tareas | Una sola persona con todo el contexto evita peticiones cruzadas; el resto del equipo sigue con el rediseño y los fallos de G13 |

## Pendientes

- [ ] **D19:** preguntar a events@eurecat.org por los datasets y la `AINA_API_KEY`.
- [ ] **D20, D22:** confirmar la licencia y validar el `.pbids` en Power BI Desktop.
- [ ] **Voz de matxa:** elegir 1 de las 8.
- [x] **Nombre definitivo** del asistente: VIDA (D03). Falta el del equipo.
- [ ] **Hora de inicio real** del hackathon, para pasar las horas relativas a horas de reloj.
- [ ] **TopoJSON:** descargar del ICGC, simplificar y comprobar que la propiedad `codi` coincide con D32.
