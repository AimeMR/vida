# 12 · Tasques per persona i propietat de fitxers

Cada fitxer del repo té **un únic propietari**. Només el seu propietari (o la IA que faci servir el seu propietari) l'edita. Si necessites un canvi en un fitxer que no és teu, el demanes al propietari al xat de l'equip amb el format de la §3. Així 4 persones i 4 IA treballen alhora sense conflictes (D55).

**Tall de l'MVP: 8:00 del 12 de desembre (D51).** Les hores són relatives a l'inici (h 0). Si el hackathon comença a les 10:00, **les 8:00 són la h 22**. Si comença a una altra hora, es desplaça tot igual.

## 0. Estat a la integració `i3` (12 des, 02:30 · h 16,5)

> Foto de `fase/i3-veu-informe` en obrir el PR a `main`. Llegenda de les taules §4–§7: ✅ feta i integrada · 🟡 a mitges · ⬜ pendent. Queden unes **5,5 h** fins al tall (h 22). El detall de la prova real de les h 12,5–14 és a l'historial de git (commit `dc3ecd4`).

**Totes les tasques MVP de l'Aimé, en Gerard i l'Enric estan fetes, i les d'en Jose fins a J14.** Queden l'assaig (A12) i els extres.

### Què entra a `main` amb `i3`

| Part | Estat |
| --- | --- |
| Web: text, card compacta (taula integrada, peu en 2 files), consulta, fonts, `bloquejada`, «només text» per a una xifra | ✅ |
| Orbe 3D amb els 8 estats, batec amb la veu i transició al xat (E7–E9, J10) | ✅ |
| Veu: STT, TTS per frases, `AudioQueue`, frases pont i «Torna-ho a dir» | ✅ |
| Pipeline agèntic (2A/2B, agent SQL esglaonat, síntesi visual, 90 s) amb G10 i la coherència territorial de G11 | ✅ |
| Dades reals (DuckDB), converses desades, Excel/CSV/Parquet, informe PDF | ✅ |
| 16 tipus de gràfic, PNG/SVG, `estadistica.py`, `mostreig.py` | ✅ |
| Mapes de Catalunya (coropleta, extrusió, calor, comparativa), només amb els nivells que tenen dades | ✅ |
| Guarda SQL (amb E12 i E13), guarda de la pregunta, `/seguretat/bloquejades` | ✅ |
| **Nivells i granularitat (D62):** contracte, catàleg, domini i mapa (A20), card i pestanyes (J14), Fase 3b (G12), guarda i frase de veu (E13) | ✅ provat amb DuckDB real i LLM fals; falta provar-ho amb Aina real |
| Validació no determinista del pipeline (`docs/17`) | ✅ especificació |

La integració `i3` porta també el que estava previst per a `i4` (orbe, gràfics assemblats i mapa, `docs/11`): `i4` queda per al que surti de la bateria real.

### Pendent

| Què | Qui | Nota |
| --- | --- | --- |
| **Bateria real** amb Aina (municipi, comarca amb mapa i nivells, evolució, piràmide, follow-up, `fora_abast`, veu) | Aimé | Seguir `docs/17`. Inclou «Població per comarques el 2024» → pregunta de nivells → Comarques + Províncies en dues pestanyes |
| **`make fakes` no dona dades** | Gerard | Amb tots els ports en fake, l'agent SQL acaba en `sense_dades`. Ja passava abans de G12. Importa per al pla B d'A12 |
| **Botó Power BI** a la card | Jose | El va treure el PR #49; encara no ha tornat |
| **A12** · assaig, pla B, prova sense wifi, guió del pitch | Aimé | h 18–22 |
| Extres | — | A13, A14 🟡, A19 · J11, J12 🟡 |

### Passos següents (h 16,5 → h 22)

**Aimé:** PR `i3` → `main` (necessita permís) i obrir `fase/i4-visual` · bateria real · A12 · extres A19, A14, A13.

**Gerard:** arreglar `make fakes` (`passos/agent.py`, `fakes/llm.py`) · donar suport a la bateria amb `docs/17`.

**Jose:** tornar a posar el botó Power BI · extres J12 i J11.

**Enric:** tres preguntes per veu seguides amb respostes reals · h 16–18: vigilar `main` mentre l'Aimé descansa.

## 0b. Fase `i4` · què fa (definida el 12 des)

`i3` ja va portar l'orbe, els gràfics assemblats i el mapa. `i4` té quatre línies de treball, i totes surten de `fase/i4-visual`:

| Línia | Què | Qui | Branca | Prioritat |
| --- | --- | --- | --- | --- |
| **1 · Proves de punta a punta** | Bateria real amb Aina per text i veu: punts forts i febles, velocitat i qualitat. En surt un informe amb les preguntes que funcionen per a la demo (G13). Si en Gerard accepta, també dissenya l'assaig (A12 → G14) | Gerard | `p15-demo/proves-e2e` | **MVP**: va abans que tota la resta |
| **2 · Redisseny** | Client objectiu definit (A21 ✅, `docs/18` §6, D63). En Jose redissenya la UI: tokens, tema fosc, layout, orbe, composer i card (J15). L'Enric redissenya els gràfics i els mapes (E14), amb els tokens de J15 | Jose · Enric | `p02-web/redisseny` (J15) · la d'E14, quan comenci | Extra: no comença fins a tancar o descartar l'MVP de cada persona |
| **3 · Dades de l'INE** | Investigar quines dades de l'INE (i del SEPE) serveixen per a l'àmbit Espanya i després ingerir-les (A19) | Aimé | `p03-datos/espanya` | Extra |
| **4 · Mode comprovador** | Comprovar amb dades una afirmació de l'usuari (`docs/23`, D65): veredicte en Python, contracte opcional, etiqueta a la card i línia de referència (A25–A31). **✅ Fet**: 9/9 amb Aina real, text i veu (`docs/23` §11) | Aimé | `p17-comprovador/implementacio` | Extra |

Les fallades que surtin de G13 les arregla el propietari de cada fitxer, a la seva pròpia branca des de `fase/i4-visual`. G13 només mesura i documenta.

**Es comprova en fusionar `i4` a `main`:** informe G13 amb dues passades, preguntes de la demo triades, brief del redisseny tancat i les fallades greus de G13 arreglades o amb pla B.

