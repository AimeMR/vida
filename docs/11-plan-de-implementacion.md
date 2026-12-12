# 11 · Pla d'implementació

VIDA es construeix en **16 parts**, cadascuna amb **un únic propietari de punta a punta** (backend, frontend i fixture). Les tasques concretes, els fitxers de cada persona i l'ordre són a [`12-tareas-por-persona.md`](12-tareas-por-persona.md).

- **Tall de l'MVP: 8:00 del 12 de desembre (D51).** Si h 0 = 10:00, el tall és a la h 22. Primer s'acaba i s'integra l'MVP; els extres només quan l'MVP propi ja és a la fase.
- **L'informe PDF és MVP; Power BI és extra (D52).**
- **Hores relatives** a l'inici (h 0). Si canvia l'hora d'inici, es desplaça tot igual.

## Parts

| Part | Propietari | Hores | MVP | Extra |
| --- | --- | --- | --- | --- |
| P1 Plataforma API | Aimé | 0–3 | Tot | — |
| P2 Plataforma web | Jose | 0–3 | Tot (inclou `orbMachine` amb 8 estats, D47) | — |
| P3 Dades | Aimé | 3–6 | Tot | — |
| P4 Pipeline IA i Visualització | Gerard | 0–10, 14–19 | Encaminador 2A/2B (`catdecide-1`), agent SQL esglaonat (`A(nr)→P(r)→A(r)`), post-SQL JSON (`A(nr)`), validador/assemblador `visualitzacio.py`, adaptació de `respondre_pregunta.py` (D56–D60) | — |
| P5 Orquestració base | Aimé | 6–9 | Base `RespondrePregunta`, `fets.py`, Parquet, SQLite, `settings`/`bootstrap` oficial BSC i `cobertura()` al catàleg | — |
| P6 Resposta | Jose | 3–8 | Card, taula, consulta, 4 gràfics base, composer, 4 preguntes genèriques (D49) | — |
| P7 Visualització (càlcul + frontend) | Jose | 8–14 | `estadistica.py`, `mostreig.py`; plantilles `chartFactory` MVP (`barres`, `linia`, `kpi`, `taula`, `piramide`, `histograma`); `VizSwitcher` | 9 tipus restants, PNG/SVG |
| P8 Seguretat | Enric | 0–3 | Guarda SQL, fitxers | Pàgina de bloquejades |
| P9 Veu | Enric | 3–10 | whisper, TTS per frases (`Semaphore(2)`), vad-web, cua d'àudio | Frases pont, «Torna-ho a dir» |
| P10 Orbe (escena) | Enric | 10–16 | Shader amb els 8 estats, `nivellAudio`, rendiment | — |
| P11 Mapes | Aimé | 12–16 | `geo.py` (`geo.capes`), coropleta, extrusió | Calor, comparativa |
| P12 Sortides | Aimé | 9–12 | Excel d'una resposta | Power BI (URL CSV, `.pbids`), Excel de la conversa, Parquet |
| P13 Historial | Aimé | Extra | (el desat ja és a P5) | Llistar, cercar, esborrar |
| P14 Informe PDF | Gerard | 10–14 | **PDF manual des de la card (D52, D59)** | — (retirat l'informe per veu, D59) |
| P15 Demo | Aimé | 18–22 | Assaig general (consultes lliures + cobertura BD + follow-ups), pla B amb fakes, pitch (sense memòria cau hardcodejada) | — |
| P16 Orbe tàctil | Jose | Extra (des de h 15) | — | Deformació gaussiana (D46) |

**En Gerard assumeix el desenvolupament íntegre del nou pipeline agèntic (D60)** —incloent-hi `domain/visualitzacio.py` (validador/assemblador de propostes de l'agent) i l'adaptació del flux a `respondre_pregunta.py`— alliberant en Jose del motor de puntuació heurístic (`perfil.py`). **P11 Mapes continua sent de l'Aimé** i **la transició de l'orbe, d'en Jose**.

## Dependències

```mermaid
flowchart LR
    B["P1 API · P2 Web<br/>h 0–3<br/>desbloquegen tot"] --> P3["P3 Dades · Aimé"]
    B --> P4["P4 IA · Gerard"]
    B --> P8["P8 Seguretat · Enric"]
    B --> P6["P6 Resposta · Jose"]
    B --> P9["P9 Veu · Enric"]
    P3 --> P5["P5 Orquestració · Aimé<br/>h 9"]
    P4 --> P5
    P8 --> P5
    P5 --> P12["P12 Excel · Aimé"]
    P5 --> P14["P14 Informe PDF · Gerard"]
    P6 --> P7["P7 Visualització · Jose"]
    P7 --> P11["P11 Mapes · Aimé"]
    P9 --> P10["P10 Orbe · Enric"]
    P10 --> P16["P16 Orbe tàctil · Jose<br/>(extra)"]
```

P5 és el coll d'ampolla: necessita dades, agent i guarda SQL abans de la h 9. Mentre no hi siguin, tothom treballa contra fakes i mocks.

## Fases i integracions

Branques per fase (D45, D54): `main` ← `fase/<integració>` ← `pNN-<part>/<tasca>`. Regles completes a [`10-flujo-de-trabajo.md`](10-flujo-de-trabajo.md).

| Fase | Hores | Hi entra | Es comprova en fusionar a `main` |
| --- | --- | --- | --- |
| `fase/i1-esqueleto` | 0–3 | P1, P2, P8 | `make fakes` + `make mocks` mostren `resposta_barres.json` per SSE |
| `fase/i2-text` | 3–9 | P3, P4, P5, P6 | Text → encaminador 2A/2B → agent esglaonat → síntesi + visualització coherent + taula + SQL + cobertura BD |
| `fase/i3-veu-informe` | 9–14 | P9, P12, P14 | 3 preguntes per veu seguides (amb follow-up); Excel i PDF manual des de la card |
| `fase/i4-visual` | 14–18 | ~~P7, P10, P11~~ (van arribar amb `i3`) · **proves de punta a punta (G13, G14) i client objectiu (A21)** | Informe E2E amb dues passades, preguntes de la demo triades, brief del redisseny i fallades greus arreglades o amb pla B |
| `fase/i5-mvp` | 18–22 | P4-afinar, P15 i l'MVP que falti | **8:00 · `v1.0-mvp`:** bateria general (dades, follow-ups, `fora_abast`, `sense_dades`), per text i veu, sense hardcodejos |
| `fase/i6-extres` | 22 → pitch | Extres per prioritat | `v1.0-demo` abans del pitch |

**Prioritat dels extres** (perquè la demo sigui tan vistosa com es pugui): 1) orbe tàctil, 2) frases pont, 3) tipus de gràfic restants, 4) calor i comparativa, 5) historial, 6) Power BI, 7) pàgina de bloquejades.

