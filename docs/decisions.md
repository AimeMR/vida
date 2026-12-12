# Registre de decisions

S'afegeix una fila per cada canvi; no s'esborra mai una fila (si una decisió canvia, es marca com a **Substituïda per Dxx**).

## Producte i arquitectura base

| # | Àmbit | Decisió | Estat |
| --- | --- | --- | --- |
| D01 | Producte | Repte 4: anàlisi de dades amb llenguatge natural en català | Acceptada |
| D02 | Producte | Es fa servir sobretot amb la veu: orbe amb push-to-talk com a pantalla d'inici | Acceptada |
| D03 | Producte | Nom «VIDA» (Visualització Intel·ligent de Dades Analítiques), abans provisional «Xifra» (base 15.5: sense marques de tercers) | Acceptada |
| D04 | Producte | En respondre, l'orbe se'n va a l'esquerra i el centre queda per a la conversa | Acceptada |
| D05 | Producte | Cada consulta es veu en SQL i explicada amb paraules (LLM, amb plantilla de respatller) | Acceptada |
| D06 | Frontend | React + Vite + TS; three.js; ECharts; TanStack Table | Acceptada (versió: D38; mapa: D33; orbe: D46, D47) |
| D07 | Frontend | Paleta pastel amb blanc i groc com a colors principals | Acceptada |
| D08 | Arquitectura | Monorepo: `apps/api`, `apps/web`, `packages/contracts`, `data` | Acceptada |
| D09 | Arquitectura | Primer el contracte: OpenAPI com a font de veritat, tipus generats | Acceptada |
| D10 | Backend | Python 3.12 + FastAPI amb arquitectura hexagonal | Acceptada |
| D11 | Dades | DuckDB en només lectura amb dades obertes precarregades | Acceptada |
| D12 | IA | Agent amb `prelude-9b` + tools; `alia-40b` de respatller | **Ampliada per D56** |
| D13 | IA | Veu amb whisper-large-v3-ca i matxa-tts-ca; triatge amb catdecide-1 | **Actualitzada per D57** |
| D14 | IA | El tipus de gràfic el decideixen regles del domini, no l'LLM | **Substituïda per D58** |
| D15 | API | POST + SSE | Acceptada |
| D16 | Interacció | Push-to-talk, sense paraula d'activació | Acceptada |
| D17 | Seguretat | Mínima i demostrable: guarda SQL, només lectura, rate limit, secret al backend | Acceptada |
| D18 | Equip | Parelles frontend (Jose, Enric) i backend (Gerard, Aimé); l'Aimé integra; trunk-based | Acceptada (trunk-based substituït per D45; repartiment per parts a D55) |
| D19 | Dades | Els datasets els triem nosaltres (Idescat, Dades Obertes) | **Pendent** (confirmar amb Eurecat) |
| D20 | Legal | Llicència Apache-2.0 | Proposada |
| D21 | Export | Excel per resposta i per conversa (taula amb nom, full de consulta i fonts, gràfic natiu); CSV i Parquet | Acceptada |
| D22 | Power BI | Tres nivells: importar .xlsx/.parquet, connector Web a la URL CSV, fitxer .pbids | Proposada |
| D23 | Informes | PDF al servidor (Jinja2 → WeasyPrint, matplotlib) | Substituïda per D61 |
| D24 | Informes | Els números els calcula el domini; l'LLM només redacta el resum | Acceptada |

## Stack

Resum: ChartSpec principal + alternatives des del backend; Tailwind + shadcn/ui, Motion, TanStack Query, MapLibre, vad-web; Polars a la ingesta; TTS per frases i frases pont; Parquet temporal per resultat; SQLite per a converses. Detall a [04](04-frontend.md) i [05](05-contracte-api.md).

## Contracte, visualització i eines

