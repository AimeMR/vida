# 04 · Frontend (`apps/web`)

SPA en React 19 + TypeScript (strict) + Vite (propietari de cada fitxer: `docs/12-tasques-per-persona.md`), només escriptori (Chrome, Edge, Firefox, Safari), sense SSR. Substitueix la «guia tècnica del frontend» i el «document d'en Jose» en allò que no coincideixin.

## Capes

| Capa | Carpetes | Responsabilitat | Pot importar | No pot importar |
| --- | --- | --- | --- | --- |
| Presentació | `app/` `chat/` `answer/` `composer/` `history/` `export/` `components/ui/` | Pintar i recollir accions | hooks del store, hooks de TanStack Query, `theme/`, tipus del contracte | `api/client.ts` directament, `fetch`, three.js |
| Escena 3D | `orb/` | Orbe amb shader, raycasting i deformació tàctil | store (llegeix `estatOrbe` i `nivellAudio`; emet `tocarOrbe`, `alliberarOrbe`), three.js | `api/`, components de presentació |
| Estat | `state/` | Única font de veritat: Zustand (orbe, SSE, conversa en curs, artefactes, preferències) + hooks de TanStack Query | serveis, tipus | components |
| Serveis | `api/` `voice/` | Backend i APIs del navegador | tipus del contracte, APIs del navegador | estat, components |

> El mapa ja no és a `orb/`: és un component de presentació (`answer/map/`) amb MapLibre.

### Qui fa què amb l'estat

| Eina | Desa | Per què |
| --- | --- | --- |
| **Zustand** `useVida` | `estatOrbe`, `nivellAudio`, `layout` (`inici`/`conversa`), `consultaEnCurs`, missatges de la conversa oberta, `artefactes[consulta_id]` (spec activa, filtres locals, mode de vista), `preferencies` (persistides: `respostaVeu`, `midaFont`) | L'escriu l'SSE i el llegeix three.js fora de React |
| **TanStack Query** | `converses` (llista i cerca), `conversa/{id}`, `fonts`, `salut`, `audio/pont`, `informes/{id}` (polling cada 1 s mentre `generant`) | Memòria cau, reintents i polling sense codi propi |

**Artefacte = consulta.** L'`artifactId` del document d'en Jose és el `consulta_id`. Cada `RespostaCard` llegeix `artefactes[consulta_id]` per saber quina spec és activa (principal o alternativa), quins filtres locals hi ha i si es veu a la bombolla, al panell dret o a pantalla completa.

## Stack

| Àrea | Tecnologia | Notes |
| --- | --- | --- |
| Base | React 19, TypeScript 5 strict, Vite | `pnpm` |
| Estils | Tailwind CSS v4 + shadcn/ui | Tokens de la paleta pastel a `theme/tokens.css` (`@theme`); el mode fosc queda preparat en tokens, però no es dissenya |
| Animació | Motion (`motion/react`) | Orbe del centre a l'esquerra (`layoutId`), entrada de respostes |
| Estat | Zustand (+ `persist` per a preferències) | |
| Xarxa | TanStack Query + `openapi-fetch` | Tipus d'`api/schema.d.ts` (generat) |
| SSE | `EventSource` nadiu a `api/sse.ts` | Reconnexió; si falla 2 vegades, sondeig de `GET /consultes/{id}` |
| Orbe | three.js + GLSL | 8 estats (D47). Deformació tàctil (D46): raycasting del punter → uniforms `uPuntTocat`, `uForca`, `uTemps` a `orb.vert.glsl`; desplaçament gaussià angular, conservació de volum als eixos perpendiculars i retorn elàstic esmorteït. Allibera recursos en desmuntar; si un frame triga més de 33 ms, abaixa el detall |
| Gràfics | Apache ECharts (`echarts/core` amb importació per parts) | `chartFactory` tradueix `ChartSpec` → opció. Sense `echarts-stat` (els bins venen del backend) |
| Mapes | MapLibre GL JS | TopoJSON local (`public/geo/`), convertit amb `topojson-client`; base de l'ICGC només si hi ha xarxa |
| Taula | TanStack Table | Ordenar i filtrar en local |
| Text | `react-markdown` + `remark-gfm` | Elements permesos: `p strong em ul ol li a code`; sense HTML cru |
| SQL | highlight.js (només `sql`) | Pestanya «SQL» |
| Veu | `@ricky0123/vad-web` + Web Audio API | Tall a 1,2 s de silenci; surt WAV 16 kHz mono |
| Format | `Intl.NumberFormat('ca-ES')`, `Intl.DateTimeFormat('ca-ES')` | A `theme/format.ts` |
| Tipografia | `@fontsource/nunito` | Local; funciona sense xarxa |
| Dev | `openapi-typescript`, ESLint, Prettier | `make types`, `make check` |

