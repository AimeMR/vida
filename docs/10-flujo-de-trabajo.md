# 10 · Flux de treball

## Entorn i IA

- Cadascú fa servir l'editor i la IA que vulgui (Antigravity, VS Code, Cursor; Claude, OpenAI/Codex, Gemini). **Les regles són les mateixes per a tothom i són a `AGENTS.md`** (D53): el de l'arrel i el de la carpeta on es treballa.
- Com fer que la teva IA les llegeixi:
  - **Claude Code:** llegeix `CLAUDE.md`, que importa `AGENTS.md`.
  - **Codex / OpenAI:** llegeix `AGENTS.md` tota sola.
  - **Gemini (CLI o Antigravity):** digues-li en començar «Llegeix `AGENTS.md` i l'`AGENTS.md` de la carpeta on treballarem», o configura `AGENTS.md` com a fitxer de context.
  - **Qualsevol altra:** enganxa `AGENTS.md` al principi de la conversa.
- **Digues a la teva IA qui ets** (Aimé, Jose, Gerard o Enric) i la tasca (`P9-2`). Així sap quins fitxers pot tocar (`docs/12-tareas-por-persona.md`).
- `.claude/` (ordres i subagents de Claude Code) és opcional; a `.gitignore` hi ha la línia comentada per no pujar-la.

## Git: branques per fase (D45, D54)

```
main  ←  fase/<integració>  ←  pNN-<part>/<tasca>
```

| Fase (branca) | Oberta | Què hi entra | Es fusiona a `main` |
| --- | --- | --- | --- |
| `fase/i1-esqueleto` | h 0–3 | P1, P2, P8 | h 3 |
| `fase/i2-text` | h 3–9 | P3, P4, P5, P6 | h 9 |
| `fase/i3-veu-informe` | h 9–14 | P9, P14, P12 (Excel) | h 14 |
| `fase/i4-visual` | h 14–18 | P7, P10, P11 | h 18 |
| `fase/i5-mvp` | h 18 → 8:00 | Ajustos, afinat, tot l'MVP que falti | **8:00 · etiqueta `v1.0-mvp`** |
| `fase/i6-extres` | 8:00 → fi | Extres, per prioritat | Abans del pitch · `v1.0-demo` |

- **Ningú fa commit directe a `main`.** L'Aimé obre la fase següent des de `main` just després de cada integració.
- **Branca de pas** = una tasca: `pNN-<part>/<tasca>` (`p09-veu/stt`). Surt de la fase oberta i hi torna per PR. **PR a la fase: merge directe, sense demanar permís**, si `make check` passa. Una tasca d'un sol commit pot anar directa a la fase.
- **PR de fase a `main`:** l'obre l'Aimé en cada integració i **requereix permís** (l'ok de l'equip a l'stand-up).
- Si la teva branca de pas continua oberta quan la seva fase ja s'ha tancat: `git rebase --onto fase/<nova> fase/<vella>` i el PR va a la fase nova.
- **Canvis de contracte:** branca `contract/<tema>`, només l'Aimé o amb el seu ok, commit a part.
- Commits amb l'ID de la tasca al davant: `P9-2: TTS per frases`.
- No es pugen `.env`, `data/raw/`, `*.duckdb`, `*.sqlite`.

## Make (arrel)

| Ordre | Què fa |
| --- | --- |
| `make setup` | `uv sync` a api + `pnpm i` a web |
| `make dev` | API (`:8000`) i web (`:5173`) alhora |
| `make fakes` | API amb `USE_FAKES=true` |
| `make mocks` | Web amb `VITE_USE_MOCKS=true` (sense backend) |
| `make ingest` | Descarrega, neteja i carrega les dades a DuckDB |
| `make types` | `openapi-typescript` → `apps/web/src/api/schema.d.ts` |
| `make contract` | Valida els fixtures contra `openapi.yaml` |
| `make check` | ruff + mypy (api) · tsc --noEmit + ESLint (web) · `make contract` |

## Repartiment i pla

- **Pla per parts, tall de l'MVP i fases:** `docs/11-plan-de-implementacion.md`.
- **Tasques de cada persona, fitxers que pot tocar i ordre:** `docs/12-tareas-por-persona.md`.
- **Tall de l'MVP: 8:00 del 12 de desembre (D51).**

## Definició de fet

- `make check` en verd.
- Funciona amb fakes/mocks i amb els adaptadors reals.
- Si toca el contracte: YAML, fixtures, tipus i pydantic actualitzats al mateix commit.
- Textos visibles en català, a `theme/textos.ts` o als prompts.
- Sense tests (decisió de l'equip): la verificació és manual i amb `make check`.
- Només has tocat fitxers teus (`docs/12`).