Si una part no arriba a la seva integració, entra a la fase següent i `main` continua amb el seu fake o el seu mock.

**Com ha anat (h 16,5):** `i3` s'integra a la h 16,5 amb el que li toca i també amb el que estava previst per a `i4` (orbe, gràfics assemblats, mapes) i els nivells de D62. `i4` queda per als arranjaments de la bateria real; `i5` continua sent el tall de l'MVP a les 8:00.

**Definició d'`i4` (12 des):** tres línies, detall a `docs/12` §0b. **(1)** En Gerard fa les proves de punta a punta (G13): punts forts i febles, velocitat, qualitat i les preguntes de la demo; si accepta, dissenya també l'assaig (A12 → G14). **(2)** Redisseny de la UI: primer el client objectiu amb el qüestionari de `docs/18` (A21), després en Jose redissenya la UI (J15) i l'Enric els gràfics i els mapes (E14). **(3)** L'Aimé investiga les dades de l'INE i les ingereix (A19). **(4)** L'Aimé implementa el mode comprovador de `docs/23` (✅ fet, A25–A31) (A25–A31, D65). Tot extra; repartiment a D64 i D65.

**Tancament d'`i4` (12 des, PR #78 a `main`):** hi entren G13 i les millores experimentals (`docs/19`, `docs/20`), el redisseny d'en Jose i l'Enric (J15 i E14, amb detalls pendents), les dades d'Espanya de l'INE (A19, fases 2 i 3 pendents), els arranjaments de G13, el mode comprovador complet (A25–A31) i el guió de la demo verificat (`docs/24`). Pendent per a després: assajos de la demo, F8 i F13 de G13, i els detalls de J15 i E14.

**Obertura d'`i5` (12 des):** `fase/i5-mvp` surt de `main` amb tot `i4`. Recull tot el que queda pendent; la llista i els seus propietaris són a `docs/12` §0c.
