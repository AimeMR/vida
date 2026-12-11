# VIDA · Visualització Intel·ligent de Dades Analítiques

AinaHack 2026 · reto 4 · Equip 6 (Aimé, Gerard, Jose, Enric).

> Aquest projecte és un assistent de veu que permet consultar, verificar i exportar dades obertes de Catalunya a l'instant. Pensat per a la població general —per contrastar la desinformació en espais com els debats electorals— i, en una versió futura, per a empreses que vulguin analitzar les seves dades sense coneixements tècnics. Funciona amb els models d'Aina: whisper per entendre la pregunta, catdecide per detectar-ne la intenció i la complexitat, prelude i alia per convertir-la en una consulta SQL verificable i per proposar el gràfic més adequat, que el sistema valida amb càlculs exactes, i matxa per respondre en veu. Cada resposta mostra la consulta, les fonts oficials i es pot descarregar en Excel o com a informe PDF.

## Qué hace

Le preguntas por voz o por texto, en catalán, y responde con:

- texto y voz;
- un gráfico recomendado y hasta 3 alternativas, incluido el mapa de Cataluña por comarcas o municipios;
- la tabla de resultados;
- la consulta en palabras y en SQL, y las fuentes oficiales, para **verificar** cada número;
- descarga en Excel, CSV o Parquet, conexión con Power BI e informe en PDF (desde la card).

El LLM nunca inventa números: el backend calcula los datos y el modelo solo los redacta.

## Modelos de Aina

| Modelo | Para qué |
| --- | --- |
| `whisper-large-v3-ca` | Voz → texto |
| `catdecide-1` | Intención de la pregunta (datos, fuera de alcance, ambigua) y complejidad de la SQL |
| `alia-40b` / `prelude-9b` | SQL escalonada según la complejidad, y propuesta de texto y gráficos (validados en Python) |
| `matxa-tts-ca` | Texto → voz, frase a frase |

Diagrama: [`Diagrama de modelos.png`](Diagrama%20de%20modelos.png). Detalle en [`docs/08-ia-y-agente.md`](docs/08-ia-y-agente.md) y decisiones D56–D60.

## Arranque

```bash
cp apps/api/.env.example apps/api/.env          # añade la clave de Aina
cp apps/web/.env.example apps/web/.env.local
make setup
make ingest      # datos abiertos → DuckDB
make dev         # http://localhost:5173
```

La clave va solo en `apps/api/.env`, como `AINA_API_KEY=sk-…` (también se acepta el nombre antiguo `HELMCODE_API_KEY`). La URL por defecto ya es la oficial del hackathon (D57).

**Para probar y para la demo, todo en real:** API con Aina y DuckDB, web contra la API. Compruébalo en http://localhost:8000/api/v1/salut: tiene que decir `"fakes": []` y los 5 modelos en `ok`.

### Windows sin `make` (PowerShell)

Terminal 1, API:

```powershell
cd apps\api
uv sync --system-certs
uv run vida-ingest todo                          # solo si falta data\vida.duckdb
Remove-Item Env:USE_FAKES, Env:FAKE_PORTS -ErrorAction SilentlyContinue   # sin fakes
uv run uvicorn vida.main:app --reload --port 8000
```

Terminal 2, web:

```powershell
cd apps\web
pnpm install
Remove-Item Env:VITE_USE_MOCKS -ErrorAction SilentlyContinue              # sin mocks
pnpm dev                                          # http://localhost:5173
```

Las variables de entorno de PowerShell se quedan puestas en la terminal hasta cerrarla. Por eso se borran antes de arrancar: si en esa terminal se usaron fakes o mocks, seguirían activos.

### Solo para desarrollar sin clave o sin backend

No sirven para probar la demo: las respuestas son las de los fixtures.

| Qué | Con `make` | PowerShell (antes de arrancar) |
| --- | --- | --- |
| API con todos los puertos en fake | `make fakes` | `$env:USE_FAKES = "true"` |
| API con algunos puertos en fake | — | `$env:FAKE_PORTS = "llm,decide"` |
| Web con fixtures, sin backend (sale la etiqueta ámbar de mocks) | `make mocks` | `$env:VITE_USE_MOCKS = "true"` |

**Requisitos:** Python 3.12 + uv, Node 20+ + pnpm, ffmpeg. El informe PDF usa solo matplotlib (D61): no hace falta instalar GTK ni Pango.

## Más adelante

- Que las empresas puedan analizar sus propios datos de forma privada.
- Actualización periódica de los datos abiertos.

## Documentación

Empieza por [`docs/00-indice.md`](docs/00-indice.md). El contrato está en [`packages/contracts/openapi.yaml`](packages/contracts/openapi.yaml).

**Antes de programar:** lee `AGENTS.md` (reglas para personas y para cualquier IA) y busca tus tareas en `docs/12-tareas-por-persona.md`. Claude Code lee `AGENTS.md` a través de `CLAUDE.md`; Codex la lee directamente; a Gemini u otras IA, pídeles que la lean al empezar.

## Licencia

Apache-2.0.
