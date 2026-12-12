# apps/api · Backend

Regles per a persones i IA en aquesta carpeta. Les generals són a `/AGENTS.md`. Abans de tocar un fitxer, comprova a `docs/12-tareas-por-persona.md` que és de la persona que et fa servir.

Python 3.12 + FastAPI, hexagonal. Doc complet: `docs/03-backend.md`. IA: `docs/08-ia-y-agente.md`. Visualització: `docs/06-visualizacion.md`. Seguretat: `docs/09-seguridad.md`.

## On va cada cosa

| Si faràs… | Va a |
| --- | --- |
| Afegir una regla de negoci, un càlcul o una regla de gràfic | `src/vida/domain/` (pur: sense I/O, sense async, sense biblioteques externes excepte pydantic) |
| Orquestrar passos d'un cas d'ús | `src/vida/application/<cas>.py`. Els passos d'altres propietaris dins de `RespondrePregunta` van a `application/passos/` (`agent.py`: Gerard · `veu.py`: Enric) |
| Parlar amb alguna cosa externa (Aina, DuckDB, disc, SQLite) | un adaptador a `src/vida/adapters/outbound/<tecnologia>/` que implementa un `Protocol` d'`application/ports.py` |
| Exposar HTTP | `src/vida/adapters/inbound/http/<recurs>.py`, un fitxer per propietari (`veu.py` i `audio.py`: Enric · `informes.py`: Gerard · la resta: Aimé). Només tradueix: valida, crida el cas d'ús i mapeja errors |
| Triar real o fake | `src/vida/bootstrap.py` |

Cada adaptador real té un fake a `adapters/outbound/fakes/` que llegeix `packages/contracts/fixtures/`. Si crees un port, crea tots dos.

## Regles

- `domain/` i `application/` passen `mypy --strict`. Type hints a tota funció pública.
- Els models pydantic de `domain/models.py` reflecteixen `openapi.yaml` camp a camp (mateixos noms en català). Si no coincideixen, mana el YAML.
- Tot el camí d'una petició és `async`. El que és bloquejant (DuckDB, matplotlib, ffmpeg) va amb `await asyncio.to_thread(...)`.
- Excepcions pròpies a `domain/errors.py`. Només `inbound/http/errors.py` les converteix en `{"error": {"codi", "missatge"}}`, amb el missatge en català. A l'SSE s'emeten com a `event: error`.
- Logs amb `consulta_id`; mai la clau ni l'àudio.
- DuckDB sempre `read_only=True`. Tota SQL passa per `GuardaSQLPort` abans de `ConsultaDadesPort`.
- Els esdeveniments SSE es publiquen a `canal_events` des del cas d'ús; el router només els consumeix amb `sse-starlette`. Ordre: `transcripcio`? → `estat`+ → `resultat` → `audio`* → `fi` (el primer `audio` pot avançar-se a `resultat`).
- L'LLM només rep `fets` per redactar. Mai li passis la taula sencera perquè «resumeixi números».
- Prompts a `adapters/outbound/aina/prompts/*.md`, en català.

## Ordres

```bash
uv sync
uv run uvicorn vida.main:app --reload --port 8000
USE_FAKES=true uv run uvicorn vida.main:app --reload
uv run ruff check . && uv run ruff format --check . && uv run mypy src/vida/domain src/vida/application
uv run vida-ingest todo
```
