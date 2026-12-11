# 15 · Entorno: versiones congeladas y lo que no está en GitHub

Para Enric, Gerard y Jose. Con esto tenéis el mismo entorno que el de Aimé, donde todo funciona: datos, API, web y llamadas reales a Aina.

## 1. Herramientas (versiones que funcionan)

| Herramienta | Versión | Comprobar |
| --- | --- | --- |
| Python | 3.12 (fijada en `apps/api/.python-version`; uv la descarga solo) | `uv run python --version` |
| uv | 0.12.x | `uv --version` |
| Node | 24.x | `node --version` |
| pnpm | 12.x | `pnpm --version` |

`make` es opcional. En Windows no suele estar; abajo están los comandos sin `make`.

## 2. Dependencias congeladas

Las versiones exactas ya están en GitHub, en los ficheros de bloqueo. **No instaléis con `pip` ni con `npm`**:

- Backend: `apps/api/uv.lock`. Instalar: `cd apps/api; uv sync --system-certs`. Crea `apps/api/.venv`; no hace falta activarlo, se usa con `uv run …`.
- Frontend: `apps/web/pnpm-lock.yaml`. Instalar: `cd apps/web; pnpm i`.

Si `uv sync` o `pnpm i` cambian el fichero de bloqueo sin que hayáis añadido nada, no lo subáis. Las listas completas (el «freeze») están en el anexo, para comparar si algo falla.

## 3. Lo que no está en GitHub y necesitáis

| Qué | Dónde va | Cómo se consigue |
| --- | --- | --- |
| Clave de Aina | `apps/api/.env` | Os la pasa Aimé por privado. **Nunca** en código, commits, PRs, logs ni en el chat del grupo. |
| Base de datos | `data/vida.duckdb` (~3 MB) | `cd apps/api; uv run vida-ingest todo` (descarga ~37 MB de datos abiertos a `data/raw/` y la construye) |
| Historial de conversaciones | `data/vida_converses.sqlite` | Se crea solo al arrancar la API |
| Entornos | `apps/api/.venv`, `apps/web/node_modules` | Paso 2 |

### `apps/api/.env`

Copiad `apps/api/.env.example` a `apps/api/.env` y rellenad la clave. Desde PowerShell, en la raíz del repo:

```powershell
Copy-Item apps/api/.env.example apps/api/.env
# Abrid apps/api/.env y poned la clave detrás de AINA_API_KEY=
```

Lo mínimo que tiene que quedar:

```
AINA_API_KEY=sk-...        # la de Aimé
AINA_BASE_URL=https://hackathon-api.applied-intelligence.bsc.es/v1
```

- La URL **ya es la de por defecto** (D57). Si tenéis la antigua de Helmcode en vuestro `.env`, borradla o cambiadla: es la causa del error 401.
- Se acepta el nombre antiguo `HELMCODE_API_KEY`, pero usad `AINA_API_KEY`.
- En Windows cambiad `TMP_DIR=/tmp/vida` por una carpeta que exista, por ejemplo `TMP_DIR=C:/Temp/vida`.
- La clave es **una para todo el equipo**: 60 peticiones por minuto y 20 a la vez, sumando a los cuatro. **Caduca el 14 de diciembre.** Si os da 429, esperad unos segundos y no lancéis bucles de pruebas.

## 4. Comprobar que la llamada a Aina funciona

Desde `apps/api`:

```powershell
uv run python -c "import asyncio; from vida.settings import Settings; from openai import AsyncOpenAI; s=Settings(); print('clau:', s.te_clau_aina()); c=AsyncOpenAI(base_url=s.aina_base_url, api_key=s.aina_api_key.get_secret_value()); print([m.id for m in asyncio.run(c.models.list()).data])"
```

Tiene que imprimir `clau: True` y una lista con `alia-40b`, `prelude-9b`, `salamandra-ta-7b`, `whisper-large-v3-ca`, `matxa-tts-ca` y `catdecide-1`.

| Error | Causa |
| --- | --- |
| `clau: False` / `Missing credentials` | No hay `apps/api/.env`, o lo ejecutáis desde otra carpeta |
| 401 «expected to start with 'sk-'» | Clave vacía o mal copiada (comillas, espacios) |
| 401 con una clave buena | URL antigua en el `.env` |
| 429 | Límite del equipo; esperad |
| 408 | Respuesta larga sin streaming; bajad `max_tokens` o usad `stream=True` |

Cómo llamar a cada modelo (parámetros, formato de catdecide, voces de Matxa): `docs/13-referencia-api-aina.md`. En código, el cliente compartido se crea en `bootstrap.py` con `aina/client.py::crear_client`; no creéis otro `AsyncOpenAI` por vuestra cuenta.

## 5. Arrancar sin `make` (PowerShell)

```powershell
# Terminal 1 · API
cd apps/api
uv sync --system-certs
uv run vida-ingest todo          # solo la primera vez
uv run uvicorn vida.main:app --reload --port 8000

# Terminal 2 · web
cd apps/web
pnpm i
pnpm dev                         # http://localhost:5173
```

