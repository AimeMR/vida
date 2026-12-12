# 11 · Plan de implementación

VIDA se construye en **16 partes**, cada una con **un solo dueño de punta a punta** (backend, frontend y fixture). Las tareas concretas, los ficheros de cada persona y el orden están en [`12-tareas-por-persona.md`](12-tareas-por-persona.md).

- **Corte del MVP: 8:00 del 12 de diciembre (D51).** Si h 0 = 10:00, el corte es la h 22. Primero se termina e integra lo MVP; los extras solo cuando el MVP propio está en la fase.
- **El informe PDF es MVP; Power BI es extra (D52).**
- **Horas relativas** al inicio (h 0). Si cambia la hora de inicio, se desplaza todo igual.

## Partes

| Parte | Dueño | Horas | MVP | Extra |
| --- | --- | --- | --- | --- |
| P1 Plataforma API | Aimé | 0–3 | Todo | — |
| P2 Plataforma web | Jose | 0–3 | Todo (incluye `orbMachine` con 8 estados, D47) | — |
| P3 Datos | Aimé | 3–6 | Todo | — |
| P4 Pipeline IA y Visualización | Gerard | 0–10, 14–19 | Router 2A/2B (`catdecide-1`), agente SQL escalonado (`A(nr)→P(r)→A(r)`), post-SQL JSON (`A(nr)`), validador/ensamblador `visualitzacio.py`, adaptación de `respondre_pregunta.py` (D56–D60) | — |
| P5 Orquestación base | Aimé | 6–9 | Base `RespondrePregunta`, `fets.py`, Parquet, SQLite, `settings`/`bootstrap` oficial BSC y `cobertura()` en catálogo | — |
| P6 Respuesta | Jose | 3–8 | Card, tabla, consulta, 4 gráficos base, composer, 4 preguntas genéricas (D49) | — |
| P7 Visualización (cálculo + frontend) | Jose | 8–14 | `estadistica.py`, `mostreig.py`; plantillas `chartFactory` MVP (`barres`, `linia`, `kpi`, `taula`, `piramide`, `histograma`); `VizSwitcher` | 9 tipos restantes, PNG/SVG |
| P8 Seguridad | Enric | 0–3 | Guarda SQL, ficheros | Página de bloqueadas |
| P9 Voz | Enric | 3–10 | whisper, TTS por frases (`Semaphore(2)`), vad-web, cola de audio | Frases puente, «Torna-ho a dir» |
| P10 Orbe (escena) | Enric | 10–16 | Shader con los 8 estados, `nivellAudio`, rendimiento | — |
| P11 Mapas | Aimé | 12–16 | `geo.py` (`geo.capes`), coropleta, extrusión | Calor, comparativa |
| P12 Salidas | Aimé | 9–12 | Excel de una respuesta | Power BI (URL CSV, `.pbids`), Excel de la conversación, Parquet |
| P13 Historial | Aimé | Extra | (el guardado ya está en P5) | Listar, buscar, borrar |
| P14 Informe PDF | Gerard | 10–14 | **PDF manual desde la card (D52, D59)** | — (retirado el informe por voz, D59) |
| P15 Demo | Aimé | 18–22 | Ensayo general (consultas libres + cobertura BD + follow-ups), plan B con fakes, pitch (sin caché hardcodeada) | — |
| P16 Orbe táctil | Jose | Extra (desde h 15) | — | Deformación gaussiana (D46) |

**Gerard asume el desarrollo íntegro del nuevo pipeline agéntico (D60)** —incluyendo `domain/visualitzacio.py` (validador/ensamblador de propuestas del agente) y la adaptación del flujo en `respondre_pregunta.py`— liberando a Jose del motor de puntuación heurístico (`perfil.py`). **P11 Mapas sigue siendo de Aimé** y **la transición del orbe, de Jose**.

## Dependencias