| # | Àmbit | Decisió | Descartat | Motiu |
| --- | --- | --- | --- | --- |
| D25 | Seguretat | **Sense autenticació a la demo.** `Authorization` reservada al contracte | JWT (login, logout, /me) | No aporta a la demo i costa hores; s'afegeix a producció sense trencar el contracte |
| D26 | Visualització | **Model híbrid:** el backend envia un `ChartSpec` semàntic amb dades ja agregades; el frontend el tradueix amb la seva `chartFactory` i pot filtrar i ordenar en local, però no reagrega | Només backend; només frontend | Uneix el «backend decideix» amb la `chartFactory` d'en Jose; taula, gràfic, Excel i PDF quadren |
| D27 | Visualització | Bins d'histograma i quartils de boxplot els calcula el domini; fora `echarts-stat` | Càlcul al client | Conseqüència de D26: el PDF (matplotlib) i l'Excel necessiten els mateixos números |
| D28 | Visualització | Catàleg de **16 tipus**: els 9 del backend + `area`, `pastis`, `bombolla`, `caixa`, `histograma`, `dendrograma`, `marimekko`. Barres verticals i horitzontals són un tipus amb `opcions.orientacio` | 9 o 12 tipus | Ho demana l'equip; assumim més regles i més plantilles |
| D29 | Contracte | Files com a **array d'objectes** | `columnes` + `files` com a arrays | Encaixa directe amb ECharts `dataset`, TanStack Table i els tipus generats |
| D30 | Contracte | Les alternatives arriben **juntes a `resultat`** | Segona fase per SSE o polling | Calcular-les amb regles costa mil·lisegons |
| D31 | Export | **Dades des del backend** (xlsx, csv, parquet, pbids); **imatge al client** (PNG/SVG del gràfic i del mapa). Fora ExcelJS | Tot al client | Power BI necessita la taula amb nom, la URL CSV i l'Excel de la conversa sencera |
| D32 | Mapes | Codis **Idescat**: comarca de 2 dígits, municipi de 6 dígits (amb dígit de control), sempre com a text | INE de 5 dígits | Coincideix amb l'Idescat i la cartografia de l'ICGC |
| D33 | Mapes | MapLibre amb 4 modes: coropleta, extrusió 3D, calor i comparativa (split screen). `geo.capes` amb 1 o 2 capes. three.js només per a l'orbe | Mapa en three.js; deck.gl | Menys codi; comparativa amb dues capes |
| D34 | Veu | Pujada en **WAV 16 kHz mono** (sortida de vad-web); WebM acceptat com a respatller amb ffmpeg | Només WebM/Opus | Sense conversió en el camí normal |
| D35 | Contracte | `text_resposta` en **Markdown limitat** (negretes, cursives, llistes, enllaços; sense taules ni HTML) | GFM complet; text pla | La taula ja va a part; menys risc de renderitzat trencat |
| D36 | Historial | Llistar, cercar (`?cerca=` al servidor), veure, esborrar-ne una o totes; la conversa nova es crea amb `conversa_id: null` | Cerca al client | Ho demana en Jose; SQLite amb `LIKE` normalitzat n'hi ha prou |
| D37 | Contracte | Noms en **català i snake_case** (`conversa_id`, no `conversationId`). `artifactId` = `consulta_id` | Anglès i camelCase | Coherència amb el domini i els docs ja escrits |
| D38 | Frontend | **React 19** | React 18 | Estable i compatible amb tot l'stack |
| D39 | Frontend | Tema **pastel clar** + mida de font (petita/gran) a `localStorage`. Fosc preparat en tokens, no dissenyat | Clar i fosc · **tema fosc substituït per D63** | Focus en la demo |
| D40 | Contracte | `taula` fins a **2.000 files** (abans 500), igual que el sostre per `ChartSpec` | 500 | El client filtra i ordena en local sobre el que rep |
| D41 | Eines | **Substituïda per D53.** La configuració d'agents d'IA del repo és **només de Claude Code** (`CLAUDE.md`, `.claude/`). Res de Gemini ni de l'agent d'Antigravity. Antigravity es fa servir com a editor | `AGENTS.md`, `.agent/` | Decisió de l'equip |
| D42 | Backend | Port núm. 11 `ConversesPort` (SQLite) i cas d'ús `GestionarConverses` | Desar a `canal_events` | L'historial ha de sobreviure a reinicis |
| D43 | Backend | El paquet Python passa a dir-se `vida` (abans `xifra` i `equip6`) | — | Nom del producte |
| D44 | Contracte | `NovaConsulta.resposta_veu: bool` substitueix el `mode: text/voice` | Camp `mode` | Es pot preguntar per veu i demanar la resposta sense veu, i al revés |
| D45 | Equip | **Branques per fase:** sense commits directes a `main`; els passos amb diversos commits van a la seva branca i entren a la branca de fase per PR sense permís; els PR a `main` demanen permís | Trunk-based (D18) | Decisió de l'equip |

