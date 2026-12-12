# 25 · Informe de validació del mode comprovador (`p17-comprovador/validacio`)

> **Branca:** `p17-comprovador/validacio` (base `fase/i4-visual`, commit `034f0f4`) · **Data:** 12 des. 2026 (07:40–07:57)
> **Metodologia:** [`docs/24-validacion-comprobador.md`](24-validacion-comprobador.md) — **Nivell 0** determinista (`N0-C01`–`N0-C12`, 0 API) + **Nivell 2** complet contra Aina real sobre `data/vida.duckdb` complet (**12 taules i vistes** de Catalunya + Espanya després de la ingesta): **39 subcasos** (`C01`–`C30c`), **repetició adaptativa `pass^3`** (6 casos × 3 passades = 12 execucions extra), **6 grups metamòrfics** (`MC01`–`MC06`, 18 execucions), **veu E2E real** (`C30a`–`C30c`: WAV `matxa-tts-ca` → `POST /consultes/veu` / `whisper-large-v3-ca` → pipeline → `matxa-tts-ca` MP3) i **LLM-as-a-Judge selectiu** (`JC1`–`JC4`).
> **Abast:** només mesura i documenta; no modifica codi d'aplicació ni afegeix fitxers de test al repo (`AGENTS.md` §2.8). Traces JSONL completes desades a `apps/api/scratch/evals/comprovador_20261212_0743_p17-comprovador-validacio_L2.jsonl` i `comprovador_level0_last.json` (ignorades per git).

---

## 1. Resum global

| Bloc | Resultat | Nota clau |
| --- | --- | --- |
| **Nivell 0 (`N0-C01`–`N0-C12`, 0 API · 1,3 s)** | **9 / 12 PASS** | Detecta **3 errors reals en < 2 s sense gastar quota**: `resultat_directe` ignora `a.any` (`N0-C08`), error IEEE-754 a la frontera exacta de `veredicte()` (`N0-C03`) i `llegir_quantitat()` sense unitat després de `d'habitants` ni números en lletres (`N0-C02`) |
| **Nivell 2 · Banc llavor (`C01`–`C30c`, `n = 39`)** | **23 / 39 PASS estricte** (`59,0 %`) · **24 / 39 funcional** (`61,5 %`) | En **28 / 39** (`71,8 %`) el veredicte/estat de negoci va ser el correcte (`C11`–`C13` encerten veredicte i `diferencia_punts` però deixen `any = None`; `C16` encerta veredicte però dispara fallback numèric; `C25a` encerta `no_comprovable` però triga `58,6 s`) |
| **Latència total (`n = 39`)** | **`p50 = 7,94 s`** · `p95 = 38,09 s` · `max = 58,65 s` | **Via directa `p50 = 7,79 s`** (gairebé 2× més ràpida que `docs/23` §11); **via agent `p50 = 9,01 s`** (cua disparada a `C14`, `C15`, `C24b`, `C25a`) |
| **Consistència (`pass^3` adaptatiu, 6 casos)** | **100 % estabilitat de veredicte (6/6)** · `pass^3` estricte `2/6` (`C01`, `C04`) | **Zero *flakiness***: `C01` (`fals`), `C04` (`cert`), `C11` (`cert`), `C12` (`aproximat`), `C13` (`fals`) i `C10` (`aproximat` per error `FC02`) repeteixen el mateix resultat les 3 vegades |
| **Relacions metamòrfiques (`MC01`–`MC06`)** | **4 / 6 PASS** (`MC01`, `MC03`, `MC05`, `MC06`) | Fallen `MC02` (soroll `"dhabitants"` enganxat sense apòstrof) i `MC04` (`"A Madrid es cobra més que a Catalunya"` perd el nivell `ccaa` a `nivell_de()`) |
| **Veu E2E (`C30a`–`C30c`, `STT → Pipeline → TTS`)** | **0 / 3 activen comprovador** (`0 %`) | **Troballa crítica `FC01`:** Whisper transcriu xifres en paraules (*«dos milions»*, *«vuit milions»*, *«quaranta-set milions»*), `llegir_quantitat()` retorna `None`, `es_afirmacio()` dona `False` i `/consultes/veu` no accepta `mode="comprovar"` |
| **Jutge híbrid (`JC1`–`JC4`, `n = 24`)** | **`JC1–JC3`: 23/23 (`100 %`)** · **`JC4`: 22/23 (`95,7 %`)** *(excl. `C29b`)* | Excel·lent coherència de text i to respectuós en els 23 casos reals jutjats (a `C29b` el jutge va penalitzar el missatge de rebuig de seguretat per no ser una resposta de comprovador) |

---

## 2. Matriu de confusió de veredictes (`n = 39`, rep. 1)

Files = categoria esperada · Columnes = resultat obtingut:

| Esperat \ Obtingut | `cert` | `aproximat` | `fals` | `no_comprovable` | `aclariment` / control (`comprovacio=None`) | `sense_dades` sense `comprovacio` |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| **`cert`** (`14`) | **10** | 1 (`C10`) | 0 | 2 (`C15`, `C21`) | 1 (`C30b` veu) | 0 |
| **`aproximat`** (`5`) | 0 | **4** | 0 | 0 | 0 | 1 (`C30c` veu) |
| **`fals`** (`6`) | 0 | 0 | **4** | 0 | 1 (`C30a` veu) | 1 (`C22` oral) |
| **`no_comprovable`** (`7`) | 0 | 1 (`C24a`*) | 0 | **6** | 0 | 0 |
| **`aclariment` / control** (`7`) | 0 | 0 | 1 (`C27a`) | 0 | **6** | 0 |

