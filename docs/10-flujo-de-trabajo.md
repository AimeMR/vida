# 10 · Flujo de trabajo

## Entorno e IA

- Cada uno usa el editor y la IA que quiera (Antigravity, VS Code, Cursor; Claude, OpenAI/Codex, Gemini). **Las reglas son las mismas para todos y están en `AGENTS.md`** (D53): la de la raíz y la de la carpeta en la que se trabaja.
- Cómo hacer que tu IA las lea:
  - **Claude Code:** lee `CLAUDE.md`, que importa `AGENTS.md`.
  - **Codex / OpenAI:** lee `AGENTS.md` sola.
  - **Gemini (CLI o Antigravity):** dile al empezar «Lee `AGENTS.md` y el `AGENTS.md` de la carpeta en la que vamos a trabajar», o configura `AGENTS.md` como fichero de contexto.
  - **Cualquier otra:** pega `AGENTS.md` al principio de la conversación.
- **Dile a tu IA quién eres** (Aimé, Jose, Gerard o Enric) y la tarea (`P9-2`). Así sabe qué ficheros puede tocar (`docs/12-tareas-por-persona.md`).
- `.claude/` (comandos y subagentes de Claude Code) es opcional; en `.gitignore` está la línea comentada para no subirla.

## Git: ramas por fase (D45, D54)

```
main  ←  fase/<integración>  ←  pNN-<parte>/<tarea>
```

| Fase (rama) | Abierta | Qué entra | Se mergea a `main` |
| --- | --- | --- | --- |
| `fase/i1-esqueleto` | h 0–3 | P1, P2, P8 | h 3 |
| `fase/i2-text` | h 3–9 | P3, P4, P5, P6 | h 9 |
| `fase/i3-veu-informe` | h 9–14 | P9, P14, P12 (Excel) | h 14 |
| `fase/i4-visual` | h 14–18 | P7, P10, P11 | h 18 |
| `fase/i5-mvp` | h 18 → 8:00 | Ajustes, afinado, todo lo MVP que falte | **8:00 · etiqueta `v1.0-mvp`** |
| `fase/i6-extres` | 8:00 → fin | Extras, por prioridad | Antes del pitch · `v1.0-demo` |

- **Nadie hace commit directo a `main`.** Aimé abre la fase siguiente desde `main` justo después de cada integración.
- **Rama de paso** = una tarea: `pNN-<parte>/<tarea>` (`p09-veu/stt`). Sale de la fase abierta y vuelve a ella por PR. **PR a la fase: merge directo, sin pedir permiso**, si `make check` pasa. Una tarea de un solo commit puede ir directa a la fase.
- **PR de fase a `main`:** lo abre Aimé en cada integración y **requiere permiso** (el ok del equipo en el stand-up).
- Si tu rama de paso sigue abierta cuando su fase ya se ha cerrado: `git rebase --onto fase/<nueva> fase/<vieja>` y el PR va a la fase nueva.
- **Cambios de contrato:** rama `contract/<tema>`, solo Aimé o con su ok, commit aparte.
- Commits con el ID de la tarea delante: `P9-2: TTS por frases`.
- No se suben `.env`, `data/raw/`, `*.duckdb`, `*.sqlite`.

## Make (raíz)

| Comando | Qué hace |
| --- | --- |
| `make setup` | `uv sync` en api + `pnpm i` en web |
| `make dev` | API (`:8000`) y web (`:5173`) a la vez |
| `make fakes` | API con `USE_FAKES=true` |
| `make mocks` | Web con `VITE_USE_MOCKS=true` (sin backend) |
| `make ingest` | Descarga, limpia y carga los datos en DuckDB |
| `make types` | `openapi-typescript` → `apps/web/src/api/schema.d.ts` |
| `make contract` | Valida los fixtures contra `openapi.yaml` |
| `make check` | ruff + mypy (api) · tsc --noEmit + ESLint (web) · `make contract` |

## Reparto y plan

- **Plan por partes, corte del MVP y fases:** `docs/11-plan-de-implementacion.md`.
- **Tareas de cada persona, ficheros que puede tocar y orden:** `docs/12-tareas-por-persona.md`.
- **Corte del MVP: 8:00 del 12 de diciembre (D51).**

## Definición de hecho

- `make check` en verde.
- Funciona con fakes/mocks y con los adaptadores reales.
- Si toca el contrato: YAML, fixtures, tipos y pydantic actualizados en el mismo commit.
- Textos visibles en catalán, en `theme/textos.ts` o en los prompts.
- Sin tests (decisión del equipo): la verificación es manual y con `make check`.
- Solo has tocado ficheros tuyos (`docs/12`).