## Orbe, veu, UX i abast

| # | Àmbit | Decisió | Substitueix / modifica | Motiu |
| --- | --- | --- | --- | --- |
| D46 | Orbe | Deformació tàctil sobre three.js + GLSL: raycasting del punter, desplaçament gaussià angular al vertex shader, conservació de volum i retorn elàstic esmorteït. `orb/` emet accions a l'store. **La fa en Jose, després de l'MVP** | Amplia D06/D33 | Fa la demo més vistosa |
| D47 | Orbe | Màquina de 8 estats: `repos`, `pressionat_deformat`, `escoltant`, `processant`, `pensant`, `transicio_al_xat`, `parlant`, `error`. El nom proposat `presionad_deformad` es normalitza al català (`pressionat_deformat`) | Substitueix la màquina de 5 estats | Proposta d'en Jose |
| D48 | Veu | L'Enric desenvolupa també el frontend de veu (vad-web, `AudioQueue`). La veu continua a l'MVP; frases pont i «Torna-ho a dir» passen a després de l'MVP | Concreta el propietari de `voice/` | La veu és el centre del producte (D02) |
| D49 | UX | A `fora_abast`, `aclariment` i `sense_dades` es mostren 4 preguntes genèriques fixes del frontend; si arriba `aclariment.opcions`, es fan servir aquelles. El backend no genera suggeriments del catàleg | Modifica el tractament dels estats especials | Més simple i sempre dona una sortida a l'usuari |
| D50 | Accessibilitat | Sense requisits formals d'accessibilitat (contrast, `aria-live`, dreceres) | Retira la convenció d'accessibilitat i la tasca P15-2 | Prioritat de lliurament |
| D51 | Abast | L'MVP ha de ser a `main` a les 8:00 del segon dia com a molt tard. Tota la resta va després (llista actualitzada a D52) | Reordena les prioritats de `docs/01` | Vendre la demo tan bonica i funcional com sigui possible |

## Equip i repartiment

| # | Àmbit | Decisió | Substitueix / modifica | Motiu |
| --- | --- | --- | --- | --- |
| D52 | Abast | **L'informe PDF (des de la card) és requisit mínim de l'MVP. Power BI és un extra:** URL CSV estable, `.pbids` i `PowerBiMenu` van després de l'MVP. L'Excel d'una resposta continua a l'MVP | Modifica D22 i D51 | Requisit del repte; Power BI no és imprescindible per a la demo |
| D53 | Eines | **Regles per a qualsevol IA** (Claude, OpenAI/Codex, Gemini): les regles viuen a `AGENTS.md` (arrel i una per carpeta principal), en Markdown sense sintaxi pròpia de cap eina. `CLAUDE.md` només importa `AGENTS.md`. La configuració de Claude Code (`.claude/`) és opcional i queda comentada a `.gitignore` | Substitueix D41 | Cada membre fa servir una IA diferent |
| D54 | Equip | **Fases = integracions:** `fase/i1-esqueleto`, `fase/i2-text`, `fase/i3-veu-informe`, `fase/i4-visual`, `fase/i5-mvp`, `fase/i6-extres`. Branques de pas `pNN-<part>/<tasca>` contra la fase oberta en aquell moment | Concreta D45 | Uneix el flux de branques amb el pla per parts |
| D55 | Equip | **Propietat exclusiva de fitxers:** cada fitxer o carpeta té un únic propietari (`docs/12-tasques-per-persona.md`). Ni una persona ni la seva IA editen fitxers d'un altre: es demana el canvi al propietari | Amplia D45 | Que no hi hagi conflictes entre 4 persones i 4 IA |

