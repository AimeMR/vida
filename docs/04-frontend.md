# 04 · Frontend (`apps/web`)

SPA en React 19 + TypeScript (strict) + Vite (dueño de cada fichero: `docs/12-tareas-por-persona.md`), solo escritorio (Chrome, Edge, Firefox, Safari), sin SSR. Sustituye a la "guía técnica del frontend" y al "documento de Jose" en lo que no coincidan.

## Capas

| Capa | Carpetas | Responsabilidad | Puede importar | No puede importar |
| --- | --- | --- | --- | --- |
| Presentación | `app/` `chat/` `answer/` `composer/` `history/` `export/` `components/ui/` | Pintar y recoger acciones | hooks del store, hooks de TanStack Query, `theme/`, tipos del contrato | `api/client.ts` directamente, `fetch`, three.js |
| Escena 3D | `orb/` | Orbe con shader, raycasting y deformación táctil | store (lee `estatOrbe` y `nivellAudio`; emite `tocarOrbe`, `alliberarOrbe`), three.js | `api/`, componentes de presentación |
| Estado | `state/` | Única fuente de verdad: Zustand (orbe, SSE, conversación en curso, artefactos, preferencias) + hooks de TanStack Query | servicios, tipos | componentes |
| Servicios | `api/` `voice/` | Backend y APIs del navegador | tipos del contrato, APIs del navegador | estado, componentes |

> El mapa ya no está en `orb/`: es un componente de presentación (`answer/map/`) con MapLibre.

### Quién hace qué con el estado

| Herramienta | Guarda | Por qué |
| --- | --- | --- |
| **Zustand** `useVida` | `estatOrbe`, `nivellAudio`, `layout` (`inici`/`conversa`), `consultaEnCurs`, mensajes de la conversación abierta, `artefactes[consulta_id]` (spec activa, filtros locales, modo de vista), `preferencies` (persistidas: `respostaVeu`, `midaFont`) | Lo escribe el SSE y lo lee three.js fuera de React |
| **TanStack Query** | `converses` (lista y búsqueda), `conversa/{id}`, `fonts`, `salut`, `audio/pont`, `informes/{id}` (polling cada 1 s mientras `generant`) | Caché, reintentos y polling sin código propio |

**Artefacto = consulta.** El `artifactId` del documento de Jose es el `consulta_id`. Cada `RespostaCard` lee `artefactes[consulta_id]` para saber qué spec está activa (principal o alternativa), qué filtros locales hay y si se ve en la burbuja, en el panel derecho o a pantalla completa.

## Stack

| Área | Tecnología | Notas |
| --- | --- | --- |
| Base | React 19, TypeScript 5 strict, Vite | `pnpm` |
| Estilos | Tailwind CSS v4 + shadcn/ui | Tokens de la paleta pastel en `theme/tokens.css` (`@theme`); el modo oscuro queda preparado en tokens, pero no se diseña |
| Animación | Motion (`motion/react`) | Orbe del centro a la izquierda (`layoutId`), entrada de respuestas |
| Estado | Zustand (+ `persist` para preferencias) | |
| Red | TanStack Query + `openapi-fetch` | Tipos de `api/schema.d.ts` (generado) |
| SSE | `EventSource` nativo en `api/sse.ts` | Reconexión; si falla 2 veces, sondeo de `GET /consultes/{id}` |
| Orbe | three.js + GLSL | 8 estados (D47). Deformación táctil (D46): raycasting del puntero → uniforms `uPuntTocat`, `uForca`, `uTemps` en `orb.vert.glsl`; desplazamiento gaussiano angular, conservación de volumen en los ejes perpendiculares y retorno elástico amortiguado. Libera recursos al desmontar; si un frame tarda más de 33 ms, baja el detalle |
| Gráficos | Apache ECharts (`echarts/core` con importación por partes) | `chartFactory` traduce `ChartSpec` → opción. Sin `echarts-stat` (los bins vienen del backend) |
| Mapas | MapLibre GL JS | TopoJSON local (`public/geo/`), convertido con `topojson-client`; base del ICGC solo si hay red |
| Tabla | TanStack Table | Ordenar y filtrar en local |
| Texto | `react-markdown` + `remark-gfm` | Elementos permitidos: `p strong em ul ol li a code`; sin HTML crudo |
| SQL | highlight.js (solo `sql`) | Pestaña "SQL" |
| Voz | `@ricky0123/vad-web` + Web Audio API | Corte a 1,2 s de silencio; sale WAV 16 kHz mono |
| Formato | `Intl.NumberFormat('ca-ES')`, `Intl.DateTimeFormat('ca-ES')` | En `theme/format.ts` |
| Tipografía | `@fontsource/nunito` | Local; funciona sin red |
| Dev | `openapi-typescript`, ESLint, Prettier | `make types`, `make check` |