**No s'afegeixen biblioteques fora d'aquesta llista sense acordar-ho en parella.** ExcelJS, D3, deck.gl i echarts-stat queden fora (D31, D27).

## Estructura de carpetes

```
apps/web/
├─ index.html
├─ vite.config.ts
├─ package.json
├─ components.json                 # shadcn
├─ AGENTS.md                      # regles per a qualsevol IA (CLAUDE.md només l'importa)
├─ public/geo/
│  ├─ comarques.topo.json          # propietat: codi (2 dígits Idescat)
│  └─ municipis.topo.json          # propietat: codi (6 dígits Idescat)
└─ src/
   ├─ main.tsx                     # QueryClientProvider + <App/>
   ├─ app/                         # PRESENTACIÓ · Jose
   │  ├─ App.tsx                   # tria layout segons store.layout
   │  ├─ LayoutInici.tsx
   │  └─ LayoutConversa.tsx
   ├─ chat/                        # ConversaThread, MissatgeUsuari, RespostaCard, Aclariment, ComprovacioBadge (veredicte, docs/23)
   ├─ answer/
   │  ├─ VizRenderer.tsx           # tria ECharts o MapLibre segons spec.tipus
   │  ├─ chartFactory/             # un fitxer per tipus: barres.ts, linia.ts, … (16)
   │  ├─ map/MapaCatalunya.tsx     # coropleta · extrusio · calor · comparativa
   │  ├─ VizSwitcher.tsx           # principal ↔ alternatives (mostra spec.motiu en tooltip)
   │  ├─ DataTable.tsx
   │  ├─ QueryExplainer.tsx        # pestanyes "En paraules" / "SQL"
   │  └─ FontBadge.tsx
   ├─ composer/                    # TextComposer (amb el botó «Comprova-ho»), VizSelector, FontInput
   ├─ history/                     # HistoryDrawer (Aimé, extra)
   ├─ export/                      # DownloadMenu, PowerBiMenu (Aimé) · InformeDialog (Gerard)
   ├─ components/ui/               # generats per shadcn (no s'editen a mà excepte estils)
   ├─ orb/                         # ESCENA 3D · Enric (deformació tàctil: Jose)
   │  ├─ OrbScene.tsx               # Enric: escena, estats, nivellAudio
   │  ├─ useOrbTouch.ts             # Jose: raycasting + deformació (D46, després de l'MVP)
   │  └─ shaders/orb.vert.glsl, orb.frag.glsl (Enric), deformacio.glsl (Jose)
   ├─ state/                       # ESTAT
   │  ├─ store.ts                  # Zustand: combina els slices (Jose)
   │  ├─ orbMachine.ts             # 8 estats i transicions (Jose)
   │  ├─ slices/                   # conversa, artefactes, orbe, preferencies (Jose; `modeComprovar`) · veu (Enric) · informe (Gerard)
   │  └─ queries/                  # converses, fonts, salut (Aimé) · informes (Gerard) · pont (Enric)
   ├─ api/                         # SERVEIS
   │  ├─ schema.d.ts               # generat, no s'edita
   │  ├─ client.ts                 # openapi-fetch + selecció real/mock
   │  ├─ sse.ts
   │  └─ mocks/                    # llegeixen packages/contracts/fixtures
   ├─ voice/                       # SERVEIS · Enric (tot el frontend de veu, D48)
   │  ├─ useRecorder.ts            # vad-web → Blob WAV
   │  └─ AudioQueue.ts             # cua de frases + AnalyserNode
   └─ theme/
      ├─ tokens.css                # paleta pastel
      ├─ textos/                   # textos de la UI en català, un fitxer per part (comu, suggeriments, veu, mapa, export, historial, informe)
      └─ format.ts                 # Intl ca-ES
```

