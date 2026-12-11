# VIDA · Visualització Intel·ligent de Dades Analítiques

Asistente de datos abiertos de Cataluña que se usa sobre todo con la voz, en catalán. AinaHack 2026 · reto 4 · Equip 6 (Aimé, Gerard, Jose, Enric).

Le preguntas por voz o por texto y responde con voz, texto, un gráfico (con alternativas), la tabla, la consulta en palabras y en SQL, la fuente, descarga para Excel o Power BI e informe en PDF. Funciona con los modelos de Aina (prelude-9b, alia-40b, whisper-ca, matxa-tts, catdecide).

## Arranque

```bash
cp apps/api/.env.example apps/api/.env          # añade HELMCODE_API_KEY
cp apps/web/.env.example apps/web/.env.local
make setup
make ingest      # datos abiertos → DuckDB
make dev         # http://localhost:5173
```

Sin clave ni backend: `make fakes` (API con fakes) o `make mocks` (web con fixtures).

**Requisitos:** Python 3.12 + uv, Node 20+ + pnpm, ffmpeg, Pango (para WeasyPrint).

## Documentación

Empieza por [`docs/00-indice.md`](docs/00-indice.md). El contrato está en [`packages/contracts/openapi.yaml`](packages/contracts/openapi.yaml).

**Antes de programar:** lee `AGENTS.md` (reglas para personas y para cualquier IA) y busca tus tareas en `docs/12-tareas-por-persona.md`. Claude Code lee `AGENTS.md` a través de `CLAUDE.md`; Codex la lee directamente; a Gemini u otras IA, pídeles que la lean al empezar.

## Licencia

Apache-2.0.
