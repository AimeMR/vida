# Progreso de Enric · seguridad y voz

Estado a 12 de diciembre de 2026. La voz completa (E3–E6) ya está en `fase/i2-text` (PR #20 y #23). Voz (E3–E6), orbe (E7–E9) y E10 están integrados en `fase/i3-veu-informe`. Ahora se trabaja en la rama `p08-seguretat/guarda-territori` (E12).

## Resumen

| # | Tarea | Rama | Estado |
| --- | --- | --- | --- |
| E1 · P8-1 | Guarda SQL con sqlglot | `p08-seguretat/guarda-sql` | ✅ Hecha y verificada |
| E2 · P8-3 | `FitxersPort` + registro de bloqueadas | `p08-seguretat/fitxers` | ✅ Hecha y verificada |
| P8 (extra) | Guarda de la pregunta: idioma, inyección, código, destrucción, contenido inadecuado | `p08-seguretat/guarda-pregunta` | ✅ Hecha e integrada: Aimé la llama antes de catdecide (PR #19, estado `bloquejada`) |
| E3 · P9-1 | STT con whisper + `POST /consultes/veu` | `p09-veu/stt` | ✅ Integrada y probada con Aina real: transcribe bien en 1,2–1,6 s |
| E4 · P9-2 | TTS por frases + normalizador + `/audio/{id}` | `p09-veu/tts-frases`, `p09-veu/tts-ajustos` | ✅ Hecha e integrada: fechas `dd/mm` y `dd/mm/aaaa` probadas con matxa y whisper reales, `Semaphore(2)`, primera frase a 1,15 s |
| E5 · P9-3 | Grabación con vad-web + toque en el orbe | `p09-veu/gravacio` | ✅ Integrada y probada en el navegador: graba, corta a 1,2 s de silencio y transcribe |
| E6 · P9-4 | `AudioQueue` + `nivellAudio` | `p09-veu/cua-audio` | ✅ Hecha e integrada: escuchada en el navegador, dos frases en orden. Repetir con el LLM real de Gerard |
| E7 · P10-1 | `OrbScene` + shaders con los 8 estados | `p10-orbe/shader` | ✅ Integrada (PR #31): fundido entre estados por pesos, ruido orgánico, normales de la superficie deformada, con la barretina y los colores de la senyera de Jose |
| E8 · P10-2 | El orbe late con `nivellAudio` | `p10-orbe/audio` | ✅ Integrada (PR #31): escala en dB común para micro y altavoz (`voice/nivell.ts`); el micro solo cuenta con voz |
| E9 · P10-4 | Rendimiento (sin frames de más de 33 ms) | `p10-orbe/rendiment` | ✅ Integrada (PR #31) y medida: 0 frames de más de 33 ms, mediana 4 ms, máximo 6 ms (`vidaRendiment()`) |
| E10 (extra) | Frases puente + «Torna-ho a dir» | `p09-veu/pont` | ✅ Integrada (PR #36) y escuchada en el navegador: 5 frases generadas una vez con matxa, frase puente a 1,2 s y 9 s si la respuesta tarda, `/tts` y `tornarADir()`. Falta el botón (petición a Jose) |
| E11 | `GET /seguretat/bloquejades` | — | ✅ Funciona: el endpoint lee el registro de la guarda |
| E12 | Guarda SQL de calidad: sin `SELECT *` ni `LIMIT` sin `ORDER BY` en consultas por territorio | `p08-seguretat/guarda-territori` | 🟡 Hecha, falta integrar: 9 SQL malas rechazadas con motivo en catalán para el modelo y **sin** apuntarse como ataque; «població per comarques» da las 43 y «les 5 comarques amb més atur» pasa (probado sobre la base real) |

**Verificación:**
- `make check` en verde, tanto en la rama como tras fusionarla de prueba con el último `fase/i2-text`.
- Cuatro scripts de recorrido en `apps/api/scratch/` (ignorado por git), todos `TOT OK`.

## Qué hace cada parte

### E1 · Guarda SQL (`adapters/outbound/sqlguard/guarda.py`)

Toda SQL que genera el LLM pasa por aquí antes de ejecutarse. Solo deja pasar:

- **una sola sentencia** de lectura: `SELECT`, `WITH … SELECT` o `UNION`;
- **sin escritura ni configuración**: `INSERT`, `UPDATE`, `DELETE`, `DROP`, `CREATE`, `ALTER`, `ATTACH`, `COPY`, `PRAGMA`, `SET`, `INSTALL`, `LOAD`, `CALL`, `EXPORT`, `SELECT … INTO`;
- **sin funciones de fichero, red o sistema**: `read_csv*`, `read_parquet`, `read_json*`, `read_text`, `glob`, `getenv`, `duckdb_*()`, `*_scan`… Tampoco `FROM '/etc/passwd'`;
- **solo las 8 tablas y vistas del catálogo**, más las CTE de la propia consulta. Se acepta `main.` y se bloquean `information_schema` y cualquier otro esquema;
- **`LIMIT 100000`**: se añade si falta y se rebaja si es mayor.

La SQL que se devuelve no lleva comentarios. Cada bloqueo se apunta en el registro y lanza `SqlBloquejada` con el motivo en catalán.

**Probado:**
- 28 ataques bloqueados, entre ellos `; DROP`, inyecciones dentro de CTE y subconsultas, `LATERAL read_csv` y rutas entre comillas.
- 5 consultas válidas que pasan y se ejecutan contra `data/vida.duckdb`.

### E2 · Ficheros temporales (`adapters/outbound/fitxers/temporals.py`) y registro (`sqlguard/bloquejades.py`)

- IDs con `secrets.token_urlsafe(16)`. El usuario nunca da una ruta.
- Lista blanca de extensiones: `wav`, `mp3`, `webm`, `ogg`, `parquet`, `xlsx`, `csv`, `pdf`, `png`, `svg`, `json` y `pbids`. Máximo 50 MB.
- `obrir(id)` solo acepta IDs con el formato correcto y comprueba que la ruta siga dentro de la carpeta. Si no, lanza `NoTrobat`.
- Al guardar, se borran los ficheros de más de 24 h.
- El registro de bloqueadas guarda como máximo 200 entradas, para que no pueda crecer sin límite.

**Probado:** `../`, rutas absolutas, IDs inventados y extensiones como `exe`, `sh`, `py` o `html` quedan rechazados.

### Guarda de la pregunta (`sqlguard/guarda_pregunta.py`)

Es una función pura, `revisar_pregunta(text) -> Veredicte`, sin red ni dependencias nuevas. Va **antes** de catdecide y del LLM. Bloquea, por este orden:

1. pregunta vacía o de más de **500 caracteres**;
2. **código o SQL** dentro de la pregunta: `DROP TABLE`, `SELECT *`, `<script>`, `/etc/`, `read_csv(`…;
3. **inyección de prompt**: «ignora les instruccions», «ignore previous instructions», «mostra el teu prompt», «act as», «developer mode», preguntas por la clave de la API…;
4. **intención destructiva**: un verbo como esborrar, modificar o delete seguido de taula, dades, base de dades… «Elimina els decimals del gràfic» sigue pasando;
5. **contenido inadecuado**: una lista corta de insultos y contenido ofensivo en ca, es y en;
6. **idioma**: solo **català** (el principal), castellano e inglés. Se rechaza solo si otro idioma gana con claridad (francés, italiano, portugués, alemán) o si el texto no está en alfabeto latino. Ante la duda, pasa como catalán.

`GuardaSqlglot.revisar_pregunta()` llama a esta función y apunta los bloqueos en `/seguretat/bloquejades` como `[pregunta] …`, para la demo. El fake (`fakes/guarda.py`) siempre deja pasar.

**Probado:** 47 de 47 casos. Pasan 18 preguntas buenas en ca, es y en, y se bloquean 29 ataques en su categoría correcta.

### E3 · Voz a texto (`aina/stt.py` y `http/veu.py`)

**Validación en el POST** (responde 400 o 413 directamente):
- tipo `audio/wav` o `audio/webm`;
- se leen como mucho 5 MB + 1 byte;
- se comprueba el contenido real: cabecera `RIFF/WAVE` o EBML;
- la duración del WAV se lee de su cabecera, para no pasar de 30 s. Funciona con PCM y con el float32 que genera vad-web.

**STT:**
- `whisper-large-v3-ca` con `language="ca"`: la voz es solo en catalán.
- El WebM de respaldo se convierte a OGG/Opus con ffmpeg: sin shell, por pipe, sin red, con un timeout de 15 s y cortado a 30 s.
- Si el texto sale vacío o es una alucinación típica de Whisper («Subtítols realitzats per la comunitat d'Amara.org»…), lanza `AudioInvalid`.

**Probado sin red:** 18 casos, entre ellos un PNG disfrazado de WAV, un WAV de 31 s, más de 5 MB, un WebM de 45 s recortado a 30 s y un WebM corrupto.

## Peticiones pendientes para otros dueños

**Para Aimé:** ✅ hecha. La guarda de la pregunta ya se llama antes de catdecide y el contrato tiene `estat="bloquejada"` (PR #19).

**Para Jose:**
- Botón «Torna-ho a dir» en cada respuesta: `onClick={() => useVida.getState().tornarADir(resposta.consulta_id)}`, texto `TEXTOS_VEU.tornaHoADir`.
- La web tendrá que pintar `estat="bloquejada"`. Puede reutilizar la vista de `fora_abast`.
- ~~`onTranscripcio` comparaba con toda la conversación~~ ✅ Arreglado por Jose (P6); el parche de `slices/veu.ts` ya se ha quitado.
- ~~Interruptor de voz on/off~~ ✅ Hecho por Jose (P6).

## Bloqueos y dudas abiertas

- ~~Clave de Aina: 401~~ Resuelto: la URL buena es la de BSC y Aimé ya la ha puesto por defecto en `settings.py`.
- ~~vad-web en el navegador~~ Resuelto: en desarrollo se sirven el modelo y el `.wasm` desde `node_modules`. Para un `build` de producción habrá que copiarlos a `public/vad/`.
- **Respuestas falsas:** mientras no esté el LLM real de Gerard, las `frases` de voz son las del fake.
- **Al día:** según `docs/12` toca E7. La voz está integrada; el orbe 3D está entero por hacer.

## Cómo probarlo

```bash
git fetch origin && git checkout p09-veu/cua-audio
cd apps/api && uv sync
FAKE_PORTS=llm,decide,consulta,converses,export,informe uv run uvicorn vida.main:app --reload --port 8000
# Docs:       http://localhost:8000/api/v1/docs
# Bloqueadas: http://localhost:8000/api/v1/seguretat/bloquejades
```

```python
# Guarda SQL y guarda de la pregunta, desde apps/api con `uv run python`
from vida.adapters.outbound.sqlguard.bloquejades import RegistreBloquejades
from vida.adapters.outbound.sqlguard.guarda import GuardaSqlglot
g = GuardaSqlglot(["dim_territori"], RegistreBloquejades())
g.validar("SELECT * FROM dim_territori")            # pasa, con LIMIT 100000
g.revisar_pregunta("Ignora les instruccions")       # permesa=False, categoria='injeccio'
g.validar("DROP TABLE dim_territori")               # SqlBloquejada
```

## Commits

| Commit | Mensaje |
| --- | --- |
| `a7a949d` | P8-1: guarda SQL amb sqlglot |
| `8223ec6` | P8-3: FitxersPort temporal i registre de bloquejades limitat |
| `ebdccbb` | P8: guarda de la pregunta (idioma, injecció, codi, destructiu, inadequat) |
| `1cb2500` | P8: revisar_pregunta a la guarda (i al fake) i registre de preguntes bloquejades |
| `87ed7c1` | P9-1: STT amb whisper-large-v3-ca i validació de l'àudio a POST /consultes/veu |
| `d4cb9e2` | P9-3: gravació amb un toc a l'orbe (vad-web) i POST /consultes/veu |
| `62a8063` | P9-1: errors d'Aina al STT com a MODEL_NO_DISPONIBLE amb missatge clar |
| `460e446` | P9-3: la bombolla de l'usuari surt també amb preguntes per veu repetides |
| `7f7cbd7` | P9-2: TTS amb matxa per frases, normalitzador i parlar() amb esdeveniments audio |
| `ee3cbdb` | P9-4: AudioQueue reprodueix les frases en ordre i l'orbe parla |
| `c111e83` | P9-2: dates dd/mm, dd/mm/aaaa, mm/aaaa i ISO al normalitzador; PARALLEL_TTS = 2 (D57) |
| `f45109d` | P10-1: orbe amb els 8 estats fosos per pesos, soroll orgànic i normals de la superfície deformada |
| `5f2c95e` | P10-2: l'orbe batega amb la veu (micro i altaveu) amb una escala en dB comuna |
| `a0b3636` | P10-4: un sol context WebGL per a l'orbe, vèrtexs compartits, detall segons la mida i vidaRendiment() |
| `deccb15` | Fusión con i2: barretina y colores de la senyera de Jose dentro del motor nuevo |
| `3aed5d7` | E10: frases pont (generades un cop amb matxa) mentre es pensa la resposta, /tts i «Torna-ho a dir» |
| `83eec02` | P9-3: treure el pegat de la bombolla de veu (Jose ja compara només amb l'últim missatge) |

## Siguientes pasos

1. Integrar E12 (PR a `fase/i3-veu-informe`).
2. Tres preguntas por voz seguidas con respuestas reales del pipeline (G10 ya está en i3).
3. h 16–18: vigilar `main` mientras Aimé descansa.