- Sin Aina, con fakes: antes de arrancar la API, `$env:USE_FAKES="true"`. O solo algunos puertos: `$env:FAKE_PORTS="tts,stt"`.
- Web sin backend: `$env:VITE_USE_MOCKS="true"; pnpm dev`.

## 6. Reglas para IA

`CLAUDE.md` y `.claude/` están en el `.gitignore` y no os llegan. Las reglas equivalentes, que sí están en GitHub, son `AGENTS.md` (raíz y una por carpeta). Si usáis una IA, pasadle `AGENTS.md` al empezar.

## Anexo A · Freeze del backend (`uv export --frozen --no-hashes`)

Dependencias de ejecución:

```
annotated-doc==0.0.7
annotated-types==0.8.0
anyio==4.16.0
brotli==1.2.1 ; platform_python_implementation == 'CPython'
brotlicffi==1.2.1.0 ; platform_python_implementation != 'CPython'
certifi==2026.11.20
cffi==2.1.1
click==8.5.1
colorama==0.4.6 ; sys_platform == 'win32'
contourpy==1.4.0
cssselect2==0.10.1
cycler==0.12.1
deprecated==3.0.1
duckdb==2.0.1
fastapi==0.167.0
fonttools==4.69.1
h11==0.16.0
httpcore==1.0.9
httpcore2==2.18.1 ; sys_platform != 'emscripten'
httptools==0.9.0
httpx==0.29.0
httpx2==2.18.1
httpx2-jsfetch==1.0 ; sys_platform == 'emscripten'
idna==3.22
jinja2==3.1.6
jiter==0.19.0
kiwisolver==1.5.1
limits==5.8.0
markdown-it-py==4.3.0
markupsafe==3.0.4
matplotlib==3.11.2
mdurl==0.1.2
numpy==2.5.5
openai==3.66.0
opentelemetry-api==1.46.1
packaging==26.4
pillow==13.0.0
polars==2.2.0
polars-runtime-32==2.2.0
pycparser==3.12 ; implementation_name != 'PyPy'
pydantic==2.14.4
pydantic-core==2.50.5
pydantic-settings==2.16.4
pydyf==0.13.0
pygments==2.21.0
pyparsing==3.3.3
pyphen==0.19.0
python-dateutil==4.0.0
python-dotenv==1.2.4
python-multipart==0.0.34
pyyaml==6.0.4
rich==15.0.0
shellingham==1.5.4
slowapi==0.1.10
sniffio==1.3.1
sqlglot==30.40.0
sse-starlette==3.7.1
starlette==1.10.0
tinycss2==1.5.1
tinyhtml5==2.1.0
truststore==0.10.5 ; sys_platform != 'emscripten'
typer==0.29.3
typing-extensions==4.16.0
typing-inspection==0.4.5
tzdata==2026.6
uvicorn==0.56.0
uvloop==0.24.0 ; platform_python_implementation != 'PyPy' and sys_platform != 'cygwin' and sys_platform != 'win32'
watchfiles==1.3.0
weasyprint==70.0
webencodings==0.6.1
websockets==17.4
wrapt==2.5.2
xlsxwriter==3.3.5
zopfli==0.4.3
```

Dependencias de desarrollo (ruff, mypy, validación del contrato):

```
ast-serialize==0.13.1
attrs==26.1.0
jsonschema==4.26.0
jsonschema-specifications==2025.9.1
librt==0.17.0 ; platform_python_implementation != 'PyPy'
mypy==2.4.1
mypy-extensions==1.2.0
pathspec==1.1.1
referencing==0.37.0
rpds-py==2026.9.1
ruff==0.17.7
types-pyyaml==6.0.12.20261206
typing-extensions==4.16.0
```

## Anexo B · Freeze del frontend (`pnpm list --depth 0`)

```
├── @fontsource/nunito@5.3.1
├── @ricky0123/vad-web@0.0.22
├── @tanstack/react-query@5.108.7
├── @tanstack/react-table@8.21.3
├── class-variance-authority@0.7.1
├── clsx@2.1.1
├── echarts@5.6.0
├── highlight.js@11.12.0
├── lucide-react@0.475.0
├── maplibre-gl@5.24.1
├── motion@12.43.0
├── openapi-fetch@0.13.8
├── react@19.3.1
├── react-dom@19.3.1
├── react-markdown@10.1.0
├── remark-gfm@4.0.1
├── tailwind-merge@3.7.3
├── three@0.173.0
├── topojson-client@3.1.0
├── zustand@5.1.0
├── @eslint/js@9.39.5
├── @tailwindcss/vite@4.3.5
├── @types/node@22.20.8
├── @types/react@19.3.3
├── @types/react-dom@19.3.0
├── @types/three@0.173.0
├── @types/topojson-client@3.1.5
├── @vitejs/plugin-react@4.7.0
├── eslint@9.39.5
├── eslint-plugin-react-hooks@5.2.0
├── eslint-plugin-react-refresh@0.4.26
├── globals@15.15.0
├── openapi-typescript@7.13.0
├── prettier@3.10.2
├── tailwindcss@4.3.5
├── typescript@5.9.3
├── typescript-eslint@8.75.0
└── vite@6.4.6
```
