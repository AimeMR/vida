# 14 · Arranque de Gerard y Enric

Cómo preparar el sitio de trabajo y qué tareas tiene cada uno. Las tareas completas y la propiedad de ficheros están en `docs/12-tareas-por-persona.md`; las reglas, en `CLAUDE.md` / `AGENTS.md`.

> **Antes de empezar:** el esqueleto de la API (A1–A3) y la ingesta (A4) tienen que estar mergeados en `fase/i1-esqueleto`. Aimé avisa cuando esté.

## 1. Para los dos: preparar el sitio de trabajo

```bash
git fetch origin
git checkout fase/i1-esqueleto && git pull
git checkout -b <rama-de-tu-tarea>        # p. ej. p04-ia/client o p08-seguretat/guarda-sql

cd apps/api
uv sync                                   # si falla con "invalid peer certificate": uv sync --system-certs
cp .env.example .env                      # la clave de Aina va SOLO aquí; nunca en git ni en logs
uv run vida-ingest todo                   # descarga datos abiertos y crea data/vida.duckdb (~1 min la primera vez)
```

### Arrancar la API

Con tus puertos en real y el resto en fake (`FAKE_PORTS` solo cuenta si `USE_FAKES=false`):

```bash
cd apps/api
FAKE_PORTS=... uv run uvicorn vida.main:app --reload --port 8000
# Docs:      http://localhost:8000/api/v1/docs
# Estado:    GET  /api/v1/salut   (dice qué puertos están en fake)
# Probar:    POST /api/v1/consultes  {"pregunta": "..."}  →  GET /api/v1/consultes/{id}/events
```

Nombres de puertos: `llm, stt, tts, decide, consulta, cataleg, guarda, export, informe, fitxers, converses`.

### Si no tienes `make` (Windows)

```bash
# make check (parte de la API)
cd apps/api && uv run ruff check . && uv run ruff format --check . && uv run mypy --strict src/vida/domain src/vida/application
# make contract
cd apps/api && uv run python ../../packages/contracts/scripts/validar_fixtures.py ../../packages/contracts
```

### Reglas rápidas

Si usas IA, que lea primero `CLAUDE.md` / `AGENTS.md`.

- **Ficheros:** solo tocas los tuyos (`docs/12` §1). Para un cambio en un fichero ajeno, pide con el formato de `docs/12` §3. Los ficheros compartidos (`bootstrap.py`, `ports.py`, `http/__init__.py`, `models.py`, `consultes.py`, `respondre_pregunta.py`) son de Aimé.
- **Ramas:** una tarea, una rama, que sale de la fase abierta: ahora `fase/i1-esqueleto` y, tras la integración i1, `fase/i2-text`. El PR va a la fase y lo mergeas tú si `make check` pasa.
- **Commits:** con el ID de la tarea delante, p. ej. `P4-1: cliente de Aina`.
- **Sin tests, sin dependencias nuevas, sin tocar el contrato.** Textos y prompts en catalán.
- **Los esqueletos ya existen** con su firma definitiva y su fake. Rellénalos sin cambiar la firma; si necesitas cambiarla, pídelo.
- **Datos:** la columna del año se llama `periode`, no `any` (`any` es palabra reservada en DuckDB). Hay vistas para las preguntas estrella: `v_poblacio_any`, `v_atur_comarques`, `v_piramide_edats`.

## 2. Gerard · IA e informe PDF

**Arrancar con:** `FAKE_PORTS=stt,tts,consulta,guarda,fitxers,converses,export,informe` (en real: `llm`, `decide`, `cataleg`).

