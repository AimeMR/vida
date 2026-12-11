# apps/api · Backend

Reglas para personas e IA en esta carpeta. Las generales están en `/AGENTS.md`. Antes de tocar un fichero, comprueba en `docs/12-tareas-por-persona.md` que es de la persona que te usa.

Python 3.12 + FastAPI, hexagonal. Doc completo: `docs/03-backend.md`. IA: `docs/08-ia-y-agente.md`. Visualización: `docs/06-visualizacion.md`. Seguridad: `docs/09-seguridad.md`.

## Dónde va cada cosa

| Si vas a… | Va en |
| --- | --- |
| Añadir una regla de negocio, un cálculo o una regla de gráfico | `src/vida/domain/` (puro: sin I/O, sin async, sin librerías externas salvo pydantic) |
| Orquestar pasos de un caso de uso | `src/vida/application/<caso>.py`. Los pasos de otros dueños dentro de `RespondrePregunta` van en `application/passos/` (`agent.py`: Gerard · `veu.py`: Enric) |
| Hablar con algo externo (Aina, DuckDB, disco, SQLite) | un adaptador en `src/vida/adapters/outbound/<tecnologia>/` que implementa un `Protocol` de `application/ports.py` |
| Exponer HTTP | `src/vida/adapters/inbound/http/<recurso>.py`, un fichero por dueño (`veu.py` y `audio.py`: Enric · `informes.py`: Gerard · el resto: Aimé). Solo traduce: valida, llama al caso de uso y mapea errores |
| Elegir real o fake | `src/vida/bootstrap.py` |

Cada adaptador real tiene un fake en `adapters/outbound/fakes/` que lee `packages/contracts/fixtures/`. Si creas un puerto, crea los dos.

## Reglas

- `domain/` y `application/` pasan `mypy --strict`. Type hints en toda función pública.
- Los modelos pydantic de `domain/models.py` reflejan `openapi.yaml` campo a campo (mismos nombres en catalán). Si no coinciden, manda el YAML.
- Todo el camino de una petición es `async`. Lo bloqueante (DuckDB, WeasyPrint, matplotlib, ffmpeg) va con `await asyncio.to_thread(...)`.
- Excepciones propias en `domain/errors.py`. Solo `inbound/http/errors.py` las convierte en `{"error": {"codi", "missatge"}}`, con el mensaje en catalán. En el SSE se emiten como `event: error`.
- Logs con `consulta_id`; nunca la clave ni el audio.
- DuckDB siempre `read_only=True`. Toda SQL pasa por `GuardaSQLPort` antes de `ConsultaDadesPort`.
- Los eventos SSE se publican en `canal_events` desde el caso de uso; el router solo los consume con `sse-starlette`. Orden: `transcripcio`? → `estat`+ → `resultat` → `audio`* → `fi` (el primer `audio` puede adelantarse a `resultat`).
- El LLM solo recibe `fets` para redactar. Nunca le pases la tabla entera para que "resuma números".
- Prompts en `adapters/outbound/aina/prompts/*.md`, en catalán.

## Comandos

```bash
uv sync
uv run uvicorn vida.main:app --reload --port 8000
USE_FAKES=true uv run uvicorn vida.main:app --reload
uv run ruff check . && uv run ruff format --check . && uv run mypy src/vida/domain src/vida/application
uv run vida-ingest todo
```
