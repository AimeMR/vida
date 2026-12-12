# Progrés de l'Enric · seguretat i veu

Estat a 12 de desembre de 2026. Veu (E3–E6), orbe (E7–E9), E10 i E12 estan integrats a `fase/i3-veu-informe`. Ara es treballa a la branca `p08-seguretat/nivells` (E13).

## Resum

| # | Tasca | Branca | Estat |
| --- | --- | --- | --- |
| E1 · P8-1 | Guarda SQL amb sqlglot | `p08-seguretat/guarda-sql` | ✅ Feta i verificada |
| E2 · P8-3 | `FitxersPort` + registre de bloquejades | `p08-seguretat/fitxers` | ✅ Feta i verificada |
| P8 (extra) | Guarda de la pregunta: idioma, injecció, codi, destrucció, contingut inadequat | `p08-seguretat/guarda-pregunta` | ✅ Feta i integrada: l'Aimé la crida abans de catdecide (PR #19, estat `bloquejada`) |
| E3 · P9-1 | STT amb whisper + `POST /consultes/veu` | `p09-veu/stt` | ✅ Integrada i provada amb Aina real: transcriu bé en 1,2–1,6 s |
| E4 · P9-2 | TTS per frases + normalitzador + `/audio/{id}` | `p09-veu/tts-frases`, `p09-veu/tts-ajustos` | ✅ Feta i integrada: dates `dd/mm` i `dd/mm/aaaa` provades amb matxa i whisper reals, `Semaphore(2)`, primera frase a 1,15 s |
| E5 · P9-3 | Gravació amb vad-web + toc a l'orbe | `p09-veu/gravacio` | ✅ Integrada i provada al navegador: grava, talla a 1,2 s de silenci i transcriu |
| E6 · P9-4 | `AudioQueue` + `nivellAudio` | `p09-veu/cua-audio` | ✅ Feta i integrada: escoltada al navegador, dues frases en ordre. Repetir amb l'LLM real del Gerard |
| E7 · P10-1 | `OrbScene` + shaders amb els 8 estats | `p10-orbe/shader` | ✅ Integrada (PR #31): fos entre estats per pesos, soroll orgànic, normals de la superfície deformada, amb la barretina i els colors de la senyera del Jose |
| E8 · P10-2 | L'orbe batega amb `nivellAudio` | `p10-orbe/audio` | ✅ Integrada (PR #31): escala en dB comuna per a micro i altaveu (`voice/nivell.ts`); el micro només compta amb veu |
| E9 · P10-4 | Rendiment (sense frames de més de 33 ms) | `p10-orbe/rendiment` | ✅ Integrada (PR #31) i mesurada: 0 frames de més de 33 ms, mediana 4 ms, màxim 6 ms (`vidaRendiment()`) |
| E10 (extra) | Frases pont + «Torna-ho a dir» | `p09-veu/pont` | ✅ Integrada (PR #36) i escoltada al navegador: 5 frases generades una vegada amb matxa, frase pont a 1,2 s i 9 s si la resposta tarda, `/tts` i `tornarADir()`. Falta el botó (petició al Jose) |
| E11 | `GET /seguretat/bloquejades` | — | ✅ Funciona: l'endpoint llegeix el registre de la guarda |
| E12 | Guarda SQL de qualitat: sense `SELECT *` ni `LIMIT` sense `ORDER BY` en consultes per territori | `p08-seguretat/guarda-territori` | ✅ Integrada (PR #47): 9 SQL dolentes rebutjades sense apuntar-se com a atac; «població per comarques» dona les 43 |
| E13 | Nivells (D62): la SQL d'agregació passa la guarda; extra de veu | `p08-seguretat/nivells` | 🟡 **Part 1 integrada (PR #55):** la SQL real de `sql_agregada()` (A20) passa la guarda sense apuntar-se (comarca 43, província 4, Catalunya 1, atur ponderat, renda per quocient). Abans, la forma de `docs/16` §3.2 (`WITH base AS (…) … JOIN dim_territori … GROUP BY ALL`) i 9 variants passen sense apuntar-se (43 comarques, 4 províncies, Catalunya, atur ponderat, renda per quocient…); els 20 tipus d'atac de `docs/09` continuen bloquejats. A més: tancat un forat de la llista blanca amb les CTE i E12 entén `GROUP BY ALL`. **Part 2 (veu, extra):** la meva peça feta: `passos/veu.py::afegir_frase_nivells()` afegeix «També tinc dades per comarques, per províncies i del conjunt de Catalunya.» a partir de `nivells_disponibles` (provada amb la sortida real d'A20). Falta que el Gerard la cridi a la Fase 3b (G12) |

**Verificació:**
- `make check` en verd, tant a la branca com després de fusionar-la de prova amb l'últim `fase/i2-text`.
- Quatre scripts de recorregut a `apps/api/scratch/` (ignorat per git), tots `TOT OK`.

## Què fa cada part

### E1 · Guarda SQL (`adapters/outbound/sqlguard/guarda.py`)

Tota SQL que genera l'LLM passa per aquí abans d'executar-se. Només deixa passar:

- **una sola sentència** de lectura: `SELECT`, `WITH … SELECT` o `UNION`;
- **sense escriptura ni configuració**: `INSERT`, `UPDATE`, `DELETE`, `DROP`, `CREATE`, `ALTER`, `ATTACH`, `COPY`, `PRAGMA`, `SET`, `INSTALL`, `LOAD`, `CALL`, `EXPORT`, `SELECT … INTO`;
- **sense funcions de fitxer, xarxa o sistema**: `read_csv*`, `read_parquet`, `read_json*`, `read_text`, `glob`, `getenv`, `duckdb_*()`, `*_scan`… Tampoc `FROM '/etc/passwd'`;
- **només les 8 taules i vistes del catàleg**, més les CTE de la mateixa consulta. S'accepta `main.` i es bloquegen `information_schema` i qualsevol altre esquema;
- **`LIMIT 100000`**: s'afegeix si falta i es rebaixa si és més gran.

La SQL que es retorna no porta comentaris. Cada bloqueig s'apunta al registre i llança `SqlBloquejada` amb el motiu en català.

**Provat:**
- 28 atacs bloquejats, entre els quals `; DROP`, injeccions dins de CTE i subconsultes, `LATERAL read_csv` i rutes entre cometes.
- 5 consultes vàlides que passen i s'executen contra `data/vida.duckdb`.

### E2 · Fitxers temporals (`adapters/outbound/fitxers/temporals.py`) i registre (`sqlguard/bloquejades.py`)

- IDs amb `secrets.token_urlsafe(16)`. L'usuari no dona mai una ruta.
- Llista blanca d'extensions: `wav`, `mp3`, `webm`, `ogg`, `parquet`, `xlsx`, `csv`, `pdf`, `png`, `svg`, `json` i `pbids`. Màxim 50 MB.
- `obrir(id)` només accepta IDs amb el format correcte i comprova que la ruta continuï dins de la carpeta. Si no, llança `NoTrobat`.
- En desar, s'esborren els fitxers de més de 24 h.
- El registre de bloquejades desa com a màxim 200 entrades, perquè no pugui créixer sense límit.

**Provat:** `../`, rutes absolutes, IDs inventats i extensions com `exe`, `sh`, `py` o `html` queden rebutjats.

### Guarda de la pregunta (`sqlguard/guarda_pregunta.py`)

És una funció pura, `revisar_pregunta(text) -> Veredicte`, sense xarxa ni dependències noves. Va **abans** de catdecide i de l'LLM. Bloqueja, per aquest ordre:

1. pregunta buida o de més de **500 caràcters**;
2. **codi o SQL** dins de la pregunta: `DROP TABLE`, `SELECT *`, `<script>`, `/etc/`, `read_csv(`…;
3. **injecció de prompt**: «ignora les instruccions», «ignore previous instructions», «mostra el teu prompt», «act as», «developer mode», preguntes per la clau de l'API…;
4. **intenció destructiva**: un verb com esborrar, modificar o delete seguit de taula, dades, base de dades… «Elimina els decimals del gràfic» continua passant;
5. **contingut inadequat**: una llista curta d'insults i contingut ofensiu en ca, es i en;
6. **idioma**: només **català** (el principal), castellà i anglès. Es rebutja només si un altre idioma guanya amb claredat (francès, italià, portuguès, alemany) o si el text no és en alfabet llatí. En cas de dubte, passa com a català.

`GuardaSqlglot.revisar_pregunta()` crida aquesta funció i apunta els bloquejos a `/seguretat/bloquejades` com a `[pregunta] …`, per a la demo. El fake (`fakes/guarda.py`) sempre deixa passar.

**Provat:** 47 de 47 casos. Passen 18 preguntes bones en ca, es i en, i es bloquegen 29 atacs en la seva categoria correcta.

### E3 · Veu a text (`aina/stt.py` i `http/veu.py`)

**Validació al POST** (respon 400 o 413 directament):
- tipus `audio/wav` o `audio/webm`;
- es llegeixen com a màxim 5 MB + 1 byte;
- es comprova el contingut real: capçalera `RIFF/WAVE` o EBML;
- la durada del WAV es llegeix de la seva capçalera, per no passar de 30 s. Funciona amb PCM i amb el float32 que genera vad-web.

**STT:**
- `whisper-large-v3-ca` amb `language="ca"`: la veu és només en català.
- El WebM de suport es converteix a OGG/Opus amb ffmpeg: sense shell, per pipe, sense xarxa, amb un timeout de 15 s i tallat a 30 s.
- Si el text surt buit o és una al·lucinació típica de Whisper («Subtítols realitzats per la comunitat d'Amara.org»…), llança `AudioInvalid`.

**Provat sense xarxa:** 18 casos, entre els quals un PNG disfressat de WAV, un WAV de 31 s, més de 5 MB, un WebM de 45 s retallat a 30 s i un WebM corrupte.

## Peticions pendents per a altres responsables

**Per a l'Aimé:**
- ~~Cridar la guarda de la pregunta~~ ✅ Fet (PR #19, `estat="bloquejada"`).
- Actualitzar `docs/12`: E9 ✅ (mesurada: 0 frames de més de 33 ms), E12 ✅ (PR #47), E13 part 1 ✅.
- `apps/web/AGENTS.md` diu «allibera geometries, materials i renderer en desmuntar»: des d'E9 l'orbe fa servir expressament un sol renderer compartit (`orb/motorOrbe.ts`).
- ~~Passar `sql_agregada()` per la guarda~~ ✅ Passa (6 casos reals, cap apuntat com a atac).
- `docs/12`: E13 (1) ✅ (PR #55); E13 (2) a l'espera de G12.

**Per al Gerard (G12, `respondre_pregunta.py`):**
- Per veu no es pregunta per nivells (`docs/16` §6.4): amb `p.resposta_veu`, no retornar `aclariment` de nivells; respondre al nivell demanat.
- Abans de `_llancar_veu`, si la resposta té `nivells_disponibles`: `frases = passos_veu.afegir_frase_nivells(frases, resposta.nivells_disponibles)`. Retorna les frases igual si no hi ha altres nivells.
- «i per províncies?» per veu: 2A ho tracta com un seguiment (*follow-up*) amb `consulta_origen_id` (§6.4).
- Vist a la prova de veu: «Quina comarca té la taxa d'atur més alta?» va respondre amb 2023 (13,29 %) encara que hi ha 2024 (12,7 %). L'agent hauria d'agafar l'últim període.

**Per al Jose:**
- Botó «Torna-ho a dir» a cada resposta: `onClick={() => useVida.getState().tornarADir(resposta.consulta_id)}`, text `TEXTOS_VEU.tornaHoADir`.
- La web haurà de pintar `estat="bloquejada"`. Pot reutilitzar la vista de `fora_abast`.
- ~~`onTranscripcio` comparava amb tota la conversa~~ ✅ Arreglat pel Jose (P6); el pegat de `slices/veu.ts` ja s'ha tret.
- ~~Interruptor de veu on/off~~ ✅ Fet pel Jose (P6).

## Bloquejos i dubtes oberts

- ~~Clau d'Aina: 401~~ Resolt: la URL bona és la del BSC i l'Aimé ja l'ha posada per defecte a `settings.py`.
- ~~vad-web al navegador~~ Resolt: en desenvolupament se serveixen el model i el `.wasm` des de `node_modules`. Per a un `build` de producció caldrà copiar-los a `public/vad/`.
- ~~Respostes falses~~ Resolt: el pipeline real del Gerard (G10) ja és a i3.
- **Forat de la llista blanca, tancat a E13.** La guarda d'E1 tractava com a CTE qualsevol taula amb el nom d'una CTE, però a `WITH x AS (SELECT * FROM x)` DuckDB llegeix la taula real `x`. Provat a la base real (només lectura): `sqlite_master` (llista de taules) i `pg_settings` (configuració de DuckDB) passaven la guarda. Sense secrets ni escriptura, però trencava la llista blanca. Ara una CTE només compta allà on DuckDB la veu; si no, la taula ha de ser al catàleg, i l'intent s'apunta com a atac.

## Com provar-ho

```bash
git fetch origin && git checkout p09-veu/cua-audio
cd apps/api && uv sync
FAKE_PORTS=llm,decide,consulta,converses,export,informe uv run uvicorn vida.main:app --reload --port 8000
# Docs:       http://localhost:8000/api/v1/docs
# Bloquejades: http://localhost:8000/api/v1/seguretat/bloquejades
```

```python
# Guarda SQL i guarda de la pregunta, des d'apps/api amb `uv run python`
from vida.adapters.outbound.sqlguard.bloquejades import RegistreBloquejades
from vida.adapters.outbound.sqlguard.guarda import GuardaSqlglot
g = GuardaSqlglot(["dim_territori"], RegistreBloquejades())
g.validar("SELECT * FROM dim_territori")            # passa, amb LIMIT 100000
g.revisar_pregunta("Ignora les instruccions")       # permesa=False, categoria='injeccio'
g.validar("DROP TABLE dim_territori")               # SqlBloquejada
```

## Commits

| Commit | Missatge |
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
| `deccb15` | Fusió amb i2: barretina i colors de la senyera del Jose dins del motor nou |
| `3aed5d7` | E10: frases pont (generades un cop amb matxa) mentre es pensa la resposta, /tts i «Torna-ho a dir» |
| `83eec02` | P9-3: treure el pegat de la bombolla de veu (Jose ja compara només amb l'últim missatge) |
| `8bc73ec` | E12: la guarda rebutja SELECT * i LIMIT sense ORDER BY en consultes per territori, sense apuntar-ho com a atac |
| `0bff229` | E13: la SQL d'agregació de nivells passa la guarda; les CTE tenen l'abast de DuckDB; E12 entén GROUP BY ALL |

## Passos següents

1. ~~E13 part 1~~ ✅ (PR #55).
2. E13 part 2: la meva peça ✅; quan G12 sigui a i3, comprovar per veu «També tinc dades per…» i «i per províncies?».
3. ~~Tres preguntes per veu seguides~~ ✅ amb el pipeline real (`scratch/provar_tres_veu.py`): «Quanta població té Girona?» → 108.352; «I Lleida?» (seguiment) → 147.369; «Quina comarca té la taxa d'atur més alta?» → Baix Penedès. Transcripció < 1,5 s, primer àudio a 14–21 s (el tapen les frases pont). Falta repetir-ho al navegador amb micròfon.
4. E9: si el portàtil de la demo no és aquest, mesurar-ho allà amb `vidaRendiment()`.
5. h 16–18: vigilar `main` (última comprovació: sense PR oberts a `main`).