| # | Horas | Tarea | Rama | Ficheros | Hecho cuando |
| --- | --- | --- | --- | --- | --- |
| G1 | 0–2 | P4-1 Probar los 6 modelos + cliente | `p04-ia/client` | `aina/client.py` (pruebas en `apps/api/scratch/`, ignorado por git) | Latencias medidas (`docs/13`) |
| G2 | 2–3 | P4-2 Triaje con catdecide | `p04-ia/catdecide` | `aina/decide.py` | Clasifica las intenciones |
| G3 | 3–7 | P4-3 Agente SQL | `p04-ia/agente-sql` | `aina/llm.py`, `application/passos/agent.py`, `aina/prompts/agent_sql.md` | 4 de 6 preguntas |
| G4 | 7–9 | P4-4 Redacción, explicación, aclaración | `p04-ia/redaccio` | `aina/llm.py`, `aina/prompts/` | Texto en catalán solo a partir de `fets` |
| G5 | 9–12 | P14-1 Informe PDF | `p14-informe/pdf` | `application/generar_informe.py`, `outbound/informe/`, `prompts/resum_informe.md` | PDF con gráfico, hechos y resumen |
| G6 | 12–14 | P14-2/3 `/informes` + diálogo | `p14-informe/endpoints-dialog` | `http/informes.py`, `export/InformeDialog.tsx`, `slices/informe.ts`, `queries/informes.ts`, `textos/informe.ts` | Descarga el PDF desde la card |
| G7 | 14–19 | P4-5 Afinar prompts (las vistas `v_*` se piden a Aimé) | `p04-ia/afinar` | `aina/prompts/`, `passos/agent.py` | 6/6 tres veces seguidas |
| G8 | Extra | Informe por voz | `p14-informe/veu` | `aina/decide.py`, `generar_informe.py` | — |

### Firmas que ya están y no hay que cambiar

En `application/ports.py` y `domain/models.py`.

- **`AgentLLMPort`**, que implementa `AinaLLM(client)`:
  - `generar_sql(pregunta, cataleg, historial, respatller=False) -> PasAgent`: o `crides` con `executa_sql` / `descriu_taula`, o `text` final.
  - `redactar(fets, pregunta, sql) -> Redaccio`, con `text_resposta`, `explicacio` y `frases` para el TTS.
  - `resumir(fets) -> str`.
  - `aclarir(pregunta, cataleg) -> Aclariment` (**método nuevo**).
- **`DecisioPort`**, que implementa `AinaDecisio(base_url, api_key)`: `classificar(text) -> Intencio` (`dades | informe | fora_abast | ambigua | no_ho_diu`) y `comanda(text) -> Comanda`.
- **`passos/agent.py`**: `executar_agent(...) -> ResultatAgent`. El esqueleto ya ejecuta la primera SQL; G3 hace el bucle real: 4 iteraciones y, tras 2 fallos, `respatller=True`. Toda SQL pasa por `guarda.validar(sql, consulta_id)` antes de `consulta.executar`.
- **`GenerarInforme`**: `crear(NouInforme)`, `estat(id)` y `fitxer(id)`. **`RenderInformePort`**: `render(DadesInforme) -> Path`.

### Mientras tanto

- **Ejecutar SQL dentro de la API:** el fake de consulta devuelve siempre la tabla del fixture. Hasta la A5 (DuckDB real, en curso), prueba tus SQL directamente contra `data/vida.duckdb` desde `scratch/`, con `duckdb.connect(..., read_only=True)`.
- **Catálogo para el prompt:** sale de `cataleg.resum()`, que lee los YAML de `data/catalog/`.

## 3. Enric · seguridad, voz y escena del orbe

**Arrancar con:** `FAKE_PORTS=llm,decide,consulta,converses,export,informe` (en real: `guarda`, `fitxers`, `stt`, `tts`, `cataleg`).