**Estat en fusionar a `main` (12 des, PR #78):** informe G13 ✅ · preguntes de la demo ✅ (`docs/24`, verificades amb Aina real; falten els assajos) · brief del redisseny 🟡 (J15: punts (3)–(5); E14: llegenda del mapa 3D) · fallades greus de G13 🟡 (F8 i F13 a mitges; els casos inestables són a «no preguntar» de `docs/24`).

## 0c. Fase `i5` · què fa (oberta el 12 des)

`i4` ja és a `main` (PR #78). Tot el que queda s'implementa a **`fase/i5-mvp`**, que surt de `main`. Cada tasca va a la seva branca de pas (`pNN-…/…`) des de `fase/i5-mvp` i hi torna per PR. En acabar, `fase/i5-mvp` → `main` amb l'etiqueta `v1.0-mvp`.

| # | Què | Qui | Tasca | Prioritat |
| --- | --- | --- | --- | --- |
| 1 | Conversa de respatller amb els passos 1–6 del guió i dos assajos amb cronòmetre (`docs/24` §6–§7) | Aimé (amb l'equip) | A12 | **MVP** |
| 2 | F8 (`edat >= 65` sense sumar) i F13 (`GROUP BY` amb `index_rfdb`) de G13 | Gerard | G13 | **MVP** |
| 3 | Segona mesura després de les correccions R1–R6 de `docs/20` | Gerard | G13 | **MVP** |
| 4 | El text de respatller que encara surt a «Gràfic de barres de la població per comarques el 2024» i el text que confon renda amb habitants al rànquing de renda (`docs/24` §5) | Gerard | G13 | MVP |
| 5 | Punts (3)–(5) del brief del redisseny (card, sortides en primer pla, confiança) | Jose | J15 | MVP |
| 6 | Llegenda d'altura i color i etiquetes del mapa 3D | Enric | E14 | MVP |
| 7 | `apps/web/.vite/` als `ignores` d'eslint (la memòria cau de Vite trenca `eslint .`) | Jose | J15 | MVP |
| 8 | ✅ Fitxer `LICENSE` (Apache-2.0, com diu el README) i `NOTICE` amb el copyright de l'equip | Aimé | A12 | MVP |
| 9 | Dades d'Espanya: renda municipal (fase 2) i atur del SEPE (fase 3) | Aimé | A19 | Extra |
| 10 | Historial (A13), Power BI (A14), deformació tàctil (J11), gràfics restants (J12) | Segons `docs/12` | A13, A14, J11, J12 | Extra |

**Es comprova en fusionar `i5` a `main`:** `make check` en verd, els dos assajos de la demo fets i apuntats a `docs/24` §7, i les preguntes del guió verificades de nou amb Aina real.

## 1. Mapa de propietat

### Backend (`apps/api/src/vida/`)

| Ruta | Propietari | Notes |
| --- | --- | --- |
| `main.py`, `settings.py`, `bootstrap.py` | Aimé | Rate limit (`slowapi`), URL oficial BSC (`AINA_BASE_URL`), `AINA_API_KEY` i injecció d'`AsyncOpenAI` compartit a `AinaDecisio` (D57) |
| `domain/models.py` (contracte), `domain/errors.py`, `domain/fets.py` | Aimé | Models del contracte OpenAPI intactes. **Cessió D60:** en Gerard actualitza la secció de tipus interns d'IA (`TriatgeConsulta`, `NivellSQL`, `SintesiResposta`, `PropostaVisualitzacio`…) |
| `domain/visualitzacio.py` | **Gerard (D60)** | Validador estructural i assemblador determinista de propostes de l'agent → `ChartSpec` + alternatives (invoca `estadistica.py`, `mostreig.py` i `geo.py`; fallback a `taula`) |
| `domain/nivells.py` | Aimé | A20 (D62): nivells disponibles segons el catàleg, quan preguntar i `sql_agregada()` (funcions pures) |
| `domain/granularitat.py` | Gerard | Nou a G11: nivell territorial demanat enfront del del resultat (funció pura) |
| `domain/estadistica.py`, `domain/mostreig.py` | Jose | Càlculs numèrics purs (bins Freedman–Diaconis, quartils, piràmide, LTTB, `top_n`). `domain/perfil.py` queda obsolet (D58) |
| `domain/geo.py` | Aimé | Valida codis Idescat i exposa `construir_geo(resultat, camp_codi, camps_valor) -> Geo \| None` per a l'assemblador d'en Gerard |
| `application/ports.py`, `canal_events.py`, `casos_us.py` | Aimé | **Cessió D60:** en Gerard adapta les signatures internes d'`AgentLLMPort` i `DecisioPort` (i els seus fakes) per al pipeline 2A/2B + escalat + síntesi visual; l'Aimé afegeix `cobertura()` i `esquema_complet()` a `CatalegPort` |
| `application/respondre_pregunta.py` | Aimé / **Gerard (D60)** | Base implementada per l'Aimé; en Gerard l'adapta al pipeline definitiu (Fases 2A/2B, drecera follow-up via `converses.resultat()`, pas d'esquema + `fets` + mostra ≤ 20 files a la Fase 4, timeout 90 s, sense intenció `informe`). **G12 (Aimé, cedida):** la Fase 3b (nivells, D62) |
| `application/passos/agent.py` | Gerard | Agent SQL esglaonat (`A(nr)` 1-shot → `P(r)` → `A(r)`), màx. 4 intents, `GuardaSQL`, barrera 2 `fora_cobertura`, gestió de 0 files (D56) |
| `application/passos/nivells.py` | **Aimé (G12, cedida per en Gerard)** | Fase 3b (D62): nivells que s'ofereixen, SQL per nivell i `per_nivell` |
| `application/passos/veu.py` | Enric | `transcriure()` i `parlar()` (esdeveniments `audio` amb `asyncio.Semaphore(2)` per respectar 60 RPM / 20 concurrents, D57) |
| `application/generar_informe.py` | **Aimé (D61, cedit per en Gerard)** | Activat manualment des del frontend (D59). Genera en segon pla; el frontend sondeja l'estat |
| `application/exportar_dades.py`, `gestionar_converses.py`, `ingerir_dataset.py` | Aimé | |
| `adapters/inbound/http/__init__.py` | Aimé | Registra tots els routers des de P1 |
| `adapters/inbound/http/{salut,consultes,converses,export,fonts,errors,limit,dependencies}.py` | Aimé | `POST /consultes/{id}/comandes` viu a `consultes.py` |
| `adapters/inbound/http/veu.py` | Enric | `POST /consultes/veu` |
| `adapters/inbound/http/audio.py` | Enric | `/audio/*`, `/tts` |
| `adapters/inbound/http/seguretat.py` | Enric | |
| `adapters/inbound/http/informes.py` | **Aimé (D61)** | |
| `adapters/inbound/cli/` | Aimé | |
| `adapters/outbound/aina/client.py`, `llm.py`, `decide.py`, `prompts/` | Gerard | `client.py` és l'`AsyncOpenAI` compartit (també per `decide.py`, D57); `prompts/`: `sql_trivial.md`, `agent_sql.md`, `sintesi_visualitzacio.md`, `aclariment.md`, `resum_informe.md` |
| `adapters/outbound/aina/stt.py`, `tts.py`, `normalitzador.py` | Enric | Importen `client.py`, no l'editen |
| `adapters/outbound/duckdb/`, `export/`, `converses/` | Aimé | `cataleg.py` exposa `cobertura()` i `esquema_complet()` llegint el bloc `cobertura` de `data/catalog/*.yaml` |
| `adapters/outbound/sqlguard/`, `fitxers/` | Enric | |
| `adapters/outbound/informe/` | **Aimé (D61)** | PDF amb matplotlib (`pdf.py`, `grafics.py`), sense WeasyPrint |
| `adapters/outbound/fakes/<puerto>.py` | El propietari del port | En Gerard manté `fakes/llm.py` i `fakes/decide.py` alineats amb les noves signatures |
| `pyproject.toml`, `uv.lock` | Aimé | Totes les dependències s'instal·len a P1 |

### Frontend (`apps/web/`)

| Ruta | Propietari | Notes |
| --- | --- | --- |
| `package.json`, `pnpm-lock.yaml`, `vite.config.ts`, `components.json` | Jose | Totes les llibreries s'instal·len a P2 |
| `src/main.tsx`, `src/app/`, `src/chat/`, `src/composer/`, `src/components/ui/` | Jose | |
| `src/answer/` (llevat d'`answer/map/` i `answer/chartFactory/`) | Jose | |
| `src/answer/chartFactory/` | **Enric (D64)** | Cedit per en Jose per al redisseny dels gràfics (E14). `index.ts` ja registra els 16 tipus des de P2 (els que falten pinten `taula`). J12 queda en pausa o passa a l'Enric |
| `src/answer/map/`, `public/geo/` | **Enric (D64)** | Abans de l'Aimé (A11, A15, A18, A20). En Jose va aportar els mapes d'Espanya i els seus modes (PR #24) |
| `src/export/DownloadMenu.tsx` | **Jose (D64)** | Cedit per l'Aimé per posar imatge, Excel i PDF en primer pla (J15) |
| `src/export/PowerBiMenu.tsx`, `src/history/` | Aimé | Esquelets creats per en Jose a P2 |
| `src/export/InformeDialog.tsx` | **Aimé (D61)** | Esquelet creat per en Jose a P2 |
| `src/orb/OrbScene.tsx`, `src/orb/shaders/orb.vert.glsl`, `orb.frag.glsl` | Enric | `orb.vert.glsl` inclou `deformacio.glsl` |
| `src/orb/useOrbTouch.ts`, `src/orb/shaders/deformacio.glsl` | Jose | Deformació tàctil (D46). A P2 queda com a funció buida |
| `src/voice/` | Enric | |
| `src/api/client.ts`, `src/api/sse.ts`, `src/api/mocks/` | Jose | `sse.ts` només crida accions dels slices |
| `src/api/schema.d.ts` | Ningú | Generat amb `make types` |
| `src/state/store.ts`, `src/state/orbMachine.ts` | Jose | 8 estats (D47) |
| `src/state/slices/{conversa,artefactes,orbe,preferencies}.ts` | Jose | `preferencies`: interruptor clar/fosc (J15) |
| `src/state/slices/veu.ts` | Enric | `preguntarPerVeu`, `onAudio`, `nivellAudio`, veu on/off |
| `src/state/slices/informe.ts` | **Aimé (D61)** | |
| `src/state/queries/{converses,fonts,salut}.ts` | Aimé | TanStack Query |
| `src/state/queries/informes.ts` | **Aimé (D61)** | |
| `src/state/queries/pont.ts` | Enric | |
| `src/theme/tokens.css`, `format.ts`, `textos/comu.ts`, `textos/suggeriments.ts` | Jose | `tokens.css`: tokens nous i tema fosc (J15) |
| `src/theme/textos/veu.ts` | Enric | |
| `src/theme/textos/{export,historial}.ts` | Aimé | |
| `src/theme/textos/mapa.ts` | **Enric (D64)** | |
| `src/theme/textos/informe.ts` | **Aimé (D61)** | |

### Resta

| Ruta | Propietari |
| --- | --- |
| `packages/contracts/` (YAML, fixtures, scripts) | Aimé (els canvis, a `contract/…`) |
| `data/` | Aimé |
| `docs/`, `AGENTS.md`, `CLAUDE.md`, `Makefile`, `.gitignore`, `README.md` | Aimé |
| `docs/19-proves-e2e.md`, `docs/20-proves-e2e-experimentals.md` | **Gerard** (G13 i la seva branca experimental) |
| `docs/24-guio-demo.md` | **Aimé** (A12): guió del pitch |
| `.claude/` | Opcional, de qui la faci servir |

**Excepció (D65):** a les tasques del mode comprovador (A25–A31, branca `p17-comprovador/implementacio`), l'Aimé pot modificar qualsevol fitxer d'aquest mapa. Avisa al PR els propietaris dels fitxers que toqui.

## 2. Esquelet amb buits (el que evita gairebé tots els xocs)

A la h 0–3, **P1 (Aimé) i P2 (Jose) creen tots els fitxers del mapa, també els dels altres**, buits però amb la seva signatura, i els deixen registrats i cablejats: routers a `http/__init__.py`, adaptadors a `bootstrap.py` (en mode fake), slices a `store.ts`, components als seus layouts, els 16 tipus a `chartFactory/index.ts` i `deformacio.glsl` inclòs al shader. A partir de la integració `i1` cadascú **només omple els seus propis fitxers** i ningú no torna a tocar els fitxers compartits.

## 3. Demanar un canvi en un fitxer que no és teu

```
[PETICIÓ] per a: Jose · fitxer: src/state/store.ts
què: afegir l'acció `obrirHistorial()` al slice de conversa
per què: P13-2 (HistoryDrawer) · bloqueja: no (faig servir un botó temporal)
```

El propietari ho fa a la seva pròxima branca de pas. Si bloqueja algú, va primer.

## 4. Aimé · plataforma, dades, mapes, sortides + integració

| # | Hores | Tasca | Branca | Fitxers | Necessita (mentrestant) | Fet quan |
| --- | --- | --- | --- | --- | --- | --- |
| A1 ✅ | 0–1 | P1-1 Esquelet API: dependències, settings, `/salut`, rate limit | `p01-api/esqueleto` | `pyproject.toml`, `main.py`, `settings.py`, `http/salut.py` | — | `make dev-api` respon |
| A2 ✅ | 1–2 | P1-2/3 Models, errors, 11 ports, fakes, `bootstrap.py` i **esquelets de tots els fitxers del backend** (§2) | `p01-api/models-ports-fakes` | `domain/`, `application/`, `adapters/`, `bootstrap.py` | — | `USE_FAKES=true` arrenca i mypy passa |
| A3 ✅ | 2–3 | P1-4 `canal_events`, `POST /consultes`, SSE, `GET /consultes/{id}`, errors | `p01-api/sse` | `canal_events.py`, `http/{consultes,errors}.py` | — | `curl` mostra `events_veu.sse` en ordre |
| — | 3 | **Integració `i1`** (`fase/i1-esqueleto` → `main`; obre `fase/i2-text`) | — | — | — | Demo d'1 min |
| A4 ✅ | 3–5 | P3-1 Ingesta amb Polars + `dim_territori` + vistes `v_*` + catàleg YAML | `p03-datos/ingesta` | `data/`, `cli/`, `ingerir_dataset.py` | — | `make ingest` crea `vida.duckdb` |
| A5 ✅ | 5–6 | P3-3 `ConsultaDadesPort` + `CatalegPort` (`cobertura()`, `esquema_complet()`) + bloc `cobertura` a `data/catalog/*.yaml` + `/fonts` | `p03-datos/cataleg-consulta` | `data/catalog/*.yaml`, `outbound/duckdb/`, `fakes/cataleg.py`, `http/fonts.py` | — | `cobertura()` resumeix temes/anys i `esquema_complet()` cap en ≤ 4k tokens |
| A5b ✅ | 6 | **Suport D57 per a en Gerard:** `settings.py` (`AINA_BASE_URL` oficial BSC + `AINA_API_KEY` amb àlies `HELMCODE_API_KEY`) i `bootstrap.py` (injectar `AsyncOpenAI` compartit a `AinaDecisio`) | `p01-api/bsc-config` | `settings.py`, `bootstrap.py`, `apps/api/.env.example` | — | `AinaDecisio` rep el client OpenAI i apunta a `hackathon-api.applied-intelligence.bsc.es/v1` |
| A6 ✅ | 6–8 | P5-1 `RespondrePregunta` base (text) | `p05-orquestacio/respondre-text` | `respondre_pregunta.py` | Agent (Gerard): fake de `passos/agent.py` | Esdeveniment `resultat` base (en Gerard l'adapta a G6 al pipeline 2A/2B) |
| A7 ✅ | 8–9 | P5-2/3 `fets`, Parquet del resultat (`converses.resultat()`), desat SQLite | `p05-orquestacio/fets-converses` | `domain/fets.py`, `outbound/converses/` | `FitxersPort` (Enric) o el seu fake | Resposta i `Resultat` Parquet desats i recuperables per a follow-up |
| — | 9 | **Integració `i2`** (obre `fase/i3-veu-informe`) | — | — | — | Text de punta a punta amb pipeline 2A/2B + cobertura BD |
| A8 ✅ | 9–11 | P12-1 Excel d'una resposta (taula amb nom + gràfic natiu) | `p12-sortides/xlsx` | `outbound/export/xlsx.py`, `exportar_dades.py`, `http/export.py` | — | S'obre a Excel |
| A9 ✅ | 11–12 | P12-3 `DownloadMenu` (només xlsx) | `p12-sortides/menu` | `export/DownloadMenu.tsx`, `textos/export.ts` | — | Descarrega des de la card |
| A10 ✅ | 12–13 | P11-1 `geo.py`: `construir_geo()` amb codis Idescat i `geo.capes` (cridat des de `visualitzacio.py` d'en Gerard) | `p11-mapes/geo` | `domain/geo.py` | — | Construeix `Geo` vàlid per a comarques/municipis amb 1 o 2 capes |
| A11 ✅ | 13–16 | P11-2 `MapaCatalunya`: coropleta i extrusió | `p11-mapes/coropleta` | `answer/map/`, `public/geo/`, `textos/mapa.ts` | — | Pinta comarques i municipis |
| — | 14 | **Integració `i3`** (obre `fase/i4-visual`) | — | — | — | Veu i informe PDF manual |
| — | 16–18 | Descans | — | — | — | L'Enric vigila `main` |
| — | 18 | **Integració `i4`** (obre `fase/i5-mvp`) | — | — | — | Orbe, gràfics assemblats i mapa |
| A12 🟡 | 18–22 | **🟡 Guió fet** (`docs/24`, esborrany): pitch de 3 min en 8 passos amb pla B per pas, preguntes de reserva i llista de què no preguntar. **✅ Preguntes verificades** amb Aina real (tres passades, `docs/24` §8). **Falta:** la conversa de respatller i dos assajos amb cronòmetre. Ho fa l'Aimé (G14 no va arribar a arrencar). Assaig general de la demo (preguntes lliures, follow-ups, `fora_abast`, `sense_dades`), pla B amb fakes, prova sense wifi, guió del pitch (**sense memòria cau hardcodejada**, D56) | `p15-demo/pitch` | `README.md`, guió | — | Bateria general + controls de cobertura funcionant per text i veu |
| — | 22 (8:00) | **Integració `i5` · `v1.0-mvp`** (obre `fase/i6-extres`) | — | — | — | MVP a `main` |
| A13 ⬜ | Extra | P13 Historial: `/converses` + `HistoryDrawer` | `p13-historial/…` | `http/converses.py`, `gestionar_converses.py`, `history/`, `queries/converses.ts` | — | Cercar i reobrir una conversa |
| A14 🟡 | Extra | Power BI: `dades.csv`, `.pbids`, `PowerBiMenu`; Excel de la conversa; Parquet | `p12-sortides/powerbi` | `outbound/export/`, `http/export.py`, `export/PowerBiMenu.tsx` | — | Power BI connecta per URL |
| A15 ✅ | Extra | Mapes: calor i comparativa | `p11-mapes/comparativa` | `answer/map/` | — | Dues capes sincronitzades |
| A16 ✅ | 12,5–13 | Pistes d'agregació al catàleg per a l'agent: bloc `pistes` als 8 YAML (agrupar per comarca, renda per habitant ponderada, columnes d'any de `v_atur_comarques`, piràmide amb `sexe`, municipi per nom exacte) i secció «Com consultar-la» a `esquema_complet()` | `p03-datos/pistes-cataleg` | `data/catalog/*.yaml`, `domain/models.py` (`TaulaCataleg.pistes`), `outbound/duckdb/cataleg.py` | — | `esquema_complet()` les inclou (~2,7k tokens, ≤ 4k) |
| A17 ✅ | 13–14 | P14-1/2/3 Informe PDF (abans G7–G8, D61): `GenerarInforme` en segon pla (`generant` → `llest`/`error`), PDF amb matplotlib (portada amb resum i xifres clau; una pàgina per consulta amb gràfic, taula, consulta i fonts; paginació automàtica). El frontend (`InformeDialog`, slice, queries, textos) ja hi era | `p14-informe/pdf` | `generar_informe.py`, `outbound/informe/`, `http/informes.py`, frontend de l'informe | — | Descarrega el PDF des de la card |
| A18 ✅ | 14–16 | Mapa segons les dades: **(1)** `MapaCatalunya` ofereix Comarques/Municipis només amb els nivells que porten dades (`geo.nivell` i `geo.alternatiu` si té algun valor; amb un de sol, sense selector) i l'àmbit el decideix `detectarTerritori(geo)` sense selector (Espanya no apareix mentre les dades siguin de Catalunya; les geometries d'en Jose es queden); **(2)** pistes a `v_poblacio_any.yaml`: «només el total de Catalunya» i la SQL per comarques sobre `poblacio_municipis`; **(3)** contracte (PR #38): `Geo.alternatiu` opcional amb l'esquema `GeoNivell` (mateixa forma que `Geo`), fixture `resposta_mapa_comparativa` amb `alternatiu` a nivell municipi | `p11-mapes/nivells-dades` (contracte a `contract/geo-alternatiu`) | `answer/map/MapaCatalunya.tsx`, `data/catalog/v_poblacio_any.yaml`, `packages/contracts/`, `domain/models.py`, `docs/06` | — | Sense botons ni àmbits buits; amb `alternatiu`, tots dos nivells pinten dades |
| A19 🟡 | Extra (i4) | Dades d'Espanya per a l'àmbit Espanya. **✅ Investigació** (`docs/21`). **✅ Fase 1:** contracte `Geo.ambit` + `provincia`/`ccaa` (`contract/geo-espanya`), `ine_padro` i `ine_renda` a la ingesta, taules `dim_territori_espanya`, `poblacio_municipis_espanya`, `renda_provincies_espanya`, `renda_ccaa_espanya` i `geo.py` amb àmbit. **✅ Mapa** amb `nivell: provincia|ccaa` (Enric, PR #64). **✅ Nivells D62 per a Espanya** (`docs/16` §5.5). **✅ Provat amb Aina real** (`docs/22` §5): arreglats amb permís d'en Gerard: SQL solta a `A(nr)`, nivell `ccaa` a `granularitat`, mapa al davant amb províncies/CCAA d'Espanya, missatge de cobertura. **Pendent:** fases 2 (renda municipal) i 3 (atur SEPE). **Primer s'investiga** i es deixa a `docs/21-datos-ine.md`: quines taules serveixen (padró de l'INE per municipi, sexe i edat, API JSON `servicios.ine.es/wstempus/js/ES/DATOS_TABLA/{id}`, taules 33781, 33956, 68065; renda municipal ADRH, operació 353; atur registrat per municipi del SEPE a datos.gob.es), amb anys, nivell més fi, llicència, límits de descàrrega i quines mesures són sumables per a D62. **Després s'ingereix** el que surti recomanat, amb `dim_territori_espanya` (municipi → província → CCAA amb el codi INE de 5 dígits, enfront dels 6 d'Idescat). Fora de Catalunya, província i CCAA en lloc de comarca (les comarques agràries del MAPA són una altra divisió) | `p03-datos/espanya` | `docs/21-datos-ine.md`, `data/scripts/`, `data/catalog/`, `ingerir_dataset.py` | — | `docs/21` amb les taules triades i una crida que funciona; una pregunta per províncies pinta el mapa d'Espanya |
| A20 ✅ | 15–17 | Nivells i granularitat, part de l'Aimé (D62, `docs/16` §4–§5): **✅ (1)** contracte (PR #48): `Aclariment.tipus`/`dimensions`, `DimensioNivells`, `OpcioNivell`, `NovaConsulta.nivells`/`consulta_origen_id`/`preguntar_nivells`, `Visualitzacio.per_nivell`, `VistaNivell`, `Resposta.nivells_disponibles` i els fixtures `resposta_aclariment_nivells.json` i `resposta_per_nivell.json`; **✅ (2)** (PR #51) blocs `nivells`/`mesures` als 7 YAML de dades i `CatalegPort.nivells()`/`mesures()`; **✅ (3)** `domain/nivells.py` (`nivells_disponibles`, `com_calcular`, `cal_preguntar`, `text_pregunta`, `sql_agregada`), `NoAgregable` a `errors.py` i `fets_resum()` a `fets.py`; **✅ (4)** amb `per_nivell`, `MapaCatalunya` deixa el nivell a les pestanyes de J14 (sense el seu selector ni `geo.alternatiu`) | `contract/nivells` → `p05-orquestacio/nivells-cataleg` → `p05-orquestacio/nivells-domini` → `p11-mapes/per-nivell` | `packages/contracts/`, `domain/{models,nivells,fets,errors}.py`, `data/catalog/`, `ports.py`, `outbound/duckdb/cataleg.py`, `fakes/cataleg.py`, `answer/map/` | — | Fixtures vàlids; `sql_agregada` dona províncies i comarques que sumen el total de Catalunya (8.034.743 el 2024) ✅ |
| A21 ✅ | i4 | Client objectiu per al redisseny: repartir el qüestionari de `docs/18` (equip i, si es pot, un mentor), ajuntar les respostes a la §6 i passar a en Jose el brief amb una o dues fitxes de client | `p15-demo/client-objectiu` | `docs/18-cuestionario-cliente-objetivo.md` | — | Brief tancat i acceptat per en Jose (`docs/18` §6, D63) |
| A25 ✅ | Extra (i4) | Contracte del mode comprovador (`docs/23` §6): `NovaConsulta.mode`, `Resposta.comprovacio`, `Comprovacio`; dos fixtures; `make contract && make types`; models pydantic. Commit propi (D65: pot tocar qualsevol fitxer) | `p17-comprovador/implementacio` | `openapi.yaml`, `fixtures/`, `schema.d.ts`, `domain/models.py` | — | `make contract` en verd |
| A26 ✅ | Extra (i4) | `domain/comprovacio.py`: llegir quantitats, veredicte (`docs/23` §4), afirmació → pregunta i `comprovar()` (D65: pot tocar qualsevol fitxer) | `p17-comprovador/implementacio` | `domain/comprovacio.py` | A25 | Els 9 casos de `docs/23` §5 donen el veredicte esperat |
| A27 ✅ | Extra (i4) | Intenció `afirmacio` a la Fase 2A, prompt `extreure_afirmacio.md`, `extreure_afirmacio()` al port amb fake; la verificació de xifres accepta el valor afirmat (D65: pot tocar qualsevol fitxer) | `p17-comprovador/implementacio` | `aina/decide.py`, `aina/llm.py`, `prompts/`, `ports.py`, `fakes/` | A25 | Les 9 frases es detecten i s'extreuen amb Aina real |
| A28 ✅ | Extra (i4) | Branca de comprovació a `RespondrePregunta` (extreure → pregunta → agent → `comprovar`) (D65: pot tocar qualsevol fitxer) | `p17-comprovador/implementacio` | `respondre_pregunta.py` | A26, A27 | Els 9 casos de punta a punta amb fakes i amb Aina real |
| A29 ✅ | Extra (i4) | Etiqueta de veredicte a la card i botó «Comprova-ho» al composer (D65: pot tocar qualsevol fitxer) | `p17-comprovador/implementacio` | `chat/`, `composer/`, `theme/textos/`, `api/mocks/` | A25 | Amb `make mocks`, en clar i en fosc |
| A30 ✅ | Extra (i4) | Línia de referència amb el valor afirmat (barres i KPI) i veredicte al davant a la veu (D65: pot tocar qualsevol fitxer) | `p17-comprovador/implementacio` | `chartFactory/barres.ts`, `KpiView.tsx`, `passos/veu.py` | A25 | La línia apareix amb «Dit: …» |
| A31 ✅ | Extra (i4) | Bateria de `docs/23` §5 amb Aina real, dues passades, text i veu; resultats a `docs/23` §11 (D65: pot tocar qualsevol fitxer) | `p17-comprovador/implementacio` | `docs/23` | A28–A30 | 9/9 correctes totes dues vegades i < 30 s |

## 5. Jose · web base, resposta, gràfics i orbe (estats i deformació)

| # | Hores | Tasca | Branca | Fitxers | Necessita (mentrestant) | Fet quan |
| --- | --- | --- | --- | --- | --- | --- |
| J1 ✅ | 0–1 | P2-1 Vite + React 19 + Tailwind + shadcn + totes les llibreries + `make types` | `p02-web/esqueleto` | `package.json`, `vite.config.ts`, `components.json`, `main.tsx` | — | `make dev-web` |
| J2 ✅ | 1–2 | P2-2 `client.ts`, `sse.ts` (cada esdeveniment crida una acció de slice), mocks | `p02-web/cliente-sse-mocks` | `api/` | — | `make mocks` rep `resultat` |
| J3 ✅ | 2–3 | P2-3/4 `store.ts`, `orbMachine.ts` amb els 8 estats, layouts amb orbe provisional, `theme/` i **esquelets de tots els fitxers del frontend** (§2) | `p02-web/store-layouts` | `state/`, `app/`, `theme/`, esquelets | — | Canvia de layout amb el mock |
| J4 ✅ | 3–5 | P6-1/2 `RespostaCard`, Markdown, `DataTable`, `QueryExplainer`, `FontBadge` | `p06-resposta/card` | `chat/`, `answer/` | — | Pinta `resposta_barres.json` |
| J5 ✅ | 5–7 | P6-3 `VizRenderer` + `chartFactory` de `barres`, `linia`, `kpi`, `taula` | `p06-resposta/grafics-base` | `answer/chartFactory/` | — | 4 tipus pintats |
| J6 ✅ | 7–8 | P6-4 `TextComposer` + estats especials amb 4 preguntes genèriques (D49) | `p06-resposta/composer` | `composer/`, `chat/`, `textos/suggeriments.ts` | — | Pregunta per text contra el mock |
| J7 ✅ | 8–10 | P7-1 `estadistica.py` (bins Freedman–Diaconis, quartils boxplot, piràmide amb `homes` en negatiu) + `mostreig.py` (LTTB i `top_n` + «Altres») *(alliberat de `perfil.py` i regles de puntuació per D58/D60)* | `p07-viz/estadistica-mostreig` | `domain/{estadistica,mostreig}.py` | — | Funcions pures a punt per ser invocades per `visualitzacio.py` (Gerard) |
| J8 ✅ | 10–12 | P7-2 `chartFactory` de `piramide` i `histograma` + ajust de `barres`/`linia`/`kpi`/`taula` amb fixtures reals | `p07-viz/chartfactory-mvp` | `answer/chartFactory/` | — | Tots els tipus MVP pintats sense errors |
| J9 ✅ | 12–13 | P7-3 `VizSwitcher` (principal ↔ alternatives retornades per l'agent, mostrant `motiu` al tooltip) | `p07-viz/switcher` | `answer/VizSwitcher.tsx` | — | Canvia de gràfic coherent |
| J10 ✅ | 13–15 | Transició de l'orbe a l'esquerra amb Motion (estat `transicio_al_xat`) | `p02-web/transicio` | `app/Layout*.tsx`, `state/orbMachine.ts` | `OrbScene` (Enric) o l'orbe provisional | < 600 ms sense salts |
| J11 ⬜ | Extra (des de h 15) | P16 Deformació tàctil gaussiana (D46) | `p16-orbe-tactil/deformacio` | `orb/useOrbTouch.ts`, `orb/shaders/deformacio.glsl` | `OrbScene` (Enric) | S'enfonsa on toques i rebota |
| — | 19–21 | Descans | — | — | — | — |
| J12 🟡 | Extra | Els 9 tipus de gràfic restants al frontend (`chartFactory/<tipus>.ts`, un per branca) | `p07-viz/<tipus>` | `answer/chartFactory/<tipus>.ts` | — | Un fixture per tipus |
| J13 ✅ | Extra | PNG/SVG del gràfic | `p07-viz/export-imatge` | `answer/VizSwitcher.tsx` | — | Descarrega la imatge |
| J14 ✅ | 15–18 | Nivells i granularitat, part d'en Jose (D62, `docs/16` §6): **(1)** `Aclariment.tsx` amb `tipus: nivells`: xips amb casella per dimensió, `demanat` preseleccionat, «Consultar» i «Només el que he demanat»; acció `respondreNivells()` a `conversa.ts`; **(2)** pestanyes de nivell amb `per_nivell` damunt de `VizSwitcher` (`artefactes[id].nivellActiu`) i `DataTable` del nivell actiu; **(3)** mocks amb els dos fixtures nous. Extra: xips «Afegeix nivells», «Recorda-ho en aquesta conversa» i selector «Nivells» del composer | `p06-resposta/nivells` | `chat/Aclariment.tsx`, `answer/`, `state/slices/{conversa,artefactes,preferencies}.ts`, `api/mocks/`, `textos/comu.ts`, `composer/` | A20 (1) (contracte i fixtures) | Recorregut de `docs/16` §9 amb mocks |
| J15 🟡 | Extra (i4) | **🟡 A `i4` (PR #69, branca `p02-web/ui-ux-i4`):** mode fosc amb interruptor, botó Power BI a les respostes, pestanya de gràfics per conversa, icones de tipus a l'historial, orbe i layout; també va redissenyar 6 tipus de `chartFactory/` (barres, barres agrupades, línia, àrea, pastís, piràmide), que des de D64 són de l'Enric. Falta comprovar (3)–(5) contra el brief. Redisseny de la UI segons el brief de `docs/18` §6 (D63, D64): **(1)** tokens nous a `theme/tokens.css` (sobri i institucional, proper, transparent) i tema fosc amb interruptor desat a `preferencies`; **(2)** layout d'escriptori amb l'orbe sempre visible (al xat, a l'esquerra amb una mida digna, D04) i el composer al mateix nivell que el micròfon; **(3)** card en l'ordre frase → taula compacta → gràfic → mapa → font, amb `QueryExplainer` i alternatives plegats («Altres gràfics») i el `motiu` visible sota el gràfic; **(4)** imatge, Excel i PDF en primer pla a la card, CSV i Parquet al menú; **(5)** polir el recorregut «wow» de l'inici: orbe → pregunta per veu → transició → card. Sense canvis de contracte | `p02-web/redisseny` | `theme/tokens.css`, `textos/comu.ts`, `app/`, `composer/`, `components/ui/`, `chat/`, `answer/` (llevat de `chartFactory/` i `map/`), `export/DownloadMenu.tsx`, `state/slices/preferencies.ts` | — | Amb `make mocks`, el recorregut veu → card → descàrrega segueix el brief en clar i en fosc |

## 6. Gerard · Pipeline agèntic complet (D56–D60) i informe PDF manual

> **Càrrega assumida per en Gerard (D60):** implementa de punta a punta el nou pipeline de models (encaminador 2A/2B, agent SQL esglaonat amb doble barrera de cobertura, síntesi/selecció visual JSON a la Fase 4, validador/assemblador `domain/visualitzacio.py` i adaptació de `respondre_pregunta.py` + tipus/ports interns), a més de l'informe PDF manual des de la card. Especificació exacta a [`docs/08-ia-y-agente.md`](08-ia-y-agente.md) i [`docs/13-referencia-api-aina.md`](13-referencia-api-aina.md).

| # | Hores | Tasca | Branca | Fitxers | Necessita (mentrestant) | Fet quan |
| --- | --- | --- | --- | --- | --- | --- |
| G1 ✅ | 0–1.5 | P4-1 Provar els 5 models a `hackathon-api.applied-intelligence.bsc.es/v1` (`apps/api/scratch/`, ignorat per git) + `aina/client.py` (`timeout=45`, `max_retries=1`) | `p04-ia/client` | `aina/client.py` | `AINA_API_KEY` | Latències i streaming verificats als 5 models (vegeu `docs/13`) |
| G2 ✅ | 1.5–2.5 | P4-2 Contractes interns del nou pipeline: nous tipus a `domain/models.py` (`Intencio` sense `informe`, `NivellSQL`, `TriatgeConsulta`, `RespostaSqlDirecta`, `PropostaVisualitzacio`, `SintesiResposta`, `ResultatAgent`), signatures a `ports.py` i actualització de `fakes/{llm,decide}.py` | `p04-ia/contratos-internos` | `domain/models.py` (secció interns), `application/ports.py`, `fakes/{llm,decide}.py` | Avís a l'Aimé (D60) | `make check` i `make fakes` en verd sense tocar `openapi.yaml` |
| G3 ✅ | 2.5–4 | P4-3 `decide.py`: `catdecide-1` via `POST /chat/completions` (`AsyncOpenAI`). **Fase 2A** (`triar`: `intencio` + `nomes_explicacio_previa` amb `cobertura()` a `state`, `confidence >= 0.80` a `dades`, `decided=true` estricte a follow-up, fail-open) i **Fase 2B** (`puntuar_complexitat`: `score` 0/1/2 sobre taules/vistes, fail-open a `estandard`) | `p04-ia/catdecide-2a-2b` | `aina/decide.py` | A5b (`bootstrap.py`) i `cobertura()` d'A5 (o text mock temporal) | Classifica correctament `dades`, `fora_abast`, `ambigua`, drecera follow-up i nivells `0/1/2` |
| — | 3 | **Integració `i1`** | — | — | — | — |
| G4 ✅ | 4–6.5 | P4-4 Agent SQL esglaonat + Barrera 2 de BD acotada: `prompts/sql_trivial.md`, `prompts/agent_sql.md`, `aina/llm.py` (`A(nr)` 1-shot + `P(r)`/`A(r)` amb `stream=True`, reconstrucció de `tool_calls`, control de `finish_reason=="length"` i timeout 45 s) i `application/passos/agent.py` (escalat `A(nr)→P(r)→A(r)`, màx. 4 intents, `GuardaSQL`, tool `declarar_fora_cobertura`, gestió de 0 files amb màx. 1 verificació) | `p04-ia/agent-sql-escalonat` | `aina/llm.py`, `application/passos/agent.py`, `aina/prompts/{sql_trivial,agent_sql}.md` | DuckDB (Aimé) i `GuardaSQL` (Enric) o els seus fakes | Resol consultes trivials/estàndard/complexes, escala en cas de fallada i detecta `fora_cobertura` i 0 files |
| G5 ✅ | 6.5–8 | P4-5 Fase 4 post-SQL + validador/assemblador visual: `prompts/sintesi_visualitzacio.md`, `prompts/aclariment.md`, `llm.sintetitzar_resposta()` (1 crida JSON `A(nr)` amb esquema + `fets` + mostra ≤ 20 files, 1 reintent + fallback determinista) i `domain/visualitzacio.py` (valida columnes/compatibilitat, crida `estadistica.py`/`mostreig.py`/`geo.py`, fallback segur a `taula`) | `p04-ia/sintesi-visualitzacio` | `aina/llm.py`, `aina/prompts/{sintesi_visualitzacio,aclariment}.md`, `domain/visualitzacio.py` | `estadistica.py`/`mostreig.py` (Jose) i `geo.py` (Aimé) — fins aleshores fa servir els seus esquelets + fallback `taula` | Retorna JSON vàlid amb visualitzacions coherents i `ChartSpec`s validats; degrada a `taula` si falla |
| G6 ✅ | 8–9.5 | P4-6 Adaptar `RespondrePregunta` al pipeline definitiu: cablejar Fases 2A → 2B → 3 → 4 → 5, drecera de follow-up recuperant el `Resultat` previ via `converses.resultat()`, enviament de `frases_veu` (i missatges curts d'estats especials) al TTS en paral·lel, pressupost global de 90 s, sense intenció `informe` | `p04-ia/orquestacio-pipeline` | `application/respondre_pregunta.py` | Coordinació amb l'Aimé (D60) | Flux complet per text i follow-up passant `make check` i entregant SSE `resultat` |
| — | 9 | **Integració `i2`** | — | — | — | — |
| G7 → A17 | 9.5–12.5 | P14-1 `GenerarInforme` + PDF manual. **Cedida a l'Aimé (D61)**, vegeu A17 | — | — | — | — |
| G8 → A17 | 12.5–14 | P14-2/3 `/informes` + `InformeDialog`. **Cedida a l'Aimé (D61)**, vegeu A17 | — | — | — | — |
| — | 14 | **Integració `i3`** | — | — | — | — |
| G9 ✅ | 14–19 | P4-7 Afinat integral i bateria general: provar preguntes lliures variades, follow-ups amb/sense nova SQL, casos `fora_abast` (Barrera 1) i `fora_cobertura`/0 files (Barrera 2), llindars de `catdecide-1`, temps reals i qualitat de selecció visual | `p04-ia/afinar` | `aina/prompts/`, `aina/{decide,llm}.py`, `passos/agent.py`, `domain/visualitzacio.py` | `estadistica.py`/`mostreig.py` (Jose) i `geo.py` (Aimé) integrats | Bateria general + controls de cobertura + follow-ups consistents 3 vegades seguides sense hardcodejos |
| G10 ✅ | 12,5–16 | P4-8 Fallades de la prova real (§0), per ordre: **(1)** si tots els intents SQL es bloquegen, retornar `sense_dades`/`fora_cobertura` en lloc de llançar `SqlBloquejada` (avui «Quines dades tens?» acaba en error visible); **(2)** preguntes sobre quines dades hi ha → explicació amb `cobertura()` a la Fase 2A, sense agent SQL; **(3)** agregació per comarca a `agent_sql.md`/`sql_trivial.md` amb exemple (`GROUP BY codi_comarca, comarca` sobre `poblacio_municipis`, `renda_municipis`, `atur_municipis`) i `v_atur_comarques` amb l'any a la columna; **(4)** follow-up: passar a l'agent la pregunta i la SQL anteriors perquè «I a Lleida?» canviï només el municipi; **(5)** piràmide: mantenir `sexe` al `GROUP BY`; **(6)** començar amb `alia-40b` quan hi hagi agregació, «per comarques», rànquing o mapa, per no gastar 50–73 s; **(7)** comprovar que cada xifra de `text_resposta` és a `fets` o a la mostra | `p04-ia/proves-reals` | `aina/prompts/`, `aina/{decide,llm}.py`, `passos/agent.py`, `domain/visualitzacio.py` | A16 (Aimé) ajuda però no bloqueja | Les 14 preguntes de la prova real de §0 bé 2 vegades seguides, cadascuna en < 30 s, sense hardcodejos (D56) |
| G11 ✅ | 14–17 | P4-9 Nivell territorial i mapa (versió reduïda en curs): **✅ (1)** `domain/granularitat.py` pur (`nivell_demanat` sense exigir desglossament en preguntes de recompte, `nivell_resultat` sobre `codi_geo`/`codi_*` i `coherent()` en català); **✅ (2)** `passos/agent.py` (1 reintent amb el motiu de `coherent()` com a feedback a `A(nr)` i `P(r)`/`A(r)`, conservant el resultat previ si falla el reintent) + reforç a `sql_trivial.md`/`agent_sql.md`; **✅ (3 parcial)** `domain/visualitzacio.py`: detecta i respecta el tipus anomenat a la pregunta o `tipus_preferit`, i si ja hi ha `mapa` vàlid el prioritza com a principal en preguntes territorials (sense rànquing top-N) o primera alternativa. **Pendent:** **⬜ (3.2)** forçar `mapa` quan sobreviuen altres gràfics i **(4)** passa a G12 (D62) | `p04-ia/nivell-territorial` | `domain/granularitat.py`, `passos/agent.py`, `domain/visualitzacio.py`, `aina/prompts/{sql_trivial,agent_sql}.md` *(pendent per a (4): `respondre_pregunta.py`, `ports.py`, `aina/llm.py`, `fakes/llm.py`)* | El contracte d'A18 (`Geo.alternatiu`) ja és a i3 | Versió completa: «Població / atur / renda per comarques» amb «Gràfic automàtic» donen `mapa` de 43 comarques i el botó Municipis pinta dades |
| G12 ✅ | 17–19 | **Cedida a l'Aimé.** Nivells i granularitat, part d'en Gerard (D62, `docs/16` §3 i §5.2): Fase 3b a `respondre_pregunta.py` + `passos/nivells.py`: després de la SQL base, decidir amb `cal_preguntar()` si es retorna `aclariment` `tipus: nivells` (sense síntesi); amb `consulta_origen_id`, recuperar SQL i `Resultat`, generar les SQL per nivell (`sql_agregada()` cap amunt; una reescriptura `A(nr)` amb `prompts/reescriure_nivell.md` cap avall), guarda + DuckDB en paral·lel (≤ 10 s), `ensamblar_visualitzacio` per nivell → `per_nivell`, i una sola síntesi amb els `fets` del nivell principal + `fets_resum` de la resta. **Substitueix G11 (4)** | `p04-ia/nivells` | `respondre_pregunta.py`, `passos/nivells.py`, `aina/llm.py`, `aina/prompts/`, `fakes/llm.py` | A20 (contracte i `nivells.py`); G11 (1)–(3) | Les comprovacions de `docs/16` §9 amb l'API real |
| — | 19–21 | Descans | — | — | — | — |
| G13 ✅ | i4 | **✅ Lliurat** `docs/19` (dues passades, 19/37 preguntes segures, fallades F1–F14 amb propietari). **Arreglats i provats amb Aina real:** F1 i F11 (PR #70), F4 (PR #72), F2 (barrera de codis escrits a mà i filtre per nom), F3, F5, F9 i F10 (`p04-ia/fallos-g13`). **Arreglats sense prova real:** F6 (frase de nivells per veu), F7 (Aina caiguda → `MODEL_NO_DISPONIBLE`), F12 (drecera per a «resum-m'ho») i F14 (`A(r)` a 30 s). **Parcials:** F8 (filtra per `edat >= 65` però no suma) i F13 (el model encara fa `GROUP BY` amb `index_rfdb`). Proves de punta a punta amb Aina real, per text i veu, seguint `docs/17` (nivells 1 i 2, banc `E01`–`E30`, oracles `INV-*`). **Mesura:** latència per fase (2A, 2B, SQL, síntesi, primera frase de veu; p50 i p95), intents SQL i escalats, encerts de xifra (contra `fets`), coherència del gràfic i del mapa, follow-ups, nivells (D62), `fora_abast`, `sense_dades` i casos *flaky*. **Lliura** `docs/19-proves-e2e.md` amb: punts forts, punts febles ordenats per gravetat i propietari, taula de velocitat, i tres llistes de preguntes per a la demo (segures, amb risc i a evitar). No arregla codi: obre una petició (§3) al propietari de cada fallada | `p15-demo/proves-e2e` | `docs/19-proves-e2e.md`, `apps/api/scratch/evals/` (ignorat per git) | `make fakes` arreglat ajuda, no bloqueja | Dues passades completes amb l'API real; cada pregunta segura surt bé totes dues vegades i en < 30 s |
| G14 ⏸️ | i4 (si en Gerard accepta) | **Sense arrencar: el guió l'ha fet l'Aimé a A12 (`docs/24`).** En Gerard pot revisar-lo i proposar canvis. Text original: disseny de l'assaig a partir de G13. Guió de la demo (ordre de preguntes, qui parla, temps), pla B (què s'ensenya si Aina cau o va lenta: `make fakes` o conversa desada, **sense memòria cau hardcodejada**, D56), prova sense wifi i moments de risc. L'Aimé fa l'assaig i manté `README.md` | `p15-demo/pitch` | `docs/20-guio-demo.md` | G13 | Un assaig complet cronometrat seguint el guió |

## 7. Enric · seguretat, veu completa i escena de l'orbe

| # | Hores | Tasca | Branca | Fitxers | Necessita (mentrestant) | Fet quan |
| --- | --- | --- | --- | --- | --- | --- |
| E1 ✅ | 0–2 | P8-1 Guarda SQL amb sqlglot (mòdul pur) | `p08-seguretat/guarda-sql` | `outbound/sqlguard/` | — | Bloqueja les 10 SQL de `docs/09` |
| E2 ✅ | 2–3 | P8-3 `FitxersPort` + registre de bloquejades (en memòria) | `p08-seguretat/fitxers` | `outbound/fitxers/`, `sqlguard/bloquejades.py` | — | Desa i serveix un fitxer |
| — | 3 | **Integració `i1`** | — | — | — | — |
| E3 ✅ | 3–5 | P9-1 `stt.py` + `POST /consultes/veu` + `transcriure()` | `p09-veu/stt` | `aina/stt.py`, `http/veu.py`, `passos/veu.py` | `aina/client.py` (Gerard, h 2) | Transcriu un WAV |
| E4 ✅ | 5–7 | P9-2 Normalitzador (sense Markdown, dates `dd/mm` i `dd/mm/aaaa`, números, `%`) + `tts.py` (`voice=str(...)`, `mp3`) + `parlar()` frase a frase amb **`asyncio.Semaphore(2)`** (protegeix 60 RPM / 20 concurrents, D57) + `GET /audio/{id}` | `p09-veu/tts-frases` | `aina/{tts,normalitzador}.py`, `passos/veu.py`, `http/audio.py` | — | Primera frase en < 4 s sense provocar `429` |
| E5 ✅ | 7–8 | P9-3 `useRecorder` amb vad-web → WAV + `preguntarPerVeu()` | `p09-veu/gravacio` | `voice/useRecorder.ts`, `slices/veu.ts` | — | Talla a 1,2 s de silenci |
| E6 ✅ | 8–10 | P9-4 `AudioQueue` + `AnalyserNode` → `nivellAudio` + veu on/off | `p09-veu/cua-audio` | `voice/AudioQueue.ts`, `slices/veu.ts`, `textos/veu.ts` | — | Sona en ordre |
| — | 9 | **Integració `i2`** | — | — | — | — |
| E7 ✅ | 10–13 | P10-1 `OrbScene` + shaders amb els 8 estats d'`orbMachine` | `p10-orbe/shader` | `orb/OrbScene.tsx`, `orb/shaders/orb.{vert,frag}.glsl` | — | Substitueix l'orbe provisional |
| E8 ✅ | 13–14 | P10-2 Reacció a `nivellAudio` a `escoltant` i `parlant` | `p10-orbe/audio` | `orb/` | — | Batega amb la veu |
| — | 14 | **Integració `i3`** (la veu entra a `main`) | — | — | — | 3 preguntes per veu seguides |
| E9 ✅ | 14–16 | P10-4 Rendiment al portàtil de la demo | `p10-orbe/rendiment` | `orb/` | — | Sense frames de més de 33 ms |
| — | 16–18 | Vigila `main` mentre l'Aimé descansa | — | — | — | — |
| E10 ✅ | Extra | Frases pont + «Torna-ho a dir» | `p09-veu/pont` | `http/audio.py`, `aina/tts.py`, `voice/AudioQueue.ts`, `queries/pont.ts` | — | Sona una frase en començar a processar |
| E12 ✅ | 14–15 | Guarda SQL de qualitat a `validar(sql)` (sense canviar el port): **(1)** rebutjar `SELECT *` (també `t.*`) a la consulta exterior; **(2)** rebutjar `LIMIT` < 43 quan hi ha `GROUP BY` per codi territorial i no hi ha `ORDER BY` (subconjunt arbitrari; amb `ORDER BY` és un rànquing i passa). Motiu curt en català, que `agent.py` ja retorna com a feedback. Aquests rebutjos llancen `SqlBloquejada` però **no** s'apunten a `RegistreBloquejades` (no són atacs i no han de sortir a la demo d'E11) | `p08-seguretat/guarda-territori` | `outbound/sqlguard/guarda.py` | — | `SELECT *` rebutjat sense sortir a `/seguretat/bloquejades`; «població per comarques» dona les 43; «les 5 comarques amb més atur» continua passant |
| E13 ✅ | 17–18 | Nivells i granularitat, part de l'Enric (D62, `docs/16` §5.2 i §6.4): **(1)** comprovar que la SQL d'agregació (`WITH base AS (…) SELECT … JOIN dim_territori … GROUP BY ALL`) passa la guarda i no s'apunta a `RegistreBloquejades`; ajustar només si no; **(2)** extra: per veu, última frase «També tinc dades per …» i «i per províncies?» com a follow-up amb `consulta_origen_id` | `p08-seguretat/nivells` | `outbound/sqlguard/`, `passos/veu.py` | A20 (`sql_agregada`) | La SQL d'agregació passa i les 10 SQL de `docs/09` continuen bloquejades |
| E11 ✅ | Extra | `GET /seguretat/bloquejades` + demo de seguretat | `p08-seguretat/bloquejades` | `http/seguretat.py` | — | 2 atacs bloquejats en directe |
| — | 20–22 | Descans | — | — | — | — |
| E14 🟡 | Extra (i4) | **🟡 A `i4` (PR #71, branca `p11-mapes/redisseny-grafics`):** mapa nocturn amb relleu topogràfic per capes, entrada animada, controls de vidre i paral·laxi amb el botó dret. Els 6 gràfics els va redissenyar en Jose a J15; falta (2) llegenda i etiquetes de l'extrusió. Redisseny dels gràfics i els mapes segons el brief de `docs/18` §6 (D63, D64): **(1)** gràfics més impressionants: animació d'entrada, etiquetes de valor, títols plans que repeteixen la pregunta i paleta amb els tokens de J15 en clar i fosc; **(2)** mapa 3D més fàcil d'entendre: llegenda d'altura i color, càmera inicial llegible, etiquetes de les comarques més altes i tooltip amb nom i xifra. Sense canvis de contracte. L'Enric passa a ser el propietari de `chartFactory/` i dels mapes | Per crear quan comenci | `answer/chartFactory/`, `answer/map/`, `public/geo/`, `textos/mapa.ts` | J15 (tokens) o els actuals | Amb `make mocks`, els fixtures de gràfics i mapes segueixen el brief; a l'extrusió es veu quina comarca és la més alta i quant val sense passar el ratolí |

## 8. Regles de convivència

1. **Abans d'editar un fitxer, comprova a §1 que és teu.** Si no ho és, demana el canvi (§3).
2. **Una tasca = una branca de pas** des de la fase oberta (`docs/10`). No treballis mai a la branca d'un altre.
3. **Si et bloqueja una altra part,** fes servir el seu fake o el seu mock i segueix. No escriguis tu la seva part.
4. **Si acabes abans,** segueix amb els teus extres per ordre. Si no te'n queden, pregunta a l'Aimé a qui ajudar: ajudar és revisar, provar o fer una tasca que el propietari et cedeix per escrit (canvia el propietari d'aquests fitxers a §1).
5. **Contracte:** només l'Aimé, a `contract/…`. Si necessites un camp, demana'l.