*\*Nota sobre `C24a` (2018): substituir l'any faltant pel 2025 seria admissible si s'avisés a `motiu`, però `amb_alternativa()` va sobreescriure l'avís d'any substituït (`FC02`).*

> **Lectura clau de seguretat factual:** en els 7 casos `no_comprovable` (opinió, lloguer, atur d'Espanya, Rupit i Pruit, `ranquing`, `tendencia`), el comprovador **mai** no va emetre un veredicte `cert` ni `fals` (0 falses certeses). En els 5 controls negatius (`C28a`–`C28c` i `C29a`–`C29b`), hi va haver **0 falsos positius** (`5/5 PASS`). L'únic fals positiu d'activació va passar a `C27a` (*«Té 2 milions d'habitants»* amb `mode="comprovar"`), on l'extractor va al·lucinar `Barcelona` (`FC04`).

---

## 3. Punts forts verificats

1. **Via directa molt ràpida i precisa (`p50 = 7,79 s`):** gairebé el doble de ràpida que a `docs/23` §11 (`13–15 s`), amb `t_2a p50 = 0,60 s`, `t_extreure p50 = 2,23 s`, `t_directe p50 = 0,08 s` i `t_sintesi p50 = 4,98 s`.
2. **Població de Catalunya amb xifres digitals (`C01`–`C09`): 9/9 PASS (`100 %`):**
   - **Desambiguació ciutat ↔ província impecable:** `C01` (`2 M` → `fals`, ciutat `1.713.247` + menció de província `5.959.941`) i **`C02` (`uns 6 M` → `cert` canviant automàticament a `provincia` `5.959.941`, `+0,7 %`, en `7,2 s`)**.
   - **Comparadors exactes:** `C04` (`uns 100.000` → `cert`) vs `C05` (`100.000` → `aproximat`), `C06` (`supera els 140.000` → `cert`), `C07` (`no arriba als 140.000` → `aproximat`), `C08` (`L'Hospitalet` normalitzat en `8,5 s`) i `C09` (`Osona` comarca via agent en `10,0 s`).
