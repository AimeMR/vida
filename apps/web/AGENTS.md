# apps/web · Frontend

Regles per a persones i IA en aquesta carpeta. Les generals són a `/AGENTS.md`. Abans de tocar un fitxer, comprova a `docs/12-tasques-per-persona.md` que és de la persona que et fa servir.

React 19 + TypeScript strict + Vite. Doc complet: `docs/04-frontend.md`. Gràfics i mapes: `docs/06-visualitzacio.md`. Orbe i flux: `docs/02-arquitectura.md` §4–6.

## On va cada cosa

| Si faràs… | Va a |
| --- | --- |
| Pintar alguna cosa o recollir un clic | component a `app/`, `chat/`, `answer/`, `composer/`, `history/` o `export/` |
| Un primitiu de UI (diàleg, menú, pestanyes, tooltip) | `components/ui/` via `pnpm dlx shadcn@latest add <comp>` |
| Pintar un tipus de `ChartSpec` | `answer/chartFactory/<tipus>.ts` → funció pura `(spec: ChartSpec) => EChartsOption` |
| Mapes | `answer/map/MapaCatalunya.tsx` (MapLibre) |
| Orbe | `orb/OrbScene.tsx` i shaders (Enric); deformació tàctil a `orb/useOrbTouch.ts` i `orb/shaders/deformacio.glsl` (Jose) |
| Estat compartit, orbe, SSE | `state/store.ts` i `state/orbMachine.ts` (Jose); la teva part a `state/slices/<part>.ts` |
| Dades REST amb memòria cau | hook a `state/queries/<recurs>.ts` (TanStack Query) |
| Parlar amb l'API | `api/client.ts` (openapi-fetch) / `api/sse.ts` |
| Micro i àudio | `voice/` |
| Un text visible | `theme/textos/<part>.ts` (català), el fitxer de la teva part |
| Formatar un número o una data | `theme/format.ts` (`Intl` `ca-ES`) |

## Regles

- Els tipus de l'API surten **només** d'`api/schema.d.ts` (generat amb `make types`; no s'edita). Fes servir `components["schemas"]["Resposta"]`, etc. Si falta un camp, demana el canvi de contracte a l'Aimé.
- Cap component fa servir `fetch` ni importa `api/client.ts`: utilitza accions del store o hooks de `state/queries/`.
- `chartFactory` **no calcula valors**: tradueix. Pot derivar layout (arbre a partir de files, amplades de marimekko, % d'etiqueta del pastís), mai agregats nous. Sense colors del backend: la paleta surt de `theme/tokens.css`.
- `orb/` llegeix `estatOrbe` i `nivellAudio` del store (`useVida.getState()` / `subscribe` dins el bucle de renderització) i només emet accions de punter. Allibera geometries, materials i renderer en desmuntar.
- Selectors fins: `useVida(s => s.estatOrbe)`.
- Markdown de `text_resposta`: `react-markdown` + `remark-gfm` amb `allowedElements={['p','strong','em','ul','ol','li','a','code']}`, sense `rehype-raw`.
- Accessibilitat: sense requisits formals (D50).
- Orbe: 8 estats (D47) a `state/orbMachine.ts`; `orb/` pot emetre `tocarOrbe` / `alliberarOrbe`. La deformació tàctil (D46) va després de l'MVP.
- Estats especials (`fora_abast`, `aclariment`, `sense_dades`): 4 preguntes genèriques de `theme/textos/suggeriments.ts` (D49).
- Les descàrregues de dades són enllaços a l'API (`/consultes/{id}/export?format=…`). Al client només s'exporten PNG i SVG.
- Amb `VITE_USE_MOCKS=true` tot ha de funcionar sense backend: `api/mocks/` reprodueix `events_veu.sse` amb retards.

## Ordres

```bash
pnpm i
pnpm dev                 # :5173
VITE_USE_MOCKS=true pnpm dev
pnpm tsc --noEmit && pnpm eslint .
pnpm openapi-typescript ../../packages/contracts/openapi.yaml -o src/api/schema.d.ts
```
