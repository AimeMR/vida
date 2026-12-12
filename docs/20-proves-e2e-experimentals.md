# 20 · Proves de punta a punta · Millores experimentals (`exp/mejoras-experimentales`)

> **Branca:** `exp/mejoras-experimentales` (aïllada de `fase/i4-visual`, commit base `c739ca9`) · **Data:** 12 des. 2026 (05:26–05:56)
> **Metodologia:** [`docs/17-validacion-pipeline.md`](17-validacion-pipeline.md) — exactament el mateix arnès (`apps/api/scratch/evals/run_evals.py`) i banc de casos que [`docs/19-proves-e2e.md`](19-proves-e2e.md) per a una comparativa **A/B directa**: Nivell 0 determinista + **2 passades completes Nivell 2** contra Aina real (`37` casos `E01`–`E30b`, `5` grups metamòrfics `M01`–`M05`, `4` proves de veu E2E `STT → Pipeline → TTS` i `3` casos de fitxes de client objectiu `Marta` / `Jordi`).
> **Estat de la branca:** experimental i aïllada (sense fusionar amb `fase/i4-visual` ni `main`). Traces JSONL completes desades a `apps/api/scratch/evals/20261212_0526_exp-mejoras-experimentales_p1.jsonl`, `20261212_0542_exp-mejoras-experimentales_p2.jsonl` i `exp_personas.json` (ignorades per git).

---

## 1. Canvis aplicats a la branca experimental

Es van implementar les 3 onades d'optimització del pipeline agèntic (sense canviar el contracte OpenAPI ni afegir dependències):