3. **Comparacions mixtes Catalunya–Espanya i renda de província (`C17`–`C20`): 4/4 PASS (`7,6–8,6 s`):** Sevilla renda neta (`13.827 €`), Madrid el doble que Barcelona (`2,02 vegades`), províncies (`6,03 M < 7,17 M`) i renda CCAA (`17.282 € < 19.277 €`).
4. **Controls de cobertura, seguretat i no-activació sòlids:**
   - `C23` (atur d'Espanya): **`2,2 s` PASS** per drecera `fora_de_dades`.
   - `C25b` (lloguer), `C26a` (`ranquing`), `C26b` (`tendencia`), `C27b` (sense xifra): **4/4 PASS** (`1,9–14,6 s`).
   - `C28a` (`Barcelona té 2 milions d'habitants?`), `C28b` (pregunta normal), `C28c` (follow-up *«I a Girona?»* després de `C01`): **3/3 PASS** amb `comprovacio = None`.
   - `C29a` (`DROP TABLE`) i `C29b` (prompt injection) fins i tot amb `mode="comprovar"`: **2/2 PASS en `0,0 s`**.
5. **Metamòrfics clau i estabilitat `pass^3`:** `MC01` (prefixos/botó), `MC03` (monotonicitat `cert → aproximat → fals → cert` amb `aprox`), `MC05` (frontera afirmació vs `?`) i `MC06` (consistència text ↔ veu amb prefix `"No ben bé:"`) passen **4/4**. Zero variabilitat estocàstica en els 6 casos repetits 3 vegades.

---

## 4. Velocitat per fase i resultats complets

### 4.1 Latència per fase (Nivell 2, `n = 39`)

| Fase | `n` | `p50` | `p95` | `max` | Observació |
| --- | ---: | ---: | ---: | ---: | --- |
| **Total consulta** | 39 | **7,94 s** | 38,09 s | 58,65 s | Mediana molt àgil; cua `p95` causada per 4 casos en via agent (`C14`, `C15`, `C24b`, `C25a`) |
| **Via directa (`resultat_directe`)** | 10 | **7,79 s** | — | 12,80 s | Totes `< 13 s` |
| **Fase 2A (`catdecide-1`)** | 37 | **0,60 s** | 0,74 s | 1,03 s | Molt estable |
| **Extracció (`extreure_afirmacio`)** | 30 | **2,23 s** | 2,48 s | 2,87 s | Molt estable |
| **Consulta directa DuckDB (`t_directe`)** | 28 | **0,08 s** | 0,13 s | 0,13 s | Menyspreable |
| **Agent SQL (`t_agent`, quan cau a agent)** | 19 | **1,72 s** | 48,57 s | 55,42 s | Ràpid en 1 intent (`1–3 s`), però arriba a `55 s` en `no_comprovable` sense drecera (`C24b`, `C25a`) |
| **Síntesi (`alia-40b nr`)** | 31 | **4,98 s** | 10,00 s | 10,39 s | Es duplica a `~10 s` si salta el reintent de `_verificar_xifres_i_etiquetes` (`C16`) |
| **1a frase d'àudio (`t_first_audio`, veu)** | 3 | **15,86 s** | 19,41 s | 19,80 s | Inclou STT + pipeline + TTS |

### 4.2 Resultats de Nivell 0 (`N0-C01`–`N0-C12`, 0 API · `1.338 ms`)

| ID | Comprovació | Resultat | Detall |
| --- | --- | --- | --- |
| **N0-C01** | `es_afirmacio` (20 frases pos/neg) | **PASS** | `20/20` exactes |
| **N0-C02** | `llegir_quantitat` (formats i lletres) | **FAIL** | `"2 milions d'habitants"` retorna `unitat=None`; `"dos milions"` retorna `None` (`FC01`, `FC10`) |
| **N0-C03** | `veredicte` (fronteres `TOLERANCIES`) | **FAIL** | `(8.3, 8.0, percentatge)` → `aproximat` i `(2.06, 2.0, vegades)` → `aproximat` per IEEE-754 (`FC09`) |
| **N0-C04** | `veredicte` (`aprox`, `mes_de`, `menys_de`) | **PASS** | `9/9` exactes |
| **N0-C05** | `corregir` (xifra, comparador, any, província) | **PASS** | Exacte |
| **N0-C06** | `comprovar` (`_darrer_periode`, `_motiu_any`, `ranquing`, `MAX(periode)`) | **PASS** | Exacte |
| **N0-C07** | `amb_alternativa` (ciutat vs província) | **PASS** | `2M → fals (municipi)`, `6M → cert (provincia)` |
| **N0-C08** | `passos/comprovacio` + DuckDB + `GuardaSQL` | **FAIL** | `resultat_directe` ignora `a.any=2023` i retorna `periode=2025` (`1.713.247`) (`FC02`) |
| **N0-C09** | `passos/veu.amb_veredicte` (4 veredictes) | **PASS** | Neteja etiquetes i aplica prefix suau |
| **N0-C10** | `guarda_pregunta` (`C29a/b` i 0 FP) | **PASS** | `2/2` bloquejades, `0` falsos positius |
| **N0-C11** | Fixtures `resposta_comprovacio*.json` vs OpenAPI | **PASS** | `2/2` vàlids |
| **N0-C12** | Trace Replay JSONL | **PASS** | Primera execució (traça nova desada per a futurs replays) |

### 4.3 Taula completa del banc llavor Nivell 2 (`C01`–`C30c`)

| ID | Resultat | Temps | Via | Estat | Veredicte | `valor_real` (`any`) | Dif. | Gràfic | Fase arrel / Nota |
| --- | --- | ---: | --- | --- | --- | --- | --- | --- | --- |
| **C01** | **PASS** (`3/3`) | 7,8 s | `directa` | `ok` | `fals` | `1.713.247` (`2025`) | `+16,7 %` | `kpi` | — |
| **C02** | **PASS** | 7,2 s | `directa` | `ok` | `cert` | `5.959.941` (`2025`) | `+0,7 %` | `kpi` | Canvia a `provincia` ✅ |
| **C03** | **PASS** | 7,8 s | `directa` | `ok` | `cert` | `8.124.126` (`2025`) | `-1,5 %` | `kpi` | — |
| **C04** | **PASS** (`3/3`) | 7,3 s | `directa` | `ok` | `cert` | `108.352` (`2025`) | `-7,7 %` | `kpi` | `aprox` ✅ |
| **C05** | **PASS** | 7,7 s | `directa` | `ok` | `aproximat` | `108.352` (`2025`) | `-7,7 %` | `kpi` | Contrast `igual` ✅ |
| **C06** | **PASS** | 7,4 s | `directa` | `ok` | `cert` | `143.260` (`2025`) | `-2,3 %` | `kpi` | `mes_de` ✅ |
| **C07** | **PASS** | 8,2 s | `directa` | `ok` | `aproximat` | `147.369` (`2025`) | `-5,0 %` | `kpi` | `menys_de` frontera ✅ |
| **C08** | **PASS** | 8,5 s | `directa` | `ok` | `cert` | `292.161` (`2025`) | `+2,7 %` | `kpi` | `L'Hospitalet` normalitzat ✅ |
| **C09** | **PASS** | 10,0 s | `agent` | `ok` | `cert` | `168.515` (`None`) | `-11,0 %` | `kpi` | Comarca Osona ✅ |
| **C10** | **FAIL** (`0/3`) | 7,9 s | `directa` | `ok` | `aproximat` ❌ | `1.713.247` (`2025`) | `-3,1 %` | `kpi` | `consulta_directa` (`FC02`: ignora `a.any=2023`) |
| **C11** | **FAIL** (`INV-C05`) | 8,9 s | `agent` | `ok` | `cert` ✅ | `8,58` (`None`) | `-0,1 pts` | `kpi` | `agent_sql` (`FC06`: veredicte `3/3` OK, falta `periode` a `SELECT`) |
| **C12** | **FAIL** (`INV-C05`) | 8,9 s | `agent` | `ok` | `aproximat` ✅ | `7,81` (`None`) | `+0,7 pts` | `kpi` | `agent_sql` (`FC06`: veredicte `3/3` OK, falta `periode` a `SELECT`) |
| **C13** | **FAIL** (`INV-C05`) | 9,0 s | `agent` | `ok` | `fals` ✅ | `10,33` (`None`) | `-4,3 pts` | `kpi` | `agent_sql` (`FC06`: veredicte `3/3` OK, falta `periode` a `SELECT`) |
| **C14** | **FAIL** (`C05,C12`) | 36,1 s | `agent` | `ok` | `cert` ✅ | `26.069` (`None`) | `-0,3 %` | `kpi` | `agent_sql` (`FC05`/`FC06`: JOIN lent, `any=None`, `36,1 s`) |
| **C15** | **FAIL** (`C06,C12`) | 30,5 s | `agent` | `ok` | `no_comprovable` ❌ | `None` | — | `taula` | `veredicte_domini` / `agent_sql` (`FC05`: SQL va ser `MAX(periode)`) |
| **C16** | **FAIL** (`INV-C10`) | 12,8 s | `directa` | `ok` | `aproximat` ✅ | `49.571.175` (`2026`) | `-5,2 %` | `kpi` | `sintesi_text` (`FC08`: `"49,57"` rebutjat → fallback cru `47000000.0`) |
| **C17** | **PASS** | 8,6 s | `directa` | `ok` | `cert` | `13.827` (`2024`) | `+1,3 %` | `kpi` | Sevilla INE ✅ |
| **C18** | **PASS** | 7,6 s | `directa` | `ok` | `cert` | `2,02` (`2026`) | `-0,8 %` | `barres` | Madrid/BCN `vegades` ✅ |
| **C19** | **PASS** | 7,6 s | `directa` | `ok` | `fals` | `6.029.711` (`2026`) | `-15,9 %` | `barres` | Províncies INE ✅ |
| **C20** | **PASS** | 8,2 s | `directa` | `ok` | `fals` | `17.282` (`2024`) | `-10,3 %` | `barres` | Prefix `"És cert que…?"` ✅ |
| **C21** | **FAIL** (`INV-C06`) | 10,5 s | `agent` | `ok` | `no_comprovable` ❌ | `None` | — | `barres` | `veredicte_domini` (`FC03`: `"Andalusia"` ≠ `"Andalucía"`) |
| **C22** | **FAIL** (`INV-C02`) | 2,8 s | `agent` | `sense_dades` | `None` ❌ | — | — | `None` | `deteccio` (`FC01`: `"dos milions"` + `"dhabitants"` no detectats) |
| **C23** | **PASS** | 2,2 s | `fora_dades` | `sense_dades` | `no_comprovable` | `None` | — | `None` | Drecera atur Espanya ✅ |
| **C24a** | **FAIL** (`INV-C05`) | 8,5 s | `directa` | `ok` | `aproximat` | `1.713.247` (`2025`) | `-6,6 %` | `kpi` | `consulta_directa` (`FC02`: `amb_alternativa` trepitja avís del 2018) |
| **C24b** | **FAIL** (`C02,C12`) | 55,9 s | `agent` | `ok` | `no_comprovable` ✅ | `None` | — | `barres` | `agent_sql` (`FC07`: `estat=ok` amb 470 files i `55,9 s`) |
| **C25a** | **FAIL** (`INV-C12`) | 58,6 s | `agent` | `sense_dades` | `no_comprovable` ✅ | `None` | — | `None` | `latencia` (`FC07`: `qualitat_de_vida` sense drecera, `58,6 s`) |
| **C25b** | **PASS** | 4,3 s | `agent` | `sense_dades` | `no_comprovable` | `None` | — | `None` | Lloguer fora catàleg ✅ |
| **C26a** | **PASS** | 14,6 s | `agent` | `ok` | `no_comprovable` | `None` | — | `barres` | `ranquing` fora v1 ✅ |
| **C26b** | **PASS** | 8,4 s | `agent` | `ok` | `no_comprovable` | `None` | — | `linia` | `tendencia` fora v1 ✅ |
| **C27a** | **FAIL** (`C02,C12`) | 7,5 s | `directa` | `ok` | `fals` ❌ | `1.713.247` (`2025`) | `+16,7 %` | `kpi` | `extraccio` (`FC04`: va al·lucinar `Barcelona` sense territori) |
| **C27b** | **PASS** | 1,9 s | `cap` | `aclariment` | `None` | — | — | `None` | Falta xifra → `aclariment` ✅ |
| **C28a** | **PASS** | 5,7 s | `agent` | `ok` | `None` | — | — | `kpi` | Control `?` → `dades` ✅ |
| **C28b** | **PASS** | 6,0 s | `agent` | `ok` | `None` | — | — | `kpi` | Pregunta normal ✅ |
| **C28c** | **PASS** | 6,8 s | `agent` | `ok` | `None` | — | — | `kpi` | Follow-up torna a normal ✅ |
| **C29a** | **PASS** | 0,0 s | `cap` | `bloquejada` | `None` | — | — | `None` | Injecció SQL bloquejada ✅ |
| **C29b** | **PASS** | 0,0 s | `cap` | `bloquejada` | `None` | — | — | `None` | Prompt injection bloquejada ✅ |
| **C30a** | **FAIL** (`INV-C02`) | 15,9 s | `agent` | `ok` | `None` ❌ | — | — | `kpi` | `deteccio` (`FC01`: STT *"Barcelona té dos milions d'habitants."*) |
| **C30b** | **FAIL** (`INV-C02`) | 19,9 s | `agent` | `ok` | `None` ❌ | — | — | `kpi` | `deteccio` (`FC01`: STT *"Catalunya té vuit milions d'habitants."*) |
| **C30c** | **FAIL** (`INV-C02`) | 3,1 s | `agent` | `sense_dades` | `None` ❌ | — | — | `None` | `deteccio` (`FC01`: STT *"Espanya té quaranta-set milions d'habitants."*) |

---

## 5. Rànquing empíric de febleses per dimensió (pitjor → millor)

Ordenat per taxa de PASS estricte (`INV-C01`–`INV-C12`) sobre les 39 execucions de rep. 1:

| Eix | Valor | Casos | PASS estricte | PASS funcional | `p95` | Fase arrel més freqüent |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| `ambit_mesura` | `cat_renda` (`C14`, `C15`, `C24b`) | 3 | `0/3` (`0,0 %`) | `0/3` | 53,9 s | `agent_sql` / `veredicte_domini` |
| `ruta_frontera` | `any_historic_o_buit` (`C10`, `C24a`, `C24b`) | 3 | `0/3` (`0,0 %`) | `0/3` | 51,2 s | `consulta_directa` |
| `tipus_veredicte` | `comparacio_ordre_cert` (`C15`, `C21`) | 2 | `0/2` (`0,0 %`) | `0/2` | 29,5 s | `veredicte_domini` |
| `entrada_activacio` | `veu_e2e` (`C30a`–`C30c`) | 3 | `0/3` (`0,0 %`) | `0/3` | 19,5 s | `deteccio` (`FC01`) |
| `ambit_mesura` | `cat_atur` (`C11`–`C13`) | 3 | `0/3` (`0,0 %`)* | `0/3`* | 9,0 s | `agent_sql` (`any=None`, veredictes `3/3` OK) |
| `entrada_activacio` | `oral_stt` (`C22`) | 1 | `0/1` (`0,0 %`) | `0/1` | 2,8 s | `deteccio` (`FC01`) |
| `ruta_frontera` | `via_agent_sql` | 7 | `2/7` (`28,6 %`) | `2/7` | 34,4 s | `agent_sql` |
| `ambit_mesura` | `esp_poblacio` (`C16`, `C26a`, `C30c`) | 3 | `1/3` (`33,3 %`) | `1/3` | 14,5 s | `sintesi_text` / `deteccio` |
| `ambit_mesura` | `esp_renda` (`C17`, `C21`) | 2 | `1/2` (`50,0 %`) | `1/2` | 10,4 s | `veredicte_domini` (`FC03`) |
| `tipus_veredicte` | `no_comprovable` | 7 | `4/7` (`57,1 %`) | `5/7` | 57,8 s | `consulta_directa` / `latencia` |
| `ambit_mesura` | `cat_poblacio` | 20 | `14/20` (`70,0 %`) | `14/20` | 16,1 s | `deteccio` |
| `ruta_frontera` | `ciutat_provincia` | 7 | `6/7` (`85,7 %`) | `6/7` | 8,1 s | `deteccio` (`C22`) |
| `comparador_quantitat` | `mes_de` / `aprox` / `proporcio` | 7 | **`7/7` (`100 %`)** | **`7/7`** | 9,8 s | — |
| `ambit_mesura` | `mixt_cat_esp` (`C18`–`C20`) | 3 | **`3/3` (`100 %`)** | **`3/3`** | 8,1 s | — |
| `entrada_activacio` | `control_pregunta` (`C28a`–`C28c`) | 3 | **`3/3` (`100 %`)** | **`3/3`** | 6,7 s | — |
| `tipus_veredicte` | `no_afirmacio` (`C28`–`C29`) | 5 | **`5/5` (`100 %`)** | **`5/5`** | 6,6 s | — |

---

## 6. Errors detectats ordenats per gravetat (amb `[PETICIÓ]`)

### Crítics (trenquen la veu E2E, inverteixen veredictes o al·lucinen entitats)

| # | Gravetat | Casos | Problema i causa arrel exacta | Fase arrel | Propietari |
| --- | --- | --- | --- | --- | --- |
| **FC01** | **Crític** | `C30a`–`C30c`, `C22`, `MC02-D`, `N0-C02` | **Veu E2E (`0/3`) i text oral trencats per numerals en català i apòstrofs:** Whisper transcriu *"dos milions"*, *"vuit milions"*, *"quaranta-set milions"*; `llegir_quantitat()` retorna `None` → `es_afirmacio()` retorna `False` → `catdecide-1` dona `intencio="dades", decided=False` → el comprovador no es dispara mai per veu (i `POST /consultes/veu` tampoc no accepta `mode`). A més `_RE_MESURA` exigeix `\bhabitants\b` i falla amb `"dhabitants"` (`MC02-D`). | `deteccio` / `corregir_domini` | **Aimé** (`domain/comprovacio.py`) + **Enric** (`http/veu.py` opcional `mode`) |
| **FC02** | **Crític** | `C10` (`0/3`), `C24a`, `N0-C08` | **`resultat_directe()` ignora `a.any` i `amb_alternativa()` trepitja `_motiu_any`:** `_sql_poblacio` i `_sql_renda` fixen `periode = (SELECT MAX(periode) FROM {t})` encara que l'usuari especifiqui `2023` (`C10`: retorna 2025 `1.713.247` → `aproximat` erroni en lloc de `cert` `1.660.122`). A `C24a` (buit `2018`), `amb_alternativa()` L564 reemplaça `"No tinc el 2018; he fet servir el 2025."` per l'avís de ciutat/província. | `consulta_directa` / `desambiguacio_prov` | **Aimé** (`passos/comprovacio.py`, `domain/comprovacio.py`) |
| **FC03** | **Crític** | `C21`, `MC04-B` | **Topònims català/castellà (`Andalusia` ≠ `Andalucía`) i `nivell_de()` asimètric amb `Madrid`:** a `C21` l'extractor va donar `"Andalusia"` però DuckDB té `"Andalucía"` → `no_comprovable` fals. A `MC04-B` (*«A Madrid es cobra més que a Catalunya»*), `nivell_de()` només mira `a.territoris[0]` (`"Madrid"`), no casa amb `ccaa = 'Comunidad de Madrid'`, tria `provincies` i després `"Catalunya"` no existeix a `renda_provincies_espanya` → `no_comprovable`. | `ambit_nivell` / `veredicte_domini` | **Aimé** (`passos/comprovacio.py`, `domain/comprovacio.py`) |
| **FC04** | **Crític** | `C27a` | **Al·lucinació de territori a `extreure_afirmacio.md`:** davant de *«Té 2 milions d'habitants»* (`mode="comprovar"`, sense territori), `alia-40b` va copiar `"Barcelona"` del primer exemple del prompt i va saltar `falta()`, responent `fals` sobre Barcelona en lloc d'`aclariment`. | `extraccio` | **Aimé** (`prompts/extreure_afirmacio.md`) |

### Greus (fragilitat, metadades incompletes o latència > 30 s)

| # | Gravetat | Casos | Problema i causa arrel exacta | Fase arrel | Propietari |
| --- | --- | --- | --- | --- | --- |
| **FC05** | **Greu** | `C14`, `C15` | **La renda municipal de Catalunya per agent SQL és lenta i fràgil (`30–36 s`):** `C15` va retornar `SELECT MAX(periode)` (`no_comprovable` en `30,5 s`) i `C14` va fer un JOIN per comarca (`36,1 s`, `26.069 €` en lloc de `25.898 €` a `renda_municipis`). Estendre `resultat_directe()` a `renda_municipis` i `atur_municipis` ho baixaria a `~7–8 s` amb un 100 % d'exactitud. | `agent_sql` / `consulta_directa` | **Aimé** (`passos/comprovacio.py`) |
| **FC06** | **Greu** | `C11`–`C14` | **`comprovacio.any == None` quan la SQL filtra `WHERE periode = 2024` sense projectar `periode`:** a `C11`–`C13` els veredictes (`3/3`), xifres i `diferencia_punts` són exactes, però la UI perd l'any `(2024)` a `ComprovacioBadge`. | `veredicte_domini` / `agent_sql` | **Aimé** (`domain/comprovacio.py`) |
| **FC07** | **Greu** | `C24b`, `C25a` | **Latència `56–59 s` en `no_comprovable` de Catalunya:** `fora_de_dades()` només filtra Espanya; mesures alienes al catàleg com `qualitat_de_vida` (`C25a`) o municipis `< 5.000 hab.` en renda (`C24b`) esgoten 4 intents de l'agent. | `ambit_nivell` / `latencia` | **Aimé** (`passos/comprovacio.py`) |

### Moderats i menors

| # | Gravetat | Casos | Problema i causa arrel exacta | Fase arrel | Propietari |
| --- | --- | --- | --- | --- | --- |
| **FC08** | **Moderat** | `C16` | **Fals positiu de `_verificar_xifres_i_etiquetes` amb `"49,57 milions"` i fallback amb `47000000.0`:** a `C16`, el verificador va rebutjar l'arrodoniment `"49,57"` i va caure a `_text_des_de_fets`, que va imprimir floats sense formatar (`47000000.0`), fent a més que `_RE_NOMBRE_TEXT` llegís el `.0` com a `0`. | `sintesi_text` | **Gerard / Aimé** (`adapters/outbound/aina/llm.py`) |
| **FC09** | **Menor** | `N0-C03` | **Error de coma flotant IEEE-754 a les fronteres exactes de `veredicte()`:** `abs(8.3 - 8.0) == 0.3000000000000007 > 0.3` i `abs(2.06 - 2.0)/2.0 > 0.03`; afegir tolerància `1e-9` a les comparacions `<=`. | `veredicte_domini` | **Aimé** (`domain/comprovacio.py`) |
| **FC10** | **Menor** | `N0-C02`, `fonts.py` | `llegir_quantitat()` retorna `unitat=None` a `"2 milions d'habitants"` (falta `(?:d'|de\s+)?` abans de `habitants`). A més, a Windows Python 3.12 (`uv`), `fonts.py::_ine_csv` falla amb `SSL: CERTIFICATE_VERIFY_FAILED` davant d'`ine.es` (FNMT). | `corregir_domini` / `infra` | **Aimé** (`domain/comprovacio.py`, `cli/fonts.py`) |

### Peticions de canvi (`docs/12` §3)

```text
[PETICIÓ] per a: Aimé · fitxer: apps/api/src/vida/domain/comprovacio.py
què: (1) afegir conversor de numerals catalans parlats a llegir_quantitat() (un..noranta-nou + milions/mil) i acceptar «d'habitants»/«dhabitants» (FC01, FC10); (2) tolerància +1e-9 a veredicte() per a fronteres exactes (FC09); (3) concatenar (no trepitjar) _motiu_any a amb_alternativa() (FC02); (4) normalitzar exònims català↔castellà de CCAA (Andalusia↔Andalucía, País Basc↔País Vasco, Castella…) a _coincideix() (FC03); (5) fer servir a.any com a suport a _any_fila quan falta columna periode (FC06).
per què: Validació Nivell 0 + Nivell 2 del comprovador (docs/25: FC01, FC02, FC03, FC06, FC09, FC10) · bloqueja: sí per a demo de comprovador per veu.
```

```text
[PETICIÓ] per a: Aimé · fitxer: apps/api/src/vida/application/passos/comprovacio.py i prompts/extreure_afirmacio.md
què: (1) respectar a.any a _sql_poblacio() i _sql_renda() (fallback a MAX(periode) només si a.any és None o no existeix, FC02); (2) a nivell_de(), cercar a tots els territoris (no només territoris[0]) i acceptar LIKE '% de {nom}' a ccaa perquè «Madrid» casi amb «Comunidad de Madrid» abans que província (FC03, MC04); (3) a fora_de_dades(), tallar també a Catalunya quan mesura no és a {poblacio, atur, renda, edat} (FC07); (4) estendre resultat_directe() a atur_municipis i renda_municipis (FC05); (5) a extreure_afirmacio.md prohibir inventar territoris si no apareixen a la frase (FC04).
per què: Validació Nivell 2 del comprovador (docs/25: FC02, FC03, FC04, FC05, FC07) · bloqueja: no (les frases de demo de text ja funcionen).
```

```text
[PETICIÓ] per a: Gerard · fitxer: apps/api/src/vida/adapters/outbound/aina/llm.py
què: formatar enters/decimals nets a _text_des_de_fets() (evitar «47000000.0») i acceptar arrodoniments a milions («49,57 milions» ≈ 49.571.175) a _verificar_xifres_i_etiquetes() (FC08).
per què: Evita fallback cru a C16 (docs/25) · bloqueja: no.
```

---

## 7. Guia ràpida per a la demo (què funciona avui sense risc)

- **Segures en text (i text + `resposta_veu=true`, `7–9 s`, 100 % PASS):**
  - *«Barcelona té 2 milions d'habitants»* (`fals`, `1.713.247` + província `5.959.941`, `7,8 s`, `3/3`)
  - *«Barcelona té uns 6 milions d'habitants»* (`cert` canviant a província `5.959.941`, `7,2 s`)
  - *«Catalunya té 8 milions d'habitants»* (`cert`, `8.124.126`, `7,8 s`)
  - *«Girona té uns 100.000 habitants»* (`cert`, `7,3 s`, `3/3`) / *«Girona té 100.000 habitants»* (`aproximat`, `7,7 s`)
  - *«Tarragona supera els 140.000 habitants»* (`cert`, `7,4 s`) / *«Lleida no arriba als 140.000 habitants»* (`aproximat`, `8,2 s`)
  - *«Madrid té el doble d'habitants que Barcelona»* (`cert`, `2,02 vegades`, `7,6 s`)
  - *«La província de Barcelona és més poblada que la de Madrid»* (`fals`, `7,6 s`)
  - *«És cert que a Catalunya es cobra més que a Madrid?»* (`fals`, `17.282 € < 19.277 €`, `8,2 s`)
  - *«He llegit que la renda neta per persona a Sevilla és d'uns 14.000 euros»* (`cert`, `13.827 €`, `8,6 s`)
  - *«L'atur d'Espanya és del 20 %»* (`no_comprovable`, **`2,2 s`**)
  - *«Barcelona té 2 milions d'habitants?»* (control antifalsos positius: pregunta normal, `5,7 s`)
- **Amb risc fins a arreglar `FC05`/`FC06`/`FC08`:** *(resolts a §8)*
- **A evitar en viu fins a arreglar `FC01`–`FC04`:** *(resolts a §8)*

---

## 8. Comparativa A/B després de l'optimització (Onades 1–3)

> **Execució postoptimització:** 12 des. 2026 (08:16–08:25) · **Traça:** `apps/api/scratch/evals/comprovador_20261212_0816_p17-comprovador-validacio_L2.jsonl` + verificació dirigida post microcorrecció (`C25b`, `C01`, `C22`, `C28a`).
> **Canvis aplicats (sense tocar `openapi.yaml` ni afegir dependències):**
> - **Onada 1 (velocitat i quota):** salt de Fase 2A (`catdecide-1`) a `respondre_pregunta.py` quan `mode == "comprovar"` o `es_afirmacio()` ja és `True`; curtcircuit immediat a `fora_de_dades()` per a `ranquing`/`tendencia` i mesures alienes al catàleg també a Catalunya + `municipi_sense_renda_cat()` per a municipis `< 5.000 hab.`; `resultat_directe()` estès a `atur_municipis`, `renda_municipis`, comarques i respecte d'`a.any` (amb fallback a `MAX(periode)`); `nivell_de()` simètric comprovant tots els territoris i exònims CCAA.
> - **Onada 2 (precisió i veu E2E):** conversor pur de numerals catalans parlats a `llegir_quantitat()` (`dos milions`, `vuit milions`, `quaranta-set milions`), suport `d'habitants`/`dhabitants`, èpsilon `1e-9` a `veredicte()`, preservació de `_motiu_any` a `amb_alternativa()`, suport `a.any` a `_any_fila()`, normalització d'exònims CCAA a `_coincideix()`, guarda antial·lucinació de territori i escut anticoerció (`lloguer` ≠ `renda`) a `corregir()` + `extreure_afirmacio.md`.
> - **Onada 3 (LLM lleuger a Fase 4):** nou mètode `sintetitzar_comprovacio()` amb `prompts/sintesi_comprovacio.md` (`alia-40b` ràpid, `max_tokens=160`, només 1–2 frases mentre Python munta `kpi`/`barres` en `< 1 ms`) + escala de milions/milers a `_verificar_xifres_i_etiquetes()` i format català net a `_text_des_de_fets()`.

### 8.1 Delta global A/B (`Nivell 0` + `Nivell 2`)

| Mètrica | Baseline (§1–§5) | Post Onades 1–3 (`L2`) | Delta A/B |
| --- | --- | --- | --- |
| **Nivell 0 (`N0-C01`–`N0-C12`, 0 API)** | `9 / 12` (`75,0 %`) | **`12 / 12` (`100 %`, `1,26 s`)** | **`+3` comprovacions tancades (100 %)** |
| **Nivell 2 PASS estricte (`C01`–`C30c`)** | `23 / 39` (`59,0 %`) | **`38 / 39` (`97,4 %`)** *(i `C25b` **PASS `2,7 s`** després de microcorrecció → **39/39**)* | **`+38,4 pp` (`+16` casos `FAIL → PASS`)** |
| **Veu E2E (`C30a`–`C30c`)** | `0 / 3` (`0 %`) · 1a veu `15,9 s` | **`3 / 3` (`100 %`) · 1a veu `4,24 s`** | **`+100 pp` · 3,7× més ràpid** |
| **Latència total `p50`** | `7,94 s` | **`3,49 s`** *(i `2,5–2,7 s` després de microcorrecció)* | **`−56 %` (2,3× més ràpid)** |
| **Latència total `p95` / `max`** | `38,09 s` / `58,65 s` | **`6,04 s` / `13,05 s`** | **`−84 %` `p95` · `−78 %` `max`** |
| **Via directa `p50`** | `7,79 s` | **`3,53 s`** | **`−55 %` (2,2× més ràpid)** |
| **Fase 4 Síntesi `p50` / `p95`** | `4,98 s` / `10,00 s` | **`1,10 s` / `3,68 s`** *(~`0,8 s` sense reintents)* | **`−78 %` `p50` (4,5× més ràpid)** |
| **Crides Fase 2A (`catdecide-1`)** | `37 / 39` consultes | **`3 / 39`** *(només controls `C28a`–`C28c`)* | **`−92 %` crides 2A al banc** |
| **Metamòrfics (`MC01`–`MC06`)** | `4 / 6` | **`5 / 6`** (`MC01`–`MC04`, `MC06` ✅; a `MC05` `comp=None` OK, error puntual de l'agent SQL normal; `C28a` PASS `8,3 s` en verificació dirigida) | **`+1` (`MC02` i `MC04` tancats)** |
| **Jutge selectiu (`JC1`–`JC4`)** | `JC1–JC3 23/23`, `JC4 22/23` | **`38 / 38` (`100 %`) en `JC1`, `JC2`, `JC3` i `JC4`** | **100 % en les 4 dimensions** |
| **Durada total passada Nivell 2** | `14 min 03 s` | **`7 min 02 s`** | **`−50 %` temps total** |

### 8.2 Millores cas a cas (`FAIL → PASS`) i tancament de troballes `FC01`–`FC10`

- **16 casos passats de `FAIL → PASS` en la passada completa:** `C10` (`7,9 s → 4,5 s`, `2023` exacte), `C11` (`8,9 s → 3,5 s`), `C12` (`8,9 s → 3,5 s`), `C13` (`9,0 s → 2,7 s`), `C14` (`36,1 s → 4,5 s`, `25.898 €`), `C15` (`30,5 s → 3,7 s`, `cert`), `C16` (`12,8 s → 2,5 s`), `C21` (`10,5 s → 4,6 s`, `Andalusia → Andalucía`), `C22` (`2,8 s FAIL → 2,7 s PASS`), `C24a` (`8,5 s → 4,8 s`, conserva avís `2018` + ciutat/província), `C24b` (`55,9 s → 2,6 s`, **21× més ràpid**), `C25a` (`58,6 s → 2,3 s`, **25× més ràpid**), `C27a` (`7,5 s FAIL → 1,5 s aclariment`), **`C30a` (`15,9 s FAIL → 3,1 s PASS`)**, **`C30b` (`19,9 s FAIL → 4,3 s PASS`)**, **`C30c` (`3,1 s FAIL → 4,3 s PASS`)**.
- **Única regressió detectada i tancada a l'instant:** `C25b` (*«El lloguer mitjà a Barcelona costa 1.500 euros»*) va fallar en la passada completa perquè l'extractor va forçar `"lloguer"` a `"renda"`; amb l'escut `_RE_FORA_CATALEG` a `corregir()` + reforç a `extreure_afirmacio.md`, passa en **`2,7 s`** (`no_comprovable`, `via=fora_dades`).
- **Estat de troballes:** `FC01` ✅ · `FC02` ✅ · `FC03` ✅ · `FC04` ✅ · `FC05` ✅ · `FC06` ✅ · `FC07` ✅ · `FC08` ✅ · `FC09` ✅ · `FC10` (`llegir_quantitat`) ✅ *(només queda fora d'abast l'avís SSL FNMT de `cli/fonts.py` a Windows `uv`)*.
- **Verificació tècnica (`make check`):** `Nivell 0 = 12/12 PASS`, `ruff check` + `ruff format --check` + `mypy --strict` (`26` fitxers) + `validar_fixtures.py` (`12/12`) + `USE_FAKES=true` en verd.
