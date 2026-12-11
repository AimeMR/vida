# VIDA · Reglas para personas e IA

Este fichero vale para cualquier asistente de IA (Claude, OpenAI/Codex, Gemini u otro) y para las personas. No usa funciones propias de ninguna herramienta. Si tu IA no lo carga sola, pégaselo al empezar.

VIDA (Visualització Intel·ligent de Dades Analítiques) es un asistente de datos abiertos de Cataluña que se usa sobre todo con la voz, en catalán (AinaHack 2026, reto 4, Equip 6). Es un monorepo con backend hexagonal en Python y una SPA en React, unidos por un contrato OpenAPI.

## 0. Antes de escribir código

1. **Pregunta quién te usa** (Aimé, Jose, Gerard o Enric) y **qué tarea** (`A6`, `P9-2`…), si no te lo han dicho.
2. Abre `docs/12-tareas-por-persona.md`. Busca la tarea: ahí están la rama, **los ficheros que puedes tocar** y de qué depende.
3. Lee el `AGENTS.md` de la carpeta en la que vas a trabajar (`apps/api/`, `apps/web/`, `packages/contracts/`).
4. Si la tarea pide tocar un fichero que no es de esa persona, **no lo edites**: redacta la petición para el dueño (formato en `docs/12`, §3) y sigue con un fake o un mock.

## 1. Mapa del repo

```
apps/api/            Backend · Python 3.12 + FastAPI, hexagonal        → apps/api/AGENTS.md
apps/web/            Frontend · React 19 + TS + Vite                   → apps/web/AGENTS.md
packages/contracts/  openapi.yaml (FUENTE DE VERDAD) + fixtures        → packages/contracts/AGENTS.md
data/                catalog/*.yaml · scripts/ · (raw/, *.duckdb, *.sqlite: ignorados por git)
docs/                Documentación (empieza por docs/00-indice.md)
```

Documentos clave: `docs/11-plan-de-implementacion.md` (partes, MVP, fases), `docs/12-tareas-por-persona.md` (tareas y propiedad de ficheros), `docs/08-ia-y-agente.md` (pipeline agéntico definitivo), `docs/13-referencia-api-aina.md` (cómo llamar a los modelos de Aina en BSC), `docs/decisiones.md` (D01–D60).

**Orden de autoridad si algo no cuadra:** `packages/contracts/openapi.yaml` > `docs/decisiones.md` > `docs/12` > el resto de `docs/`.

## 2. Reglas que no se rompen

1. **Propiedad de ficheros.** Solo editas ficheros de la persona que te usa (`docs/12`, §1). No reformatees, no renombres y no "arregles de paso" ficheros ajenos.
2. **Contrato primero.** Ningún cambio de forma de la API sin cambiar antes `packages/contracts/openapi.yaml` y los fixtures, y ejecutar `make contract && make types`. Solo se añaden campos opcionales. El contrato solo lo cambia Aimé (rama `contract/…`).
3. **Dependencias hacia dentro.**
   - Backend: `adapters → application → domain`. `domain/` solo importa la librería estándar y pydantic. `application/` no importa adaptadores ni librerías externas. Solo `bootstrap.py` conoce a la vez el núcleo y los adaptadores.
   - Frontend: `presentación → state → api/voice`. Ningún componente usa `fetch` ni importa `api/client.ts`. three.js solo en `orb/`; MapLibre solo en `answer/map/`.
4. **El backend decide y agrega; el frontend pinta (D26, D58).** El agente post-SQL selecciona las visualizaciones coherentes; Python valida columnas y calcula todo número exacto (agregados, `fets`, bins, cuartiles, pirámide, LTTB, capas geo) en `apps/api/src/vida/domain/`. El frontend filtra, ordena y recoloca, nunca recalcula. El LLM nunca inventa números: redacta a partir de `fets` y muestra ≤ 20 filas.
5. **Catalán** para el usuario y el dominio (`Resposta`, `consulta_id`, textos de la UI, prompts, mensajes de error). **Inglés** para piezas técnicas (`XlsxExporter`, `AudioQueue`). **Documentación en español.**
6. **Sin dependencias nuevas** fuera de las listas de `docs/03-backend.md` y `docs/04-frontend.md`. Si hace falta una, para y pregunta.
7. **Secretos:** `AINA_API_KEY` (alias compatible `HELMCODE_API_KEY`) solo en `apps/api/.env`. Nunca en código, en el frontend, en los logs ni en commits. No leas ni muestres ficheros `.env`.
8. **Sin tests** (decisión del equipo). Verifica con `make check` y un recorrido con `make fakes` / `make mocks`. No crees ficheros de test.
9. **Sin autenticación** en la demo. No añadas login ni JWT.
10. **MVP primero** (corte: 8:00 del 12 dic). No empieces una tarea marcada como *Extra* si la persona tiene tareas MVP pendientes.

## 3. Git (ramas por fase)

```
main  ←  fase/<integración>  ←  pNN-<parte>/<tarea>
```

- **Nunca un commit directo a `main`.**
- Cada tarea tiene su rama de paso, con el nombre que da `docs/12` (`p09-veu/stt`). Sale de la fase abierta en ese momento (`fase/i2-text`…) y vuelve a ella por PR.
- **PR a la fase:** se mergea sin pedir permiso si `make check` pasa. Para este flujo tampoco hace falta pedir permiso para commit, push ni abrir el PR.
- **PR a `main`:** lo abre Aimé en cada integración y **necesita permiso**.
- Commits con el ID de la tarea delante: `P9-2: TTS por frases`. Un cambio de contrato va solo en su commit.
- No subas `.env`, `data/raw/`, `*.duckdb`, `*.sqlite`, `apps/api/scratch/`.

Detalle en `docs/10-flujo-de-trabajo.md`.

## 4. Comandos

```bash
make setup      # uv sync (api) + pnpm i (web)
make dev        # api :8000 + web :5173
make fakes      # api con USE_FAKES=true
make mocks      # web con VITE_USE_MOCKS=true (sin backend)
make ingest     # datos abiertos → data/vida.duckdb
make types      # openapi.yaml → apps/web/src/api/schema.d.ts
make contract   # valida los fixtures contra openapi.yaml
make check      # ruff + mypy · tsc + eslint · contract
```

## 5. Al acabar una tarea

- `make check` en verde.
- Funciona con fakes/mocks y, si existe, con lo real.
- Solo has tocado ficheros de la persona que te usa.
- Textos visibles en catalán, en `theme/textos/` o en los prompts.
- Resume en 3 líneas: qué has hecho, qué ficheros, y si queda alguna petición pendiente para otro dueño.

## 6. Decisiones

Están en `docs/decisiones.md`. Si la tarea contradice una decisión, dilo antes de implementar.