```mermaid
flowchart LR
    B["P1 API · P2 Web<br/>h 0–3<br/>desbloquean todo"] --> P3["P3 Datos · Aimé"]
    B --> P4["P4 IA · Gerard"]
    B --> P8["P8 Seguridad · Enric"]
    B --> P6["P6 Respuesta · Jose"]
    B --> P9["P9 Voz · Enric"]
    P3 --> P5["P5 Orquestación · Aimé<br/>h 9"]
    P4 --> P5
    P8 --> P5
    P5 --> P12["P12 Excel · Aimé"]
    P5 --> P14["P14 Informe PDF · Gerard"]
    P6 --> P7["P7 Visualización · Jose"]
    P7 --> P11["P11 Mapas · Aimé"]
    P9 --> P10["P10 Orbe · Enric"]
    P10 --> P16["P16 Orbe táctil · Jose<br/>(extra)"]
```

P5 es el cuello de botella: necesita datos, agente y guarda SQL antes de la h 9. Mientras no estén, todos trabajan contra fakes y mocks.

## Fases e integraciones

Ramas por fase (D45, D54): `main` ← `fase/<integración>` ← `pNN-<parte>/<tarea>`. Reglas completas en [`10-flujo-de-trabajo.md`](10-flujo-de-trabajo.md).

| Fase | Horas | Entra | Se comprueba al mergear a `main` |
| --- | --- | --- | --- |
| `fase/i1-esqueleto` | 0–3 | P1, P2, P8 | `make fakes` + `make mocks` muestran `resposta_barres.json` por SSE |
| `fase/i2-text` | 3–9 | P3, P4, P5, P6 | Texto → router 2A/2B → agente escalonado → síntesis + visualización coherente + tabla + SQL + cobertura BD |
| `fase/i3-veu-informe` | 9–14 | P9, P12, P14 | 3 preguntas por voz seguidas (con follow-up); Excel y PDF manual desde la card |
| `fase/i4-visual` | 14–18 | ~~P7, P10, P11~~ (llegaron con `i3`) · **pruebas de punta a punta (G13, G14) y cliente objetivo (A21)** | Informe E2E con dos pasadas, preguntas de la demo elegidas, brief del rediseño y fallos graves arreglados o con plan B |
| `fase/i5-mvp` | 18–22 | P4-afinar, P15 y lo MVP que falte | **8:00 · `v1.0-mvp`:** batería general (datos, follow-ups, `fora_abast`, `sense_dades`), por texto y voz, sin hardcodeos |
| `fase/i6-extres` | 22 → pitch | Extras por prioridad | `v1.0-demo` antes del pitch |

**Prioridad de los extras** (para que la demo sea lo más bonita posible): 1) orbe táctil, 2) frases puente, 3) tipos de gráfico restantes, 4) calor y comparativa, 5) historial, 6) Power BI, 7) página de bloqueadas.

Si una parte no llega a su integración, entra en la siguiente fase y `main` sigue con su fake o su mock.

**Cómo ha ido (h 16,5):** `i3` se integra a la h 16,5 con lo suyo y también con lo previsto para `i4` (orbe, gráficos ensamblados, mapas) y los niveles de D62. `i4` queda para los arreglos de la batería real; `i5` sigue siendo el corte del MVP a las 8:00.

**Definición de `i4` (12 dic):** tres líneas, detalle en `docs/12` §0b. **(1)** Gerard hace las pruebas de punta a punta (G13): puntos fuertes y flojos, velocidad, calidad y las preguntas de la demo; si acepta, diseña también el ensayo (A12 → G14). **(2)** Rediseño de la UI: primero el cliente objetivo con el cuestionario de `docs/18` (A21), después Jose rediseña la UI (J15) y Enric los gráficos y los mapas (E14). **(3)** Aimé investiga los datos del INE y los ingiere (A19). **(4)** Aimé implementa el modo comprobador de `docs/23` (✅ hecho, A25–A31) (A25–A31, D65). Todo extra; reparto en D64 y D65.

**Cierre de `i4` (12 dic, PR #78 a `main`):** entran G13 y las mejoras experimentales (`docs/19`, `docs/20`), el rediseño de Jose y Enric (J15 y E14, con detalles pendientes), los datos de España del INE (A19, fases 2 y 3 pendientes), los arreglos de G13, el modo comprobador completo (A25–A31) y el guion de la demo verificado (`docs/24`). Pendiente para después: ensayos de la demo, F8 y F13 de G13, y los detalles de J15 y E14.

**Apertura de `i5` (12 dic):** `fase/i5-mvp` sale de `main` con todo `i4`. Recoge todo lo pendiente; la lista y sus dueños están en `docs/12` §0c.
