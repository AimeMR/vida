# Progreso de Enric · seguridad y voz

Estado a 11 de diciembre de 2026, tarde. Todo está en la rama `p09-veu/stt`, que lleva apiladas las ramas de las tareas anteriores. Sale de `fase/i2-text`.

## Resumen

| # | Tarea | Rama | Estado |
| --- | --- | --- | --- |
| E1 · P8-1 | Guarda SQL con sqlglot | `p08-seguretat/guarda-sql` | ✅ Hecha y verificada |
| E2 · P8-3 | `FitxersPort` + registro de bloqueadas | `p08-seguretat/fitxers` | ✅ Hecha y verificada |
| P8 (extra) | Guarda de la pregunta: idioma, inyección, código, destrucción, contenido inadecuado | `p08-seguretat/guarda-pregunta` | ✅ Hecha · ⏳ falta que Aimé la llame (petición abajo) |
| E3 · P9-1 | STT con whisper + `POST /consultes/veu` | `p09-veu/stt` | ✅ Código verificado sin red · ❌ falta la prueba real (la clave de Aina da 401) |
| E11 | `GET /seguretat/bloquejades` | — | ✅ Ya funciona: el endpoint lee el registro de la guarda |
| E4 · P9-2 | TTS por frases + normalizador + `/audio/{id}` | — | Pendiente |
| E5 · P9-3 | Grabación + toque en el orbe | — | Diseño hecho: tocar para empezar y parar, corte a 1,2 s de silencio y a 30 s |
| E6–E9 | Cola de audio, orbe 3D, rendimiento | — | Pendiente |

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

**Para Aimé** (para que la guarda de la pregunta funcione de verdad):

```
[PETICIÓ] para: Aimé · ficheros: packages/contracts/openapi.yaml, domain/models.py,
          application/ports.py, application/respondre_pregunta.py
qué:
 1. Contrato (rama contract/…): añadir "bloquejada" a EstatResposta.
    El motivo en catalán va en text_resposta: no hace falta ningún campo nuevo.
 2. models.py: Veredicte(permesa, idioma: "ca"|"es"|"en"|None, categoria, motiu).
 3. ports.py: GuardaSQLPort.revisar_pregunta(text, consulta_id=None) -> Veredicte.
    (Ya está implementado en GuardaSqlglot y en FakeGuarda; hoy usan el Veredicte de
    sqlguard/guarda_pregunta.py y se cambiará al de models.py).
 4. respondre_pregunta.py, en _respondre(), justo antes de decisio.classificar():
      v = self.guarda.revisar_pregunta(p.pregunta, p.consulta_id)
      if not v.permesa:
          return self._resposta(p, temps, estat="bloquejada", text=v.motiu), [], None
por qué: P8 · filtro de idioma, inyección, código, destrucción y contenido inadecuado
bloquea: no
```

**Para Jose:** la web tendrá que pintar `estat="bloquejada"`. Puede reutilizar la vista de `fora_abast`.

## Bloqueos y dudas abiertas

- **Clave de Aina: 401 «Invalid API key»** en `https://api.helmcode.com/v1`, que es el valor por defecto de `settings.py`. La guía de modelos usa `https://hackathon-api.applied-intelligence.bsc.es/v1`. Hay que confirmar qué URL y qué clave usa el equipo. Sin esto no hay ni Whisper ni Matxa reales.
- **vad-web en el navegador** necesita su modelo (1,8 MB) y el `.wasm` de onnxruntime (unos 10 MB). Hay tres opciones:
  - servirlos desde `node_modules` (solo con `pnpm dev`);
  - copiarlos a `public/vad/`;
  - prescindir de vad-web y detectar el silencio por volumen.

  Está por decidir.
- **Retraso:** según `docs/12`, a esta hora tocaría estar en E6. Voy unas 2 tareas por detrás. La guarda de la pregunta es trabajo extra.

## Cómo probarlo

```bash
git fetch origin && git checkout p09-veu/stt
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

## Siguientes pasos

1. Arreglar la clave de Aina y hacer la prueba real de Whisper.
2. E5 y E6: grabar con un toque en el orbe y reproducir la respuesta frase a frase.
3. E4: Matxa TTS por frases y `GET /audio/{id}`.
4. E7: shaders del orbe antes de la integración i4 (h 18).