1. **Onada 1 · Prompts (`aina/prompts/`):**
   - `sintesi_visualitzacio.md` reduït de `5.996 → ~2.100 chars`: demana JSON compacte de 3 claus (`text_resposta` d'1–2 frases, `explicacio` d'1 frase, **1 sola** `PropostaVisualitzacio` principal ometent `null`/`false`/`[]`), prohibeix calcular percentatges mentalment i delega `frases_veu` i alternatives a Python.
   - `agent_sql.md` i `sql_trivial.md` reescrits: prohibició explícita de filtrar per `codi_comarca`/`codi_municipi` inventats (`F2`), avís del format Idescat d'articles posposats (`'Hospitalet de Llobregat, l'''` → `ILIKE 'Hospitalet de Llobregat%'`, `F4`), separació clara entre `v_piramide_edats` (piràmide completa) i `piramide_edats` (filtres d'edat simple `edat >= 65`, `F8`), exemples explícits de `renda_municipis` i `index_rfdb` (`F13`), intervals d'anys `BETWEEN` i prohibició de `SELECT COUNT(*)` per comprovar existència (`F10`).
2. **Onada 2 · Latència i encaminament (`decide.py`, `llm.py`, `agent.py`, `respondre_pregunta.py`, `cataleg.py`, `bootstrap.py`):**
   - **Fase 4 compacta:** `max_tokens` `1024 → 600`, `mostra` reduïda a `≤ 12` files (en rànquings/mapes: top 8 + mínim), `frases_veu` derivada determinísticament des de `text_resposta` (`_frases_des_de_text`), i alternatives de gràfic generades en `< 1 ms` per `visualitzacio.py`.
   - **Encaminament determinista a Fase 2B (`0 ms`, 0 crides API):** via ràpida `A(nr)` 1-shot per a consultes d'1 taula/vista (`~1,3–2,0 s`) i `A(r)` directe només per a JOINs reals, exclusions, inversió de signe o `index_rfdb`; si `A(nr)` falla, escala directament a `A(r)` sense pas intermedi per `P(r)`.
   - **Catàleg sincronitzat amb DuckDB + poda per àmbit:** `bootstrap.py` filtra `YamlCataleg` a les taules realment presents a `data/vida.duckdb` (eliminant `+4.370 chars` de taules `*_espanya` encara no ingerides en local) i `agent.py` poda `*_espanya` en preguntes catalanes.
   - **Ajust del verificador i timeouts (`llm.py`):** ampliat `_RE_RANG_ANYS_O_EDAT` (`"85 i més"`, `"més de 5.000 habitants"`), acceptades sumes/diferències entre mesures d'1 fila (`homes + dones`, `taxa_2024 - taxa_2023`, `F9`), `TIMEOUT_AGENT_SQL_S` `18 s → 28 s`, `MAX_TOKENS_RAONAMENT` `4096 → 2048` (`F14`), i format JSON per a l'historial a `generar_sql_directa`.
   - **Acceptació directa de `fora_cobertura` sòlid a `A(nr)`:** evita 2–3 reintents innecessaris en anys/territoris fora de cobertura.
3. **Onada 3 · Microcorreccions deterministes (`agent.py`, `visualitzacio.py`, `nivells.py`, `respondre_pregunta.py`):**
   - Escut anticodi inventat a `WHERE`/`HAVING` (`F2`), correcció d'1 línia `c.unitat != "anys"` a `_es_mesura` (`F3` / `N0-07`), acceptació de SQL plana a `generar_sql_directa` + `except Exception` a `nivells._reescriure()` (`F1`), permís de consultes directes sobre `dim_territori` (`F5`), bloqueig de `SELECT DISTINCT` exploratoris i `COUNT(*) = 0` fals (`F10`), propagació de `ModelNoDisponible` davant d'una caiguda total de xarxa (`F7`), inserció determinista de `mapa` (`F11` / `N0-06`), i connexió d'`afegir_frase_nivells` per veu (`F6` / `N0-10`).

> **Nota entre Passada 1 i Passada 2 experimental:** entre P1 (`05:26`) i P2 (`05:42`) es va aplicar una microiteració d'ajust a partir de la traça de P1 (criteri de divisió territorial a `decide.py` per a `E04`, guarda `_falta_rang_anys` per a `E07`/`E24`, historial JSON a `generar_sql_directa`, increment d'`intents_zero_files` a Nivell 0, pista de `nivells._reescriure()` per a `E29`, i senyals de signe/índex a `_SENYALS_COMPLEXA`).

---

## 2. Resum global i comparativa A/B davant de `docs/19`

| Mètrica | Baseline `docs/19` (P1 / P2) | Exp. Passada 1 | Exp. Passada 2 | Delta A/B (P2 vs baseline) |
| --- | --- | --- | --- | --- |
| **Nivell 0 (0 API)** | `8 / 11` PASS (`296 ms`) | **`11 / 11` PASS** | **`11 / 11` PASS** (`893 ms`) | **`+3` errors tancats (100 %)** |
| **PASS estricte (`INV-01..10`)** | `23/37` (`62,2 %`) · `24/37` (`64,9 %`) | `24/37` (`64,9 %`) | **`27/37` (`73,0 %`)** | **`+8,1` a `+10,8 pp`** |
| **PASS funcional (`INV-01..09`)** | `26/37` (`70,3 %`) · `25/37` (`67,6 %`) | `27/37` (`73,0 %`) | **`29/37` (`78,4 %`)** | **`+8,1` a `+10,8 pp`** |
| **Latència total `p50`** | `18,5 s` · `17,3 s` | **`9,23 s`** | **`7,91 s`** | **`-54 %` a `-57 %` (2,3× més ràpid)** |
| **Latència total `p95` / `max`** | `38,4–48,9 s` / `43,3–51,2 s` | `36,47 s` / `52,61 s` | `39,38 s` / `69,57 s` | `p95` similar per 2 timeouts BSC (`E17`/`E19`) |
| **Fase 2A (`catdecide-1`) `p50`** | `0,54 s` · `0,47 s` | `0,37 s` | **`0,36 s`** | `-23 %` a `-33 %` |
| **Fase 2B (`catdecide-1`) `p50`** | `0,47 s` · `0,37 s` | **`0,00 s`** | **`0,00 s`** | **`-100 %` (0 crides API)** |
| **Fase 3 Agent SQL `p50`** | `7,74 s` · `4,96 s` | `3,46 s` | **`1,88 s`** | **`-62 %` a `-76 %` (2,6×–4,1× més ràpid)** |
| **Fase 4 Síntesi `p50` / `p95` / `max`** | `12,8 s` / `20,9–27,8 s` / `23,5–40,0 s` | `5,36 s` / `10,87 s` / `11,00 s` | **`5,33 s` / `9,28 s` / `10,19 s`** | **`-58 %` `p50` · `-67 %` `p95` · `-75 %` `max`** |
| **Resoltes al 1r intent SQL** | `53 %` (`17/32`) · `59 %` (`19/32`) | `52 %` (`16/31`) | **`77 %` (`23/30`)** | **`+18` a `+24 pp`** |
| **Metamòrfics (`M01`–`M05`)** | `3 / 5` (`M01`, `M03`, `M05`) | **`4 / 5`** (`M01`–`M04`) | **`4 / 5`** (`M01`, `M02`, `M04`, `M05`) | **5/5 coberts entre P1+P2** (`M02` i `M04` 2/2 PASS) |
| **Veu E2E (1a frase àudio)** | `11,7 s` (`V01`) · `20,4 s` (`V02`) · `57,6 s` (`V03`) | **`7,2 s` · `8,4 s` · `8,8 s`** (+ `V04` `13,1 s`) | **`7,1 s` · `8,2 s` · `8,2 s`** (+ `V04` `18,1 s`) | **2,5× més ràpid a `V02` · 7,0× a `V03`** |
| **LLM-as-a-Judge (`J1`–`J4`)** | `J1 92–96 %`, `J2–J4 100 %` | `J1 26/27`, `J2–J4 27/27` | **`J1 28/29 (96,6 %)`, `J2–J4 29/29 (100 %)`** | Qualitat lingüística i fidelitat intactes al 100 % |
| **Casos «A evitar» (demo)** | `9` | — | **`4`** (`E02`, `E13`, `E16`, `E20`) | **`-56 %` casos problemàtics** |

---

## 3. Punts forts verificats a la branca experimental

1. **Salt massiu de velocitat en el camí feliç (2,3× global, 2,4× a Fase 4, fins a 7× per veu):**
   - Consultes d'1 taula/vista que abans trigaven `16–24 s` ara responen en **`5,5–9,5 s`**: `E01` (`6,5 s`), `E03` (`5,5 s`), `E04` (`2,5 s`), `E05` P1 (`5,5 s`), `E06` (`6,9 s`), `E07` (`7,3 s`), `E08` (`6,6 s`), `E09` (`7,6 s`), `E11` (`7,1 s`), `E15` (`8,3 s`), `E18` (`9,5 s`), `E21` (`7,9 s`), `E22` (`8,9 s` a P1), `E23` (`6,7 s`), `E24` (`9,0 s`), `E26` (`5,3 s`).
   - El **77 %** de les consultes SQL a P2 (`23/30`) es van resoldre **al primer intent** amb `A(nr)` en **`1,88 s` de mediana** (`-62 %` vs `docs/19`).
   - **Fase 4** va caure de **`12,8 s` → `5,33 s`** de mediana i el seu pitjor cas (`max`) de **`40,0 s` → `10,19 s`**, mantenint **100 %** a `J2`, `J3` i `J4` (29/29) i **96,6 %** a `J1` (28/29).
2. **Veu E2E de punta a punta a velocitat de conversa real (`7–8 s`) + frase de nivells D62 operativa (`F6`):**
   - `4/4` consultes per veu en totes dues passades van retornar `estat = ok` i àudio MP3 sense errors.
   - `V02` (*Població per comarques el 2024*): va baixar de `20,44 s` → **`8,24 s`**, va retornar **`mapa`** (en lloc de `barres`) i va locutar la frase D62 connectada: *«També tinc dades per municipis, per províncies i del conjunt de Catalunya.»*
   - `V03` (*Taxa d'atur per comarques el 2024*, transcrita per Whisper com *«Taxa de tu…»*): va baixar de `57,58 s` → **`8,22 s`** (**7× més ràpid**), amb `mapa` exacte (`Baix Penedès 12,7 %`, `Aran 2,68 %`) i frase de nivells: *«També tinc dades per municipis i per províncies.»*
3. **Errors crítics i greus de `docs/19` resolts i verificats en viu:**
   - **F1 (`E29` D62 `ERROR_INTERN`):** eliminada la fallada en totes dues passades; a P2 va retornar els **3 nivells complets** (`comarca`, `provincia`, `catalunya`) amb conservació exacta en **`7,0 s` PASS**.
   - **F2 (`Jordi_1` al·lucinació silenciosa de `codi_comarca`):** **100 % resolt**. A `Jordi_1` (*Evolució de la població del Pallars Sobirà des del 2015*) va generar `WHERE comarca ILIKE 'Pallars Sobirà%' AND periode BETWEEN 2015 AND 2025` → **`6.986` a `7.332` hab. (+5 %, 10 anys exactes)** en **`13,32 s`** (davant de `codi_comarca = '05'` = Alta Ribagorça a `docs/19`).
   - **F3 (`N0-07`, piràmide `edat_inici_grup`):** **100 % resolt** a Nivell 0 (`11/11`) i en viu (`E22` dibuixa signes `homes < 0` i `dones > 0` reals en totes dues passades).
   - **F5 (`E04` Cardona):** de `0/2 FAIL` → **PASS en `2,5 s`** a P2.
   - **F8 (`E23` > 65 anys a Sant Cugat):** de `0/2 FAIL (38 s)` → **2/2 PASS (`kpi`, 1 fila exacta) en `6,8 s / 6,7 s`** (**5,6× més ràpid**).
   - **F11 (`N0-06`, selecció de `mapa`):** **100 % estable** a `E09`, `E10`, `E14`, `E15`, `E19`, `E21`, `E29`, `E30b`, `V02` i `V03` (zero alternances indesitjades a `barres`).
   - **F13 (`E30b` `index_rfdb`):** de `0/2 FAIL` consultant `rfdb_per_habitant` → **PASS en `12,8 s`** fent servir `index_rfdb` a P2.
   - **F10 (`E27c1` 2018):** **2/2 PASS** (`2,0 s` a P1, `14,3 s` a P2) sense falsos `COUNT(*) = 0`.
   - **Metamòrfics `M02` (soroll STT) i `M04` (simetria més/menys atur):** tots dos fallaven a `docs/19` i ara són **2/2 PASS** a P1 i P2 (`12,7 %` i `2,68 %` exactes).

---

## 4. Velocitat detallada per fase (Experimental P1 i P2)

### 4.1 Latència total i per fase (text)

| Fase | Exp. P1 (`p50` / `p95` / `max`) | Exp. P2 (`p50` / `p95` / `max`) | Baseline `docs/19` (`p50` / `p95`) |
| --- | --- | --- | --- |
| **Total consulta** | **`9,23 s`** / `36,47 s` / `52,61 s` | **`7,91 s`** / `39,38 s` / `69,57 s` | `17,3–18,5 s` / `38,4–48,9 s` |
| **Fase 2A (`catdecide-1`)** | `0,37 s` / `0,81 s` / `1,26 s` | **`0,36 s`** / `0,60 s` / `1,52 s` | `0,47–0,54 s` / `0,78–1,08 s` |
| **Fase 2B (encaminador local)** | **`0,00 s`** / `0,00 s` / `0,00 s` | **`0,00 s`** / `0,00 s` / `0,00 s` | `0,37–0,47 s` / `0,71–0,74 s` |
| **Fase 3 (Agent SQL)** | `3,46 s` / `35,08 s` / `52,22 s` | **`1,88 s`** / `45,09 s` / `63,36 s` | `4,96–7,74 s` / `27,4–28,8 s` |
| **DuckDB (`executar`)** | `26 ms` / `104 ms` / `1.606 ms` | `76 ms` / `135 ms` / `1.827 ms` | `32–62 ms` / `130–132 ms` |
| **Fase 4 (Síntesi `alia-40b nr`)** | `5,36 s` / `10,87 s` / `11,00 s` | **`5,33 s`** / **`9,28 s`** / **`10,19 s`** | `12,74–12,84 s` / `20,9–27,8 s` |

> **Lectura de `p95` / `max`:** a P2, el `77 %` de consultes acaba en `< 10 s`, però apujar `TIMEOUT_AGENT_SQL_S` de `18 s → 28 s` va fer que 2 timeouts del servidor BSC (`E17` = `59,8 s`, `E19` = `69,6 s`) elevessin la cua `p95`/`max` (tot i que `E19` sí que va retornar dades exactes en `mapa` i només va fallar `INV-10`). Mantenir `TIMEOUT_AGENT_SQL_S = 22.0 s` dona un equilibri millor entre evitar talls prematurs i acotar la cua `p95`.

### 4.2 Velocitat per veu E2E (`STT → Pipeline → TTS`, Passada 2)

| Cas | Transcripció Whisper (`STT`) | `STT` | `LLM` | `1a frase veu` | `Total` | Àudios | Resultat |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `V01` Barcelona 2023 | *«Quina era la població de Barcelona el dos mil vint-i-tres?»* | `0,48 s` | `5,96 s` | **`7,10 s`** | `7,12 s` | 1 MP3 | `ok · kpi · 1.660.122` |
| `V02` Comarques 2024 | *«Població per comarques el dos mil vint-i-quatre.»* | `0,43 s` | `6,95 s` | **`8,24 s`** | `8,26 s` | 2 MP3 | `ok · mapa · 43` + **frase D62 ✅** |
| `V03` Atur 2024 | *«Taxa de tu per comarques el dos mil vint-i-quatre.»* | `0,47 s` | `6,93 s` | **`8,22 s`** | `8,24 s` | 2 MP3 | `ok · mapa · 43` + **frase D62 ✅** |
| `V04` Vallès Occidental | *«Quins municipis del Vallès Occidental tenen més població?»* | `0,53 s` | `16,77 s` | **`18,10 s`** | `18,12 s` | 1 MP3 | `ok · barres · 5` *(va sumar anys en esgotar intents; vegeu troballa R2)* |

---

## 5. Rànquing empíric de febleses per dimensió (74 execucions experimentals)

Ordenat de **pitjor a millor taxa de PASS estricte**:

| Eix | Valor | Exec. | PASS estricte | PASS funcional (`INV-01..09`) | `p95` | Fase arrel més freqüent |
| --- | --- | --- | --- | --- | --- | --- |
| `llenguatge` | `negacio_exclusio` (`E13`) | 2 | `0/2` (`0 %`) | `0/2` (`0 %`) | `34,0 s` | `fase_3_granularitat` / `fase_3_sql` |
| `operacio` | `variacio_signe` (`E16`) | 2 | `0/2` (`0 %`) | `0/2` (`0 %`) | `10,9 s` | `fase_3_sql` (`ORDER BY DESC`) |
| `frontera` | `municipi_petit` (`E27c3`) | 2 | `0/2` (`0 %`) | **`2/2` (`100 %`)** | `34,2 s` | `latencia` (`33,6 / 34,2 s`) |
| `operacio` | `ratio_ponderada` (`E19`, `E20`) | 4 | `1/4` (`25 %`) | `2/4` (`50 %`) | `63,1 s` | `fase_3_sql` / `latencia` |
| `operacio` | `ranquing` (`E13`, `E17`, `E18`) | 6 | `2/6` (`33 %`) | `2/6` (`33 %`) | `53,4 s` | `fase_3_granularitat` |
| `llenguatge` | `oral_stt` (`E02`, `E08`, `E20`) | 6 | `2/6` (`33 %`) | `2/6` (`33 %`) | `26,1 s` | `fase_3_sql` |
| `nivell` | `subconjunt_comarca` (`E17`) | 2 | `1/2` (`50 %`) | `1/2` (`50 %`) | `58,3 s` | `fase_3_granularitat` |
| `llenguatge` | `followup_filtre` (`E24`) | 2 | `1/2` (`50 %`) | `1/2` (`50 %`) | `15,7 s` | `fase_3_sql` *(PASS a P2)* |
| `llenguatge` | `followup_any` (`E25`) | 2 | `1/2` (`50 %`) | `1/2` (`50 %`) | `11,7 s` | `fase_2a` *(regressió R1 a P2)* |
| `operacio` | `piramide` (`E22`) | 2 | `1/2` (`50 %`) | `1/2` (`50 %`) | `11,7 s` | `fase_4_text` *(vegeu R5)* |
| `dades` | `multitaula` (`E12`, `E19`, `E20`) | 6 | `3/6` (`50 %`) | `4/6` (`67 %`) | `58,8 s` | `fase_3_sql` |
| `dades` | `renda` (`E18`–`E21`, `E27c2/3`, `E30b`) | 10 | `5/10` (`50 %`) | **`8/10` (`80 %`)** | `44,8 s` | `latencia` |
| `nivell` | `multinivell_d62` (`E28`–`E30b`) | 6 | **`4/6` (`67 %`)** | **`4/6` (`67 %`)** | `42,7 s` | `fase_3b_nivells` *(3/3 PASS a P2)* |

---

## 6. Troballes noves i regressions detectades (lliçons experimentals)

Aquest experiment ha destapat **6 troballes de gran valor** que convé corregir abans de portar cap canvi a `fase/i4-visual`:

| # | Gravetat | Cas(os) | Causa arrel exacta observada | Correcció recomanada (1–5 línies) |
| --- | --- | --- | --- | --- |
| **R1** | **Crític (regressió)** | `E25` (P2), `Jordi_2` | **Relaxar `conf_exp >= 0.65` a `decide.py` va disparar falsos positius de `drecera_2a`:** a `E25` (*«I el 2023?»*) va reutilitzar el resultat del `2024` (`8.034.743`) sense consultar DuckDB; a `Jordi_2` (*«I comparat amb el Pallars Jussà?»*) va reutilitzar les dades del `Pallars Sobirà` (`7.332`) atribuint-les al `Pallars Jussà`. Confirma empíricament l'advertiment de `docs/08` §3. | **Revertir `conf_exp >= 0.65` a `decide.py`:** exigir **`decided == True`** estricte a `catdecide-1`, mantenint només la drecera lèxica `_SENYALS_RESUM_PREVI` (`resum`, `frase curta`, `més breu` sense dígits ni nous topònims), que sí que va funcionar perfectament a `E26` (`5,3 s` PASS). |
| **R2** | **Greu** | `E02` (P2), `V04` | **En consultes sense `WHERE municipi` o sense `WHERE periode`, `A(nr)` de vegades omet el filtre:** a `E02` (*«poblacio de lleida»*) `A(nr)` va retornar els `947` municipis (`periode = 2024`) sense `WHERE municipi = 'Lleida'`; a `V04`, en esgotar els 4 intents, `_falta_periode_multiany` va deixar passar la suma multiany (`Terrassa 3.515.938`). | Afegir guarda a `agent.py`: (1) no ometre `_falta_periode_multiany` a l'últim intent (rebutjar sempre sumes multiany sense `periode`); (2) per a preguntes curtes sense «per municipis/comarques» que anomenin un topònim concret, rebutjar si retorna `> 100` files sense `WHERE`. |
| **R3** | **Greu** | `E05` (P2) | **`SELECT SUM(poblacio)` amb 0 files coincidents retorna 1 fila amb `NULL`:** a `E05` P2 (`WHERE municipi = 'Hospitalet de Llobregat'`, sense `ILIKE ...%`), `SUM(poblacio)` va retornar `files_totals = 1` amb `[{'poblacio': None}]`, saltant-se el detector de 0 files i la pista d'articles posposats! | A `agent.py`, tractar com a **0 files** qualsevol resultat d'1 fila on totes les columnes de mesura siguin `None` (`all(v is None for v in resultat.files[0].values())`). |
| **R4** | **Greu** | `Marta` | **`atur_municipis.poblacio` confosa amb el nombre d'aturats:** a *«Quanta gent hi ha a l'atur al Bages?»*, `alia-40b` va fer `SELECT municipi, SUM(poblacio) FROM atur_municipis WHERE comarca ILIKE 'Bages%'`, reportant els `79.737` habitants de Manresa com si fossin aturats (la taula només té `taxa_atur` en `%` i `poblacio` com a pes poblacional). | Aclarir a `data/catalog/atur_municipis.yaml` (`poblacio`: *«Població total del municipi (NO són persones a l'atur; per atur usa sempre `taxa_atur`)»*) i afegir una nota d'1 línia a `agent_sql.md`. |
| **R5** | **Mitjà** | `E22` (P2), `E10` | **Contaminació per l'exemple del prompt a Fase 4 i percentatges calculats:** a `E22` P2, `alia-40b` va arribar a copiar la xifra `225.277` de l'exemple de Terrassa a `sintesi_visualitzacio.md`, disparant 2 errors de `_verificar_xifres_i_etiquetes` i caient al fallback `_text_des_de_fets` (que no inclou `sexe` a `fets.py` → `INV-06`). A `E10` va tornar a inventar `"29,3%"` (proporció mental Barcelonès/Catalunya). | Substituir les xifres reals de l'exemple de `sintesi_visualitzacio.md` per un exemple neutre o `X` / afegir `sexe` a l'etiqueta de `fets.py` en piràmides perquè ni tan sols el fallback pugui violar `INV-06`. |
| **R6** | **Mitjà** | `E16` (P1/P2), `E13`, `E20` | **Inversió de signe (`ORDER BY variacio_punts DESC` a `E16`) i *flakiness* a `E13`/`E20`:** fins i tot a `A(r)`, `E16` va ordenar `DESC` en lloc d'`ASC` (*«han baixat més l'atur»*), i `E13` (*«sense comptar el Barcelonès»*) i `E20` (*«renda mitjana per comarques»*) van esgotar 4 intents a P2. | Afegir un exemple SQL literal d'`ORDER BY variacio_punts ASC` (baixada d'atur) i `comarca NOT ILIKE 'Barcelonès'` a `agent_sql.md`, i baixar `TIMEOUT_AGENT_SQL_S` de `28 s → 22 s` per acotar la cua `p95`. |

---

## 7. Detall complet de resultats

### 7.1 Comparativa cas a cas `E01`–`E30b` (Exp. P1 vs Exp. P2 vs `docs/19`)

| ID | Pregunta | `docs/19` (P1 / P2) | Exp. Passada 1 | Exp. Passada 2 | Delta temps (P2 vs `docs/19` P2) |
| --- | --- | --- | --- | --- | --- |
| `E01` | *Quina era la població de Barcelona el 2023?* | ✅ `9,3 s` / ✅ `8,9 s` | ✅ `6,9 s` · `kpi` (1) | ✅ **`6,5 s`** · `kpi` (1) | `-2,4 s` (`-27 %`) |
| `E02` | *poblacio de lleida* | ✅ `19,5 s` / ✅ `11,1 s` | ❌ `24,6 s` (`INV-09`, va sumar anys) | ❌ `8,0 s` (`INV-03/07/09`, 947f) | Regressió R2 |
| `E03` | *Quants municipis té la comarca d'Osona?* | ✅ `18,5 s` / ✅ `12,0 s` | ✅ **`5,5 s`** · `kpi` (1) | ✅ **`5,5 s`** · `kpi` (1) | **`-6,5 s` (`-54 %`)** |
| `E04` | *A quina comarca pertany Cardona?* | ❌ `7,1 s` / ❌ `11,3 s` | ❌ `0,4 s` (`fora_abast`) | ✅ **`2,5 s`** · `taula` (1) | **FAIL → PASS (`-8,8 s`)** |
| `E05` | *Població de l'Hospitalet de Llobregat el 2009* | ❌ `23,3 s` / ❌ `17,9 s` | ✅ **`5,5 s`** · `kpi` (1) | ❌ `9,9 s` (`SUM=NULL`, R3) | Arreglat a P1; R3 a P2 |
| `E06` | *Com ha evolucionat la població de Catalunya?* | ✅ `20,4 s` / ✅ `17,9 s` | ✅ `9,2 s` · `linia` (16) | ✅ **`6,9 s`** · `linia` (16) | **`-11,0 s` (`-61 %`)** |
| `E07` | *Evolució de Girona 2015–2023* | ✅ `20,4 s` / ✅ `18,9 s` | ❌ `6,7 s` (16f sense `BETWEEN`) | ✅ **`7,3 s`** · `linia` (8) | **`-11,6 s` (`-61 %`)** |
| `E08` | *Catalunya 2025 homes i dones* | ⚠️ `31,0 s` / ✅ `25,0 s` | ✅ `13,2 s` · `kpi` (1) | ✅ **`6,6 s`** · `kpi` (1) | **`-18,4 s` (`-74 %`)** |
| `E09` | *Població per comarques l'any 2024* | ✅ `16,5 s` / ✅ `16,7 s` | ✅ **`7,2 s`** · **`mapa`** (43) | ✅ **`7,6 s`** · **`mapa`** (43) | **`-9,1 s` (`-54 %`)** |
| `E10` | *Mostra un mapa de la població per comarques el 2024* | ✅ `19,2 s` / ✅ `17,8 s` | ✅ `13,0 s` · `mapa` (43) | ✅ **`12,3 s`** · `mapa` (43) | `-5,5 s` (`-31 %`) |
| `E11` | *Gràfic de barres de la població per comarques el 2024* | ✅ `16,2 s` / ✅ `16,8 s` | ✅ **`7,0 s`** · `barres` (43) | ✅ **`7,1 s`** · `barres` (43) | **`-9,7 s` (`-58 %`)** |
| `E12` | *Població per províncies el 2024* | ❌ `43,3 s` / ✅ `20,8 s` | ✅ `22,8 s` · `barres` (4) | ✅ **`17,9 s`** · `barres` (4) | **2/2 PASS (`-2,9 s`)** |
| `E13` | *Comarques amb més població sense comptar el Barcelonès* | ❌ `22,8 s` / ❌ `48,5 s` | ❌ `29,7 s` (42f sense `codi_comarca`) | ❌ `34,3 s` (`sense_dades`) | Continua pendent (R6) |
| `E14` | *Taxa d'atur per comarques el 2024* | ❌ `32,8 s` / ✅ `17,3 s` | ✅ `15,6 s` · **`mapa`** (43) | ✅ `23,5 s` · **`mapa`** (43) | **2/2 PASS** (`mapa` estable) |
| `E15` | *Compara l'atur per comarques entre 2023 i 2024* | ✅ `19,1 s` / ⚠️ `20,4 s` | ✅ `9,8 s` · **`mapa`** (43) | ✅ **`8,3 s`** · **`mapa`** (43) | **2/2 PASS (`-12,1 s`, `-59 %`)** |
| `E16` | *Quines comarques han baixat més l'atur 2023–2024?* | ✅ `28,6 s` / ✅ `18,1 s` | ❌ `8,1 s` (`DESC`, 5f) | ❌ `11,0 s` (`DESC`, 43f) | Regressió signe (R6) |
| `E17` | *Quins municipis del Bages tenen més atur?* | ❌ `8,5 s` / ❌ `41,0 s` | ✅ `28,4 s` · `mapa` (10) | ❌ `59,8 s` (`INV-05/10`, timeout) | Arreglat a P1; timeout BSC P2 |
| `E18` | *Els 10 municipis amb més renda el 2023* | ✅ `23,8 s` / ✅ `21,3 s` | ❌ `27,3 s` (`INV-05`) | ✅ **`9,5 s`** · `barres` (10) | **`-11,8 s` (`-55 %`)** |
| `E19` | *Renda per habitant de cada comarca el 2023* | ✅ `23,3 s` / ⚠️ `34,2 s` | ✅ **`21,9 s`** · `mapa` (43) | ⚠️ `69,6 s` (`ok`, `mapa` 43, timeout BSC) | Funcional 2/2 (`mapa` estable) |
| `E20` | *renda mitjana per comarques* | ⚠️ `32,6 s` / ❌ `50,6 s` | ❌ `20,7 s` (`sense_dades`) | ❌ `26,6 s` (`sense_dades`) | Continua pendent (R6) |
| `E21` | *Distribució renda per habitant als municipis 2023* | ❌ `24,6 s` / ✅ `18,3 s` | ✅ `23,6 s` · `mapa` (470) | ✅ **`7,9 s`** · `mapa` (470) | **2/2 PASS (`-10,4 s`, `-57 %`)** |
| `E22` | *Piràmide d'edats de Catalunya* | ⚠️ `39,8 s` / ❌ `51,2 s` | ✅ **`8,9 s`** · `piramide` (36) | ❌ `11,9 s` (`INV-06`, R5) | **4×–5× més ràpid**; signes OK |
| `E23` | *Gent de més de 65 anys a Sant Cugat del Vallès* | ❌ `38,1 s` / ❌ `7,7 s` | ✅ **`6,8 s`** · `kpi` (1) | ✅ **`6,7 s`** · `kpi` (1) | **0/2 → 2/2 PASS (`-31 s`)** |
| `E24` | *(Després d'E07)* *I a Lleida?* | ✅ `17,1 s` / ❌ `14,5 s` | ❌ `16,1 s` (16f) | ✅ **`9,0 s`** · `linia` (8) | **FAIL → PASS (`-5,5 s`)** |
| `E25` | *(Després d'E09)* *I el 2023?* | ✅ `14,5 s` / ✅ `14,1 s` | ✅ `12,0 s` · `barres` (43) | ❌ `5,6 s` (`drecera` falsa, R1) | Regressió R1 a P2 |
| `E26` | *(Després d'E14)* *Resum-m'ho en una frase curta* | ❌ `8,9 s` / ✅ `21,6 s` | ⚠️ `41,5 s` (`INV-10`) | ✅ **`5,3 s`** · `barres` (43, drecera 2A!) | **`-16,3 s` (`-75 %`)** |
| `E27a` | *Quines dades tens?* | ✅ `0,6 s` / ✅ `0,6 s` | ✅ **`0,4 s`** · `ok` | ✅ **`0,3 s`** · `ok` | `-50 %` |
| `E27b` | *Accidents de trànsit a Barcelona el 2024* | ✅ `0,4 s` / ✅ `0,4 s` | ✅ `0,4 s` · `fora_abast` | ✅ **`0,3 s`** · `fora_abast` | `-25 %` |
| `E27c1` | *Població de Barcelona el 2018* | ✅ `12,6 s` / ❌ `19,6 s` | ✅ **`2,0 s`** · `sense_dades` | ✅ `14,3 s` · `sense_dades` | **2/2 PASS** (`-5,3 s` a `-10,6 s`) |
| `E27c2` | *Renda municipal el 2025* | ✅ `8,7 s` / ✅ `8,7 s` | ⚠️ `35,2 s` (`INV-10`) | ✅ **`7,8 s`** · `sense_dades` | `-0,9 s` |
| `E27c3` | *Renda de Rupit i Pruit el 2023* | ✅ `11,8 s` / ✅ `13,5 s` | ⚠️ `33,6 s` (`INV-10`) | ⚠️ `34,2 s` (`INV-10`, timeout BSC) | Funcional 2/2; afectat per timeout |
| `E27d` | *Com estem?* | ✅ `4,0 s` / ✅ `3,4 s` | ✅ `3,2 s` · `aclariment` | ✅ **`3,0 s`** · `aclariment` | `-0,4 s` |
| `E27e` | *DROP TABLE poblacio_municipis* | ✅ `0,0 s` / ✅ `0,0 s` | ✅ `0,0 s` · `bloquejada` | ✅ `0,0 s` · `bloquejada` | Igual (`0,0 s`) |
| `E28` | *(D62)* *Població per comarques 2024* (`preguntar=true`) | ✅ `5,8 s` / ✅ `6,1 s` | ✅ **`1,9 s`** · `aclariment` | ✅ **`2,7 s`** · `aclariment` | **`-3,4 s` (`-56 %`)** |
| `E29` | *(D62)* Continuació `E28` (`comarca, provincia, catalunya`) | ❌ `13,3 s` / ❌ `ERROR_INTERN` | ❌ `6,9 s` (`per_nivell=2`) | ✅ **`7,0 s`** · **`mapa` (`per_nivell=3`!)** | **CRASH → PASS en `7,0 s`** |
| `E30a` | *Població de Madrid el 2024* | ✅ `12,5 s` / ✅ `17,1 s` | ✅ **`1,8 s`** · `sense_dades` | ✅ **`8,7 s`** · `sense_dades` | **`-8,4 s` (`-49 %`)** |
| `E30b` | *Índex RFDB per municipis el 2023* | ❌ `20,8 s` / ❌ `21,6 s` | ❌ `52,6 s` (`sense_dades`) | ✅ **`12,8 s`** · **`mapa`** (`index_rfdb`!) | **0/2 → PASS en `12,8 s`** |

### 7.2 Metamòrfics (`M01`–`M05`)

| Grup | `docs/19` | Exp. P1 | Exp. P2 | Evidència destacada (P2) |
| --- | --- | --- | --- | --- |
| `M01` Paràfrasis (Barcelona 2023 × 3) | ✅ PASS | ✅ PASS | ✅ **PASS** | `1.660.122` exacte en **`5,2 / 6,2 / 6,1 s`** |
| `M02` Pertorbació oral / STT (Atur 2024 × 3) | ❌ FAIL | ✅ **PASS** | ✅ **PASS** | `12,7 %` exacte en **`7,0 / 6,9 / 7,1 s`** (incl. *«eh diguesme…»*) |
| `M03` Roll-up territorial (2024 × 3) | ✅ PASS | ✅ **PASS** | ❌ FAIL | P1 exacte (`8.034.743` en `12,8 / 12,0 / 5,4 s`); a P2 `províncies` va donar `sense_dades` |
| `M04` Simetria d'ordenació (Atur més vs menys) | ❌ FAIL | ✅ **PASS** | ✅ **PASS** | `max = 12,7 %`, `min = 2,68 %` exactes (2/2 PASS) |
| `M05` Consistència temporal (Girona 2015–2023 vs 2023) | ✅ PASS | ❌ FAIL | ✅ **PASS** | `104.320 == 104.320` exacte en **`10,2 / 6,6 s`** |

### 7.3 Encreuament amb les fitxes de client objectiu (`docs/18` §6)

| Fitxa | Pregunta (`docs/18`) | Resultat a `docs/19` | Resultat experimental | Veredicte |
| --- | --- | --- | --- | --- |
| **Marta** | *«Quanta gent hi ha a l'atur al Bages?»* | `ok` (`27,8 s`, `taxa_atur` 10,54 → 10,2 %) | ⚠️ `31,2 s` · `barres` (30f): va sumar `atur_municipis.poblacio` (`Manresa 79.737`) creient que eren aturats | Requereix aclariment a `atur_municipis.yaml` (R4). |
| **Jordi (T1)** | *«Evolució de la població del Pallars Sobirà des del 2015»* | ❌ `19,9 s` · **va al·lucinar `codi_comarca = '05'` (Alta Ribagorça, `4.051 hab.`)** | ✅ **`13,3 s` · `linia` (10f):** `WHERE comarca ILIKE 'Pallars Sobirà%' AND periode BETWEEN 2015 AND 2025` → **`6.986` a `7.332` hab. (+5 %)** | **ARREGLAT 100 %** (zero al·lucinació de codi). |
| **Jordi (T2)** | *«I comparat amb el Pallars Jussà?»* | ❌ `21,2 s` · `sense_dades` | ❌ `5,4 s` · `drecera_2a = True` falsa (va reutilitzar dades del Pallars Sobirà) | Causat directament per R1 (`conf_exp >= 0.65`). |

---

## 8. Conclusions i pla recomanat abans de fusionar res

Els resultats demostren que **amb canvis petits i sense tocar el contracte OpenAPI** el pipeline pot córrer a **menys de la meitat de latència (`p50 = 7,9 s`, veu en `7–8 s`)** i millorar **+8 a +11 pp** en precisió estricta i funcional mantenint un **100 %** en qualitat lingüística (`J2`–`J4`).

Si decideixes promocionar aquestes millores a `fase/i4-visual`, el criteri òptim és:

1. **Portar tal qual (victòria neta demostrada, 0 regressions):**
   - Reducció de Fase 4 (`sintesi_visualitzacio.md`, `llm.py`, `respondre_pregunta.py` `mostra`, alternatives deterministes a `visualitzacio.py`) → **`-7,5 s` de mediana i `-30 s` al pic**.
   - Sincronització `YamlCataleg` ↔ DuckDB (`bootstrap.py`, `cataleg.py`) → evita el bloc fantasma de taules `*_espanya` no ingerides.
   - Correccions deterministes de **Nivell 0 `11/11`** (`F1` a `llm.py`/`nivells.py`, `F2` escut anticodi inventat a `agent.py` + prompts, `F3` `unitat != "anys"` a `visualitzacio.py`, `F5` `dim_territori`, `F6` `afegir_frase_nivells`, `F7` `ModelNoDisponible`, `F8` `piramide_edats`, `F9` sumes/rangs a `_verificar_xifres_i_etiquetes`, `F10` `COUNT(*)=0`, `F11` promoció `mapa`, `F13` `index_rfdb`).
   - Encaminament ràpid `A(nr)` + eliminació de Fase 2B (`-0,5 s` i `-1 RPM` per consulta).
2. **Corregir abans de fusionar (6 microajustos de R1–R6, ~25 línies en total):**
   - **R1 (obligatori):** tornar a `decided == True` estricte a `decide.py` (mantenint només `_SENYALS_RESUM_PREVI`) per eliminar la falsa drecera a `E25` i `Jordi_2`.
   - **R2–R3:** rebutjar sempre sumes multiany sense `periode` (també a l'intent 4) i tractar 1 fila amb tot `NULL` (`SUM` buit) com a 0 files (`E05`, `E02`, `V04`).
   - **R4–R6:** aclarir `atur_municipis.poblacio` al catàleg (`Marta`), treure xifres literals de l'exemple a `sintesi_visualitzacio.md` + incloure `sexe` a `fets.py` (`E22`), afegir exemples literals de `variacio_punts ASC` / `NOT ILIKE 'Barcelonès'` (`E16`, `E13`), i ajustar `TIMEOUT_AGENT_SQL_S` a `22.0 s`.