**No se añaden librerías fuera de esta lista sin acordarlo en pareja.** ExcelJS, D3, deck.gl y echarts-stat quedan fuera (D31, D27).

## Estructura de carpetas

```
apps/web/
├─ index.html
├─ vite.config.ts
├─ package.json
├─ components.json                 # shadcn
├─ AGENTS.md                      # reglas para cualquier IA (CLAUDE.md solo lo importa)
├─ public/geo/
│  ├─ comarques.topo.json          # propiedad: codi (2 dígitos Idescat)
│  └─ municipis.topo.json          # propiedad: codi (6 dígitos Idescat)
└─ src/
   ├─ main.tsx                     # QueryClientProvider + <App/>
   ├─ app/                         # PRESENTACIÓN · Jose
   │  ├─ App.tsx                   # elige layout según store.layout
   │  ├─ LayoutInici.tsx
   │  └─ LayoutConversa.tsx
   ├─ chat/                        # ConversaThread, MissatgeUsuari, RespostaCard, Aclariment, ComprovacioBadge (veredicto, docs/23)
   ├─ answer/
   │  ├─ VizRenderer.tsx           # elige ECharts o MapLibre según spec.tipus
   │  ├─ chartFactory/             # un fichero por tipo: barres.ts, linia.ts, … (16)
   │  ├─ map/MapaCatalunya.tsx     # coropleta · extrusio · calor · comparativa
   │  ├─ VizSwitcher.tsx           # principal ↔ alternativas (muestra spec.motiu en tooltip)
   │  ├─ DataTable.tsx
   │  ├─ QueryExplainer.tsx        # pestañas "En paraules" / "SQL"
   │  └─ FontBadge.tsx
   ├─ composer/                    # TextComposer (con el botón «Comprova-ho»), VizSelector, FontInput
   ├─ history/                     # HistoryDrawer (Aimé, extra)
   ├─ export/                      # DownloadMenu, PowerBiMenu (Aimé) · InformeDialog (Gerard)
   ├─ components/ui/               # generados por shadcn (no se editan a mano salvo estilos)
   ├─ orb/                         # ESCENA 3D · Enric (deformación táctil: Jose)
   │  ├─ OrbScene.tsx               # Enric: escena, estados, nivellAudio
   │  ├─ useOrbTouch.ts             # Jose: raycasting + deformación (D46, después del MVP)
   │  └─ shaders/orb.vert.glsl, orb.frag.glsl (Enric), deformacio.glsl (Jose)
   ├─ state/                       # ESTADO
   │  ├─ store.ts                  # Zustand: combina los slices (Jose)
   │  ├─ orbMachine.ts             # 8 estados y transiciones (Jose)
   │  ├─ slices/                   # conversa, artefactes, orbe, preferencies (Jose; `modeComprovar`) · veu (Enric) · informe (Gerard)
   │  └─ queries/                  # converses, fonts, salut (Aimé) · informes (Gerard) · pont (Enric)
   ├─ api/                         # SERVICIOS
   │  ├─ schema.d.ts               # generado, no se edita
   │  ├─ client.ts                 # openapi-fetch + selección real/mock
   │  ├─ sse.ts
   │  └─ mocks/                    # leen packages/contracts/fixtures
   ├─ voice/                       # SERVICIOS · Enric (todo el frontend de voz, D48)
   │  ├─ useRecorder.ts            # vad-web → Blob WAV
   │  └─ AudioQueue.ts             # cola de frases + AnalyserNode
   └─ theme/
      ├─ tokens.css                # paleta pastel
      ├─ textos/                   # textos de la UI en catalán, un fichero por parte (comu, suggeriments, veu, mapa, export, historial, informe)
      └─ format.ts                 # Intl ca-ES
```