## Recorregut d'una pregunta

1. **Presentació → estat:** `OrbScene` emet `tocarOrbe()` (estat `pressionat_deformat`) i, en deixar anar, `preguntarPerVeu()`.
2. **Estat → serveis:** orbe = `escoltant`; `useRecorder` arrenca vad-web. El nivell del micro arriba a `nivellAudio`.
3. **Serveis:** vad-web talla al cap d'1,2 s de silenci → `POST /consultes/veu` (WAV) amb `client.ts`. Orbe = `processant`; es reprodueix una frase pont (`useFrasesPont`) i s'obre `sse.ts`.
4. **Serveis → estat:** cada esdeveniment SSE és una acció: `transcripcio` pinta la bombolla de l'usuari; `estat` canvia el text de càrrega; `audio` encua la frase a `AudioQueue` (orbe = `parlant` amb la primera).
5. **Estat → presentació:** amb `resultat`, el store afegeix la resposta i crea `artefactes[consulta_id]`. Si és la primera, `layout = conversa` i Motion mou l'orbe a l'esquerra.
6. **`fi`:** tanca l'`EventSource`; quan la cua d'àudio es buida, orbe = `repos`. TanStack Query invalida `converses`.
7. **Presentació:** `RespostaCard` pinta el text, `VizRenderer` + `VizSwitcher`, la taula, `QueryExplainer`, la font i els menús. Les descàrregues de dades són enllaços `download` a l'API; PNG i SVG surten d'`echartsInstance.getDataURL()` o de `map.getCanvas().toDataURL()` (amb `preserveDrawingBuffer: true`).

## Estats especials de la resposta (D49)

A `fora_abast`, `aclariment` i `sense_dades` la card mostra el `text_resposta` i a sota **4 preguntes genèriques** com a botons. En prémer-ne una, s'envia com a pregunta nova.

- Surten d'una llista fixa a `theme/textos/suggeriments.ts`: les preguntes estrella de la demo (`docs/07`). Se'n mostren 4 a l'atzar, sense repetir l'última pregunta.
- A `aclariment`, si el backend envia `aclariment.opcions`, es mostren aquelles en lloc de les genèriques.
- El backend no genera suggeriments: no hi ha suggeriments del catàleg.

## Què es resol al client (sense cridar el backend)

- Ordenar i filtrar la taula i el gràfic actiu (sobre les files ja rebudes).
- Canviar entre principal i alternatives.
- Canviar el mode de mapa (coropleta, extrusió, calor; comparativa només si `geo.capes` en té 2).
- Moure un artefacte entre la bombolla, el panell dret i la pantalla completa.
- Exportar el gràfic o el mapa a PNG o SVG (es manté: `getDataURL`).
- Preferències: veu activada i mida de font (`localStorage`).

**El que no fa el client:** agrupar, calcular bins, quartils o totals nous, ni generar Excel o CSV.

## Variables d'entorn (`apps/web/.env.local`)

| Variable | Exemple | Ús |
| --- | --- | --- |
| `VITE_API_URL` | `http://localhost:8000/api/v1` | Base de l'API |
| `VITE_USE_MOCKS` | `false` | `true` = fixtures del contracte, sense backend |
| `VITE_DEFAULT_VOICE` | `true` | Resposta per veu activada en arrencar |
| `VITE_ICGC_BASEMAP` | `false` | Mapa base de l'ICGC (només amb xarxa) |

## Convencions

- **Noms:** components en PascalCase; hooks amb `use`; els camps del contracte tal qual, en català (`resposta.consulta.explicacio`).
- **Textos:** a `theme/textos/<part>.ts`, en català. Cap text solt a JSX.
- **Store:** selectors fins (`useVida(s => s.estatOrbe)`).
- **API:** només a través d'`api/client.ts` i `state/queries/`. Si falta un camp, es demana el canvi de contracte a l'Aimé.
- **Accessibilitat:** sense requisits formals (D50). Es fan servir els components de shadcn tal com venen.
- **Paleta:** blanc i groc pastel com a principals (D07); els gràfics fan servir l'escala categòrica de `tokens.css`, mai colors al backend.