## Pipeline agèntic definitiu (D56–D60)

| # | Àmbit | Decisió | Substitueix / modifica | Motiu |
| --- | --- | --- | --- | --- |
| D56 | IA | **Pipeline agèntic esglaonat amb doble barrera de BD acotada i encaminador en dos passos (2A/2B):** `catdecide-1` a 2A avalua `intencio` (`dades`/`fora_abast`/`ambigua`/`no_ho_diu`) amb resum de cobertura de la BD + `nomes_explicacio_previa` (`noul`, només si hi ha historial); si requereix BD, 2B puntua `complexitat_sql` (`score` 0/1/2) en un `state` net. L'agent SQL arrenca al nivell triat (`0`: `alia-40b` ràpid 1-shot sense tools · `1`: `prelude-9b` amb raonament + tools · `2`: `alia-40b` amb raonament + tools) amb escalat unidireccional cap amunt (`ANR → PR → AR`, màx. 4 intents), `GuardaSQL` obligatòria i detecció explícita de `fora_cobertura` / 0 files → `sense_dades`. Sense memòria cau hardcodejada de preguntes estrella | Amplia D12 | Minimitza latència en consultes simples, evita barrejar decisions dispars a CatDecide, protegeix davant preguntes fora de la BD acotada i manté generalitat real |
| D57 | IA | **Especificació oficial AINA Hack 2026:** URL base `https://hackathon-api.applied-intelligence.bsc.es/v1`, clau `AINA_API_KEY`, `catdecide-1` via `POST /chat/completions` amb l'SDK `AsyncOpenAI` (no `/systemone`), quota d'equip de **60 req/min i 20 concurrents**, `stream=True` obligatori en raonament (timeout 45 s/crida, 90 s globals, evita tall `408`) i concurrència acotada (`Semaphore(2)`) a `matxa-tts-ca` | Actualitza D13 | Alineació exacta amb `AINA_Hack_2026__Guia_dels_models.html` |
| D58 | Visualització | **Selecció de visualitzacions dirigida per l'agent + assemblatge determinista en Python:** després de DuckDB, Python calcula esquema + `fets` + mostra (≤ 20 files) —mai la taula crua sencera— i una sola crida JSON a `alia-40b` ràpid (`enable_thinking=False`) produeix `text_resposta`, `explicacio`, `frases_veu` i `visualitzacions` (principal + 0–3 alternatives coherents amb `codificacio`, `opcions` i `motiu`). Python valida columnes i aplica només càlculs exactes (`estadistica`, `mostreig`, `geo`), amb fallback determinista a `taula` si falla el JSON | **Substitueix D14** (actualitza D26) | Permet que l'agent triï les opcions de visualització coherents amb la pregunta i les dades sense perdre exactitud matemàtica ni trencar ECharts/MapLibre/Excel/PDF |
| D59 | Abast | **Generació d'informes PDF només manual des del frontend:** es retira la intenció `informe` de l'encaminador de respostes (`catdecide-1`) i la tasca de demanar informe per veu; aquest pipeline se centra exclusivament a generar respostes visualitzables + veu per al frontend | Modifica D52 i flux de `docs/08` | Redueix branques de l'encaminador i enfoca el pipeline agèntic en respostes interactives |
| D60 | Equip | **En Gerard assumeix el desenvolupament íntegre del nou pipeline agèntic:** `aina/{client,llm,decide}.py`, `aina/prompts/*`, `passos/agent.py`, l'assemblador/validador `domain/visualitzacio.py` i l'adaptació d'`application/respondre_pregunta.py` + signatures internes a `ports.py`/`models.py` (en coordinació amb l'Aimé). En Jose queda alliberat de `perfil.py` i les regles de puntuació (manté `estadistica.py`, `mostreig.py` i tot el frontend de gràfics) | Concreta D55 | Un únic responsable de punta a punta per al redisseny del pipeline de models |
| D61 | Informes | **L'informe PDF es dibuixa només amb matplotlib (`PdfPages`), sense WeasyPrint ni Jinja2, i passa a l'Aimé:** portada amb resum i xifres clau, i una pàgina per consulta amb gràfic, taula, consulta i fonts. El resum es compon amb els textos ja redactats de cada resposta, sense crida nova a l'LLM. En Gerard cedeix G7–G8 (`generar_informe.py`, `outbound/informe/`, `http/informes.py` i el frontend de l'informe) | Substitueix D23 | WeasyPrint necessita GTK/Pango del sistema i a Windows falla (`libgobject-2.0-0`); matplotlib ja està instal·lat i funciona al portàtil de la demo. En Gerard segueix a G10, el camí crític |
| D62 | Visualització | **Quan les dades d'una pregunta existeixen a més d'un nivell (territori, sexe, edat), es pregunta a l'usuari quins nivells vol veure, i la resposta porta una vista per nivell (`visualitzacio.per_nivell`):** només s'ofereixen nivells amb dades (A18); els nivells més gruixuts que la SQL base es calculen amb agregació SQL determinista sobre `dim_territori` segons les regles del bloc `nivells`/`mesures` del catàleg, i els més fins amb una sola reescriptura `A(nr)`. Per veu no es bloqueja: es respon al nivell demanat i s'esmenten els altres. Disseny a `docs/16` | Vigent | L'usuari demanava comarques i no sabia que hi havia municipis, províncies o el total; generalitza `Geo.alternatiu` a qualsevol gràfic sense que l'LLM calculi ni inventi xifres |
| D63 | Frontend | **Redisseny de la UI per al client objectiu de `docs/18`:** ciutadà sense formació en dades (principal) i tècnic municipal que prepara informes (secundari), en escriptori i meitat veu, meitat text. Card en l'ordre frase → taula compacta → gràfic → mapa → font; SQL i alternatives plegats; `motiu` visible sota el gràfic; imatge, Excel i PDF en primer pla; to institucional, proper i transparent; orbe sempre visible; **tema clar i fosc amb interruptor** | Substitueix D39 pel que fa al tema fosc | Qüestionari A21 contestat per l'Aimé i en Jose; el jurat ha de veure impacte visual en 3 minuts |
| D64 | Equip | **Repartiment del redisseny (D63) i de les dades d'Espanya:** en Jose redissenya la UI (tokens, tema fosc, layout, orbe, composer i card, J15) i rep de l'Aimé `DownloadMenu.tsx`. L'Enric redissenya els gràfics i els mapes (E14) i passa a ser el propietari d'`answer/chartFactory/`, `answer/map/`, `public/geo/` i `textos/mapa.ts` (cedits per en Jose i per l'Aimé). L'Aimé investiga les dades de l'INE i després les ingereix (A19) | Concreta D55 i D63 | En Jose ja porta la web, l'estat i la card; l'Enric té les seves tasques MVP fetes i ja domina three.js i el rendiment visual; les dades d'Espanya són el pas següent de l'àmbit Espanya |
| D65 | Equip | **El mode comprovador (`docs/23`) l'implementa sencer l'Aimé (A25–A31)**, amb permís per modificar qualsevol fitxer del repo (backend, frontend, contracte, prompts i gràfics) en una sola branca, `p17-comprovador/implementacio`, que surt de `fase/i4-visual` i hi torna per PR. El canvi de contracte va al seu propi commit. S'avisa al PR els propietaris dels fitxers tocats | Excepció a la propietat de fitxers (`docs/12` §1) només per a aquestes tasques | Una sola persona amb tot el context evita peticions creuades; la resta de l'equip segueix amb el redisseny i les fallades de G13 |

## Pendents

- [ ] **D19:** preguntar a events@eurecat.org pels datasets i l'`AINA_API_KEY`.
- [ ] **D20, D22:** confirmar la llicència i validar el `.pbids` a Power BI Desktop.
- [ ] **Veu de matxa:** triar 1 de les 8.
- [x] **Nom definitiu** de l'assistent: VIDA (D03). Falta el de l'equip.
- [ ] **Hora d'inici real** del hackathon, per passar les hores relatives a hores de rellotge.
- [ ] **TopoJSON:** descarregar de l'ICGC, simplificar i comprovar que la propietat `codi` coincideix amb D32.
