# apps/web · Frontend

Reglas para personas e IA en esta carpeta. Las generales están en `/AGENTS.md`. Antes de tocar un fichero, comprueba en `docs/12-tareas-por-persona.md` que es de la persona que te usa.

React 19 + TypeScript strict + Vite. Doc completo: `docs/04-frontend.md`. Gráficos y mapas: `docs/06-visualizacion.md`. Orbe y flujo: `docs/02-arquitectura.md` §4–6.

## Dónde va cada cosa

| Si vas a… | Va en |
| --- | --- |
| Pintar algo o recoger un clic | componente en `app/`, `chat/`, `answer/`, `composer/`, `history/` o `export/` |
| Un primitivo de UI (diálogo, menú, pestañas, tooltip) | `components/ui/` vía `pnpm dlx shadcn@latest add <comp>` |
| Pintar un tipo de `ChartSpec` | `answer/chartFactory/<tipus>.ts` → función pura `(spec: ChartSpec) => EChartsOption` |
| Mapas | `answer/map/MapaCatalunya.tsx` (MapLibre) |
| Orbe | `orb/OrbScene.tsx` y shaders (Enric); deformación táctil en `orb/useOrbTouch.ts` y `orb/shaders/deformacio.glsl` (Jose) |
| Estado compartido, orbe, SSE | `state/store.ts` y `state/orbMachine.ts` (Jose); tu parte en `state/slices/<parte>.ts` |
| Datos REST con caché | hook en `state/queries/<recurso>.ts` (TanStack Query) |
| Hablar con la API | `api/client.ts` (openapi-fetch) / `api/sse.ts` |
| Micro y audio | `voice/` |
| Un texto visible | `theme/textos/<parte>.ts` (catalán), el fichero de tu parte |
| Formatear un número o una fecha | `theme/format.ts` (`Intl` `ca-ES`) |

## Reglas

- Los tipos de la API salen **solo** de `api/schema.d.ts` (generado con `make types`; no se edita). Usa `components["schemas"]["Resposta"]`, etc. Si falta un campo, pide el cambio de contrato a Aimé.
- Ningún componente usa `fetch` ni importa `api/client.ts`: usa acciones del store o hooks de `state/queries/`.
- `chartFactory` **no calcula valores**: traduce. Puede derivar layout (árbol a partir de filas, anchuras de marimekko, % de etiqueta del pastís), nunca agregados nuevos. Sin colores del backend: la paleta sale de `theme/tokens.css`.
- `orb/` lee `estatOrbe` y `nivellAudio` del store (`useVida.getState()` / `subscribe` dentro del bucle de render) y solo emite acciones de puntero. Libera geometrías, materiales y renderer al desmontar.
- Selectores finos: `useVida(s => s.estatOrbe)`.
- Markdown de `text_resposta`: `react-markdown` + `remark-gfm` con `allowedElements={['p','strong','em','ul','ol','li','a','code']}`, sin `rehype-raw`.
- Accesibilidad: sin requisitos formales (D50).
- Orbe: 8 estados (D47) en `state/orbMachine.ts`; `orb/` puede emitir `tocarOrbe` / `alliberarOrbe`. La deformación táctil (D46) va después del MVP.
- Estados especiales (`fora_abast`, `aclariment`, `sense_dades`): 4 preguntas genéricas de `theme/textos/suggeriments.ts` (D49).
- Las descargas de datos son enlaces a la API (`/consultes/{id}/export?format=…`). En el cliente solo se exportan PNG y SVG.
- Con `VITE_USE_MOCKS=true` todo tiene que funcionar sin backend: `api/mocks/` reproduce `events_veu.sse` con retardos.

## Comandos

```bash
pnpm i
pnpm dev                 # :5173
VITE_USE_MOCKS=true pnpm dev
pnpm tsc --noEmit && pnpm eslint .
pnpm openapi-typescript ../../packages/contracts/openapi.yaml -o src/api/schema.d.ts
```