## Recorrido de una pregunta

1. **Presentación → estado:** `OrbScene` emite `tocarOrbe()` (estado `pressionat_deformat`) y, al soltar, `preguntarPerVeu()`.
2. **Estado → servicios:** orbe = `escoltant`; `useRecorder` arranca vad-web. El nivel del micro llega a `nivellAudio`.
3. **Servicios:** vad-web corta tras 1,2 s de silencio → `POST /consultes/veu` (WAV) con `client.ts`. Orbe = `processant`; se reproduce una frase puente (`useFrasesPont`) y se abre `sse.ts`.
4. **Servicios → estado:** cada evento SSE es una acción: `transcripcio` pinta la burbuja del usuario; `estat` cambia el texto de carga; `audio` encola la frase en `AudioQueue` (orbe = `parlant` con la primera).
5. **Estado → presentación:** con `resultat`, el store añade la respuesta y crea `artefactes[consulta_id]`. Si es la primera, `layout = conversa` y Motion mueve el orbe a la izquierda.
6. **`fi`:** cierra el `EventSource`; cuando la cola de audio se vacía, orbe = `repos`. TanStack Query invalida `converses`.
7. **Presentación:** `RespostaCard` pinta el texto, `VizRenderer` + `VizSwitcher`, la tabla, `QueryExplainer`, la fuente y los menús. Las descargas de datos son enlaces `download` a la API; PNG y SVG salen de `echartsInstance.getDataURL()` o de `map.getCanvas().toDataURL()` (con `preserveDrawingBuffer: true`).

## Estados especiales de la respuesta (D49)

En `fora_abast`, `aclariment` y `sense_dades` la card muestra el `text_resposta` y debajo **4 preguntas genéricas** como botones. Al pulsar una, se envía como pregunta nueva.

- Salen de una lista fija en `theme/textos/suggeriments.ts`: las preguntas estrella de la demo (`docs/07`). Se muestran 4 al azar, sin repetir la última pregunta.
- En `aclariment`, si el backend envía `aclariment.opcions`, se muestran esas en lugar de las genéricas.
- El backend no genera sugerencias: no hay sugerencias del catálogo.

## Qué se resuelve en el cliente (sin llamar al backend)

- Ordenar y filtrar la tabla y el gráfico activo (sobre las filas ya recibidas).
- Cambiar entre principal y alternativas.
- Cambiar el modo de mapa (coropleta, extrusión, calor; comparativa solo si `geo.capes` tiene 2).
- Mover un artefacto entre la burbuja, el panel derecho y la pantalla completa.
- Exportar el gráfico o el mapa a PNG o SVG (se mantiene: `getDataURL`).
- Preferencias: voz activada y tamaño de fuente (`localStorage`).

**Lo que no hace el cliente:** agrupar, calcular bins, cuartiles o totales nuevos, ni generar Excel o CSV.

## Variables de entorno (`apps/web/.env.local`)

| Variable | Ejemplo | Uso |
| --- | --- | --- |
| `VITE_API_URL` | `http://localhost:8000/api/v1` | Base de la API |
| `VITE_USE_MOCKS` | `false` | `true` = fixtures del contrato, sin backend |
| `VITE_DEFAULT_VOICE` | `true` | Respuesta por voz activada al arrancar |
| `VITE_ICGC_BASEMAP` | `false` | Mapa base del ICGC (solo con red) |

## Convenciones

- **Nombres:** componentes en PascalCase; hooks con `use`; los campos del contrato tal cual, en catalán (`resposta.consulta.explicacio`).
- **Textos:** en `theme/textos/<parte>.ts`, en catalán. Nada de texto suelto en JSX.
- **Store:** selectores finos (`useVida(s => s.estatOrbe)`).
- **API:** solo a través de `api/client.ts` y `state/queries/`. Si falta un campo, se pide el cambio de contrato a Aimé.
- **Accesibilidad:** sin requisitos formales (D50). Se usan los componentes de shadcn tal cual vienen.
- **Paleta:** blanco y amarillo pastel como principales (D07); los gráficos usan la escala categórica de `tokens.css`, nunca colores en el backend.