| # | Horas | Tarea | Rama | Ficheros | Hecho cuando |
| --- | --- | --- | --- | --- | --- |
| E1 | 0–2 | P8-1 Guarda SQL con sqlglot | `p08-seguretat/guarda-sql` | `outbound/sqlguard/guarda.py` | Bloquea las 10 SQL de `docs/09` |
| E2 | 2–3 | P8-3 `FitxersPort` + registro de bloqueadas | `p08-seguretat/fitxers` | `outbound/fitxers/temporals.py`, `sqlguard/bloquejades.py` | Guarda y sirve un fichero |
| E3 | 3–5 | P9-1 STT + `POST /consultes/veu` | `p09-veu/stt` | `aina/stt.py`, `http/veu.py`, `passos/veu.py` | Transcribe un WAV |
| E4 | 5–7 | P9-2 Normalizador + TTS por frases + `GET /audio/{id}` | `p09-veu/tts-frases` | `aina/tts.py`, `aina/normalitzador.py`, `passos/veu.py`, `http/audio.py` | Primera frase en < 4 s |
| E5 | 7–8 | P9-3 Grabación con vad-web | `p09-veu/gravacio` | `voice/useRecorder.ts`, `slices/veu.ts` | Corta a 1,2 s de silencio |
| E6 | 8–10 | P9-4 `AudioQueue` + `nivellAudio` | `p09-veu/cua-audio` | `voice/AudioQueue.ts`, `slices/veu.ts`, `textos/veu.ts` | Suena en orden |
| E7 | 10–13 | P10-1 `OrbScene` + shaders (8 estados) | `p10-orbe/shader` | `orb/OrbScene.tsx`, `orb/shaders/orb.{vert,frag}.glsl` | Sustituye al orbe provisional |
| E8 | 13–14 | P10-2 Reacción a la voz | `p10-orbe/audio` | `orb/` | Late con la voz |
| E9 | 14–16 | P10-4 Rendimiento | `p10-orbe/rendiment` | `orb/` | Sin frames de más de 33 ms |
| E10 | Extra | Frases puente + «Torna-ho a dir» | `p09-veu/pont` | `http/audio.py`, `aina/tts.py`, `voice/AudioQueue.ts`, `queries/pont.ts` | — |
| E11 | Extra | Demo de bloqueadas | `p08-seguretat/bloquejades` | `http/seguretat.py` | 2 ataques bloqueados en vivo |

De 16 a 18 h vigilas `main` mientras Aimé descansa.

### Firmas que ya están y no hay que cambiar

- **`GuardaSQLPort`**, que implementa `GuardaSqlglot(taules_permeses, registre)`: `validar(sql, consulta_id=None) -> SqlValidada` lanza `SqlBloquejada(motiu, sql, consulta_id)` y la apunta en `RegistreBloquejades`. `bloquejades()` alimenta `/seguretat/bloquejades`.
  - La lista blanca llega del catálogo real: 8 tablas y vistas.
  - La regla de reescribir o añadir `LIMIT 100000` está en `docs/09`.
- **`FitxersPort`**, que implementa `FitxersTemporals(carpeta)`: `desar(bytes, ext) -> id` (con `secrets.token_urlsafe`) y `obrir(id) -> Path`, que lanza `NoTrobat` si el id no existe.
- **`AinaTranscripcio(client).transcriure(audio, mime)`** y **`AinaVeu(client).sintetitzar(frase, veu)`**: importan `aina/client.py` de Gerard (G1, hacia la h 2), no lo editan.
- **`passos/veu.py`:**
  - `transcriure(audio, mime, stt)`.
  - `parlar(frases, consulta_id, veu, tts, fitxers, canal) -> audio_url | None`: publica un `Event(tipus="audio", dades=EventAudio(ordre, text, audio_url))` por frase con `await canal.publicar(consulta_id, ...)`. La URL es `/api/v1/audio/{fitxer_id}`.
- **Validación del audio:** en `http/veu.py`, antes de llamar a `per_veu`, comprueba `audio/wav` o `audio/webm`, 5 MB y 30 s, y lanza `AudioInvalid` o `AudioMassaLlarg`. Así el POST responde 400/413 directamente.

### A tener en cuenta

- **Orden de los eventos:** hoy `RespondrePregunta` llama a `parlar()` antes de publicar `resultat`. En la A6 Aimé lo solapará para que el primer `audio` salga antes. Coordinad la interfaz cuando llegue E4.
- **Frontend (E5 en adelante):** depende de que Jose tenga montado el esqueleto de la web (J1–J3).
