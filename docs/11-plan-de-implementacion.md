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
| P4 Cerebro IA | Gerard | 0–9, 14–19 | Triaje, agente SQL, redacción; afinar hasta 6/6 | — |
| P5 Orquestación | Aimé | 6–9 | Todo | — |
| P6 Respuesta | Jose | 3–8 | Card, tabla, consulta, 4 gráficos base, composer, 4 preguntas genéricas (D49) | — |
| P7 Visualización | Jose | 8–14 | Reglas y plantillas de `barres`, `linia`, `kpi`, `taula`, `piramide`, `histograma`; alternativas; estadística | 9 tipos restantes, PNG/SVG |
| P8 Seguridad | Enric | 0–3 | Guarda SQL, ficheros | Página de bloqueadas |
| P9 Voz | Enric | 3–10 | whisper, TTS por frases, vad-web, cola de audio | Frases puente, «Torna-ho a dir» |
| P10 Orbe (escena) | Enric | 10–16 | Shader con los 8 estados, `nivellAudio`, rendimiento | — |
| P11 Mapas | Aimé | 12–16 | `geo.py`, coropleta, extrusión | Calor, comparativa |
| P12 Salidas | Aimé | 9–12 | Excel de una respuesta | Power BI (URL CSV, `.pbids`), Excel de la conversación, Parquet |
| P13 Historial | Aimé | Extra | (el guardado ya está en P5) | Listar, buscar, borrar |
| P14 Informe PDF | Gerard | 9–14 | **PDF desde la card** | Pedirlo por voz |
| P15 Demo | Aimé | 18–22 | Ensayo, caché de preguntas estrella, plan B, pitch | — |
| P16 Orbe táctil | Jose | Extra (desde h 15) | — | Deformación gaussiana (D46) |

**P11 Mapas es de Aimé**, para que Gerard pueda meter el informe PDF en el MVP y afinar el agente. **La transición del orbe es de Jose**, porque vive en sus layouts.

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
| `fase/i2-text` | 3–9 | P3, P4, P5, P6 | Texto → agente real → barras, tabla, SQL y fuente (4/6 preguntas) |
| `fase/i3-veu-informe` | 9–14 | P9, P12, P14 | 3 preguntas por voz seguidas; Excel y PDF desde la card |
| `fase/i4-visual` | 14–18 | P7, P10, P11 | Orbe real con los 8 estados, gráficos MVP, mapa |
| `fase/i5-mvp` | 18–22 | P4-5, P15 y lo MVP que falte | **8:00 · `v1.0-mvp`:** las 6 preguntas estrella, 3 veces, por texto y voz |
| `fase/i6-extres` | 22 → pitch | Extras por prioridad | `v1.0-demo` antes del pitch |

**Prioridad de los extras** (para que la demo sea lo más bonita posible): 1) orbe táctil, 2) frases puente, 3) tipos de gráfico restantes, 4) calor y comparativa, 5) historial, 6) Power BI, 7) informe por voz, 8) página de bloqueadas.

Si una parte no llega a su integración, entra en la siguiente fase y `main` sigue con su fake o su mock.
