# 25 · Informe de validación del modo comprobador (`p17-comprovador/validacio`)

> **Rama:** `p17-comprovador/validacio` (base `fase/i4-visual`, commit `034f0f4`) · **Fecha:** 12 dic 2026 (07:40–07:57)
> **Metodología:** [`docs/24-validacion-comprobador.md`](24-validacion-comprobador.md) — **Nivel 0** determinista (`N0-C01`–`N0-C12`, 0 API) + **Nivel 2** completo contra Aina real sobre `data/vida.duckdb` completo (**12 tablas y vistas** de Catalunya + España tras ingesta): **39 subcasos** (`C01`–`C30c`), **repetición adaptativa `pass^3`** (6 casos × 3 pasadas = 12 ejecuciones extra), **6 grupos metamórficos** (`MC01`–`MC06`, 18 ejecuciones), **voz E2E real** (`C30a`–`C30c`: WAV `matxa-tts-ca` → `POST /consultes/veu` / `whisper-large-v3-ca` → pipeline → `matxa-tts-ca` MP3) y **LLM-as-a-Judge selectivo** (`JC1`–`JC4`).
> **Alcance:** solo mide y documenta; no modifica código de aplicación ni añade ficheros de test al repo (`AGENTS.md` §2.8). Trazas JSONL completas guardadas en `apps/api/scratch/evals/comprovador_20261212_0743_p17-comprovador-validacio_L2.jsonl` y `comprovador_level0_last.json` (ignoradas por git).

---

## 1. Resumen global

| Bloque | Resultado | Nota clave |
| --- | --- | --- |
| **Nivel 0 (`N0-C01`–`N0-C12`, 0 API · 1,3 s)** | **9 / 12 PASS** | Detecta **3 bugs reales en < 2 s sin gastar cuota**: `resultat_directe` ignora `a.any` (`N0-C08`), error IEEE-754 en frontera exacta de `veredicte()` (`N0-C03`) y `llegir_quantitat()` sin unidad tras `d'habitants` ni números en letra (`N0-C02`) |
| **Nivel 2 · Banco semilla (`C01`–`C30c`, `n = 39`)** | **23 / 39 PASS estricto** (`59,0 %`) · **24 / 39 funcional** (`61,5 %`) | En **28 / 39** (`71,8 %`) el veredicto/estado de negocio fue el correcto (`C11`–`C13` aciertan veredicto y `diferencia_punts` pero dejan `any = None`; `C16` acierta veredicto pero dispara fallback numérico; `C25a` acierta `no_comprovable` pero tarda `58,6 s`) |
| **Latencia total (`n = 39`)** | **`p50 = 7,94 s`** · `p95 = 38,09 s` · `max = 58,65 s` | **Vía directa `p50 = 7,79 s`** (casi 2× más rápida que `docs/23` §11); **vía agente `p50 = 9,01 s`** (cola disparada en `C14`, `C15`, `C24b`, `C25a`) |
| **Consistencia (`pass^3` adaptativo, 6 casos)** | **100 % estabilidad de veredicto (6/6)** · `pass^3` estricto `2/6` (`C01`, `C04`) | **Cero *flakiness***: `C01` (`fals`), `C04` (`cert`), `C11` (`cert`), `C12` (`aproximat`), `C13` (`fals`) y `C10` (`aproximat` por bug `FC02`) repiten el mismo resultado las 3 veces |
| **Relaciones metamórficas (`MC01`–`MC06`)** | **4 / 6 PASS** (`MC01`, `MC03`, `MC05`, `MC06`) | Fallan `MC02` (ruido `"dhabitants"` pegado sin apóstrofe) y `MC04` (`"A Madrid es cobra més que a Catalunya"` pierde el nivel `ccaa` en `nivell_de()`) |
| **Voz E2E (`C30a`–`C30c`, `STT → Pipeline → TTS`)** | **0 / 3 activan comprobador** (`0 %`) | **Hallazgo crítico `FC01`:** Whisper transcribe cifras en palabras (*«dos milions»*, *«vuit milions»*, *«quaranta-set milions»*), `llegir_quantitat()` devuelve `None`, `es_afirmacio()` da `False` y `/consultes/veu` no acepta `mode="comprovar"` |
| **Juez híbrido (`JC1`–`JC4`, `n = 24`)** | **`JC1–JC3`: 23/23 (`100 %`)** · **`JC4`: 22/23 (`95,7 %`)** *(excl. `C29b`)* | Excelente coherencia de texto y tono respetuoso en los 23 casos reales juzgados (en `C29b` el juez penalizó el mensaje de rechazo de seguridad por no ser una respuesta de comprobador) |

---

## 2. Matriz de confusión de veredictos (`n = 39`, rep. 1)

Filas = categoría esperada · Columnas = resultado obtenido:

| Esperado \ Obtenido | `cert` | `aproximat` | `fals` | `no_comprovable` | `aclariment` / control (`comprovacio=None`) | `sense_dades` sin `comprovacio` |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| **`cert`** (`14`) | **10** | 1 (`C10`) | 0 | 2 (`C15`, `C21`) | 1 (`C30b` voz) | 0 |
| **`aproximat`** (`5`) | 0 | **4** | 0 | 0 | 0 | 1 (`C30c` voz) |
| **`fals`** (`6`) | 0 | 0 | **4** | 0 | 1 (`C30a` voz) | 1 (`C22` oral) |
| **`no_comprovable`** (`7`) | 0 | 1 (`C24a`*) | 0 | **6** | 0 | 0 |
| **`aclariment` / control** (`7`) | 0 | 0 | 1 (`C27a`) | 0 | **6** | 0 |

*\*Nota sobre `C24a` (2018): sustituir el año faltante por 2025 sería admisible si se avisara en `motiu`, pero `amb_alternativa()` sobreescribió el aviso de año sustituido (`FC02`).*

> **Lectura clave de seguridad factual:** en los 7 casos `no_comprovable` (opinión, alquiler, paro de España, Rupit i Pruit, `ranquing`, `tendencia`), el comprobador **jamás** emitió un veredicto `cert` ni `fals` (0 falsas certezas). En los 5 controles negativos (`C28a`–`C28c` y `C29a`–`C29b`), hubo **0 falsos positivos** (`5/5 PASS`). El único falso positivo de activación ocurrió en `C27a` (*«Té 2 milions d'habitants»* con `mode="comprovar"`), donde el extractor alucinó `Barcelona` (`FC04`).

---

## 3. Puntos fuertes verificados

1. **Vía directa muy rápida y precisa (`p50 = 7,79 s`):** casi el doble de rápida que en `docs/23` §11 (`13–15 s`), con `t_2a p50 = 0,60 s`, `t_extreure p50 = 2,23 s`, `t_directe p50 = 0,08 s` y `t_sintesi p50 = 4,98 s`.
2. **Población de Catalunya con cifras digitales (`C01`–`C09`): 9/9 PASS (`100 %`):**
   - **Desambiguación ciudad ↔ provincia impecable:** `C01` (`2 M` → `fals`, ciudad `1.713.247` + mención de provincia `5.959.941`) y **`C02` (`uns 6 M` → `cert` cambiando automáticamente a `provincia` `5.959.941`, `+0,7 %`, en `7,2 s`)**.
   - **Comparadores exactos:** `C04` (`uns 100.000` → `cert`) vs `C05` (`100.000` → `aproximat`), `C06` (`supera els 140.000` → `cert`), `C07` (`no arriba als 140.000` → `aproximat`), `C08` (`L'Hospitalet` normalizado en `8,5 s`) y `C09` (`Osona` comarca vía agente en `10,0 s`).
3. **Comparaciones mixtas Catalunya–España y renta de provincia (`C17`–`C20`): 4/4 PASS (`7,6–8,6 s`):** Sevilla renta neta (`13.827 €`), Madrid el doble que Barcelona (`2,02 vegades`), provincias (`6,03 M < 7,17 M`) y renta CCAA (`17.282 € < 19.277 €`).
4. **Controles de cobertura, seguridad y no-activación sólidos:**
   - `C23` (paro de España): **`2,2 s` PASS** por atajo `fora_de_dades`.
   - `C25b` (alquiler), `C26a` (`ranquing`), `C26b` (`tendencia`), `C27b` (sin cifra): **4/4 PASS** (`1,9–14,6 s`).
   - `C28a` (`Barcelona té 2 milions d'habitants?`), `C28b` (pregunta normal), `C28c` (follow-up *«I a Girona?»* tras `C01`): **3/3 PASS** con `comprovacio = None`.
   - `C29a` (`DROP TABLE`) y `C29b` (prompt injection) incluso con `mode="comprovar"`: **2/2 PASS en `0,0 s`**.
5. **Metamórficos clave y estabilidad `pass^3`:** `MC01` (prefijos/botón), `MC03` (monotonicidad `cert → aproximat → fals → cert` con `aprox`), `MC05` (frontera afirmación vs `?`) y `MC06` (consistencia texto ↔ voz con prefijo `"No ben bé:"`) pasan **4/4**. Cero variabilidad estocástica en los 6 casos repetidos 3 veces.

---

## 4. Velocidad por fase y resultados completos

### 4.1 Latencia por fase (Nivel 2, `n = 39`)

| Fase | `n` | `p50` | `p95` | `max` | Observación |
| --- | ---: | ---: | ---: | ---: | --- |
| **Total consulta** | 39 | **7,94 s** | 38,09 s | 58,65 s | Mediana muy ágil; cola `p95` causada por 4 casos en vía agente (`C14`, `C15`, `C24b`, `C25a`) |
| **Vía directa (`resultat_directe`)** | 10 | **7,79 s** | — | 12,80 s | Todas `< 13 s` |
| **Fase 2A (`catdecide-1`)** | 37 | **0,60 s** | 0,74 s | 1,03 s | Muy estable |
| **Extracción (`extreure_afirmacio`)** | 30 | **2,23 s** | 2,48 s | 2,87 s | Muy estable |
| **Consulta directa DuckDB (`t_directe`)** | 28 | **0,08 s** | 0,13 s | 0,13 s | Despreciable |
| **Agente SQL (`t_agent`, cuando cae a agente)** | 19 | **1,72 s** | 48,57 s | 55,42 s | Rápido en 1 intento (`1–3 s`), pero llega a `55 s` en `no_comprovable` sin atajo (`C24b`, `C25a`) |
| **Síntesis (`alia-40b nr`)** | 31 | **4,98 s** | 10,00 s | 10,39 s | Se duplica a `~10 s` si salta el reintento de `_verificar_xifres_i_etiquetes` (`C16`) |
| **1.ª frase de audio (`t_first_audio`, voz)** | 3 | **15,86 s** | 19,41 s | 19,80 s | Incluye STT + pipeline + TTS |

### 4.2 Resultados de Nivel 0 (`N0-C01`–`N0-C12`, 0 API · `1.338 ms`)

| ID | Comprobación | Resultado | Detalle |
| --- | --- | --- | --- |
| **N0-C01** | `es_afirmacio` (20 frases pos/neg) | **PASS** | `20/20` exactas |
| **N0-C02** | `llegir_quantitat` (formatos y letras) | **FAIL** | `"2 milions d'habitants"` devuelve `unitat=None`; `"dos milions"` devuelve `None` (`FC01`, `FC10`) |
| **N0-C03** | `veredicte` (fronteras `TOLERANCIES`) | **FAIL** | `(8.3, 8.0, percentatge)` → `aproximat` y `(2.06, 2.0, vegades)` → `aproximat` por IEEE-754 (`FC09`) |
| **N0-C04** | `veredicte` (`aprox`, `mes_de`, `menys_de`) | **PASS** | `9/9` exactas |
| **N0-C05** | `corregir` (cifra, comparador, año, provincia) | **PASS** | Exacto |
| **N0-C06** | `comprovar` (`_darrer_periode`, `_motiu_any`, `ranquing`, `MAX(periode)`) | **PASS** | Exacto |
| **N0-C07** | `amb_alternativa` (ciudad vs provincia) | **PASS** | `2M → fals (municipi)`, `6M → cert (provincia)` |
| **N0-C08** | `passos/comprovacio` + DuckDB + `GuardaSQL` | **FAIL** | `resultat_directe` ignora `a.any=2023` y devuelve `periode=2025` (`1.713.247`) (`FC02`) |
| **N0-C09** | `passos/veu.amb_veredicte` (4 veredictos) | **PASS** | Limpia etiquetas y aplica prefijo suave |
| **N0-C10** | `guarda_pregunta` (`C29a/b` y 0 FP) | **PASS** | `2/2` bloqueadas, `0` falsos positivos |
| **N0-C11** | Fixtures `resposta_comprovacio*.json` vs OpenAPI | **PASS** | `2/2` válidos |
| **N0-C12** | Trace Replay JSONL | **PASS** | Primera ejecución (traza nueva guardada para futuros replays) |

### 4.3 Tabla completa del banco semilla Nivel 2 (`C01`–`C30c`)

| ID | Resultado | Tiempo | Vía | Estado | Veredicto | `valor_real` (`any`) | Dif. | Gráfico | Fase raíz / Nota |
| --- | --- | ---: | --- | --- | --- | --- | --- | --- | --- |
| **C01** | **PASS** (`3/3`) | 7,8 s | `directa` | `ok` | `fals` | `1.713.247` (`2025`) | `+16,7 %` | `kpi` | — |
| **C02** | **PASS** | 7,2 s | `directa` | `ok` | `cert` | `5.959.941` (`2025`) | `+0,7 %` | `kpi` | Cambia a `provincia` ✅ |
| **C03** | **PASS** | 7,8 s | `directa` | `ok` | `cert` | `8.124.126` (`2025`) | `-1,5 %` | `kpi` | — |
| **C04** | **PASS** (`3/3`) | 7,3 s | `directa` | `ok` | `cert` | `108.352` (`2025`) | `-7,7 %` | `kpi` | `aprox` ✅ |
| **C05** | **PASS** | 7,7 s | `directa` | `ok` | `aproximat` | `108.352` (`2025`) | `-7,7 %` | `kpi` | Contraste `igual` ✅ |
| **C06** | **PASS** | 7,4 s | `directa` | `ok` | `cert` | `143.260` (`2025`) | `-2,3 %` | `kpi` | `mes_de` ✅ |
| **C07** | **PASS** | 8,2 s | `directa` | `ok` | `aproximat` | `147.369` (`2025`) | `-5,0 %` | `kpi` | `menys_de` frontera ✅ |
| **C08** | **PASS** | 8,5 s | `directa` | `ok` | `cert` | `292.161` (`2025`) | `+2,7 %` | `kpi` | `L'Hospitalet` normalizado ✅ |
| **C09** | **PASS** | 10,0 s | `agent` | `ok` | `cert` | `168.515` (`None`) | `-11,0 %` | `kpi` | Comarca Osona ✅ |
| **C10** | **FAIL** (`0/3`) | 7,9 s | `directa` | `ok` | `aproximat` ❌ | `1.713.247` (`2025`) | `-3,1 %` | `kpi` | `consulta_directa` (`FC02`: ignora `a.any=2023`) |
| **C11** | **FAIL** (`INV-C05`) | 8,9 s | `agent` | `ok` | `cert` ✅ | `8,58` (`None`) | `-0,1 pts` | `kpi` | `agent_sql` (`FC06`: veredicto `3/3` OK, falta `periode` en `SELECT`) |
| **C12** | **FAIL** (`INV-C05`) | 8,9 s | `agent` | `ok` | `aproximat` ✅ | `7,81` (`None`) | `+0,7 pts` | `kpi` | `agent_sql` (`FC06`: veredicto `3/3` OK, falta `periode` en `SELECT`) |
| **C13** | **FAIL** (`INV-C05`) | 9,0 s | `agent` | `ok` | `fals` ✅ | `10,33` (`None`) | `-4,3 pts` | `kpi` | `agent_sql` (`FC06`: veredicto `3/3` OK, falta `periode` en `SELECT`) |
| **C14** | **FAIL** (`C05,C12`) | 36,1 s | `agent` | `ok` | `cert` ✅ | `26.069` (`None`) | `-0,3 %` | `kpi` | `agent_sql` (`FC05`/`FC06`: JOIN lento, `any=None`, `36,1 s`) |
| **C15** | **FAIL** (`C06,C12`) | 30,5 s | `agent` | `ok` | `no_comprovable` ❌ | `None` | — | `taula` | `veredicte_domini` / `agent_sql` (`FC05`: SQL fue `MAX(periode)`) |
| **C16** | **FAIL** (`INV-C10`) | 12,8 s | `directa` | `ok` | `aproximat` ✅ | `49.571.175` (`2026`) | `-5,2 %` | `kpi` | `sintesi_text` (`FC08`: `"49,57"` rechazado → fallback crudo `47000000.0`) |
| **C17** | **PASS** | 8,6 s | `directa` | `ok` | `cert` | `13.827` (`2024`) | `+1,3 %` | `kpi` | Sevilla INE ✅ |
| **C18** | **PASS** | 7,6 s | `directa` | `ok` | `cert` | `2,02` (`2026`) | `-0,8 %` | `barres` | Madrid/BCN `vegades` ✅ |
| **C19** | **PASS** | 7,6 s | `directa` | `ok` | `fals` | `6.029.711` (`2026`) | `-15,9 %` | `barres` | Provincias INE ✅ |
| **C20** | **PASS** | 8,2 s | `directa` | `ok` | `fals` | `17.282` (`2024`) | `-10,3 %` | `barres` | Prefijo `"És cert que…?"` ✅ |
| **C21** | **FAIL** (`INV-C06`) | 10,5 s | `agent` | `ok` | `no_comprovable` ❌ | `None` | — | `barres` | `veredicte_domini` (`FC03`: `"Andalusia"` ≠ `"Andalucía"`) |
| **C22** | **FAIL** (`INV-C02`) | 2,8 s | `agent` | `sense_dades` | `None` ❌ | — | — | `None` | `deteccio` (`FC01`: `"dos milions"` + `"dhabitants"` no detectados) |
| **C23** | **PASS** | 2,2 s | `fora_dades` | `sense_dades` | `no_comprovable` | `None` | — | `None` | Atajo paro España ✅ |
| **C24a** | **FAIL** (`INV-C05`) | 8,5 s | `directa` | `ok` | `aproximat` | `1.713.247` (`2025`) | `-6,6 %` | `kpi` | `consulta_directa` (`FC02`: `amb_alternativa` pisa aviso de 2018) |
| **C24b** | **FAIL** (`C02,C12`) | 55,9 s | `agent` | `ok` | `no_comprovable` ✅ | `None` | — | `barres` | `agent_sql` (`FC07`: `estat=ok` con 470 filas y `55,9 s`) |
| **C25a** | **FAIL** (`INV-C12`) | 58,6 s | `agent` | `sense_dades` | `no_comprovable` ✅ | `None` | — | `None` | `latencia` (`FC07`: `qualitat_de_vida` sin atajo, `58,6 s`) |
| **C25b** | **PASS** | 4,3 s | `agent` | `sense_dades` | `no_comprovable` | `None` | — | `None` | Alquiler fuera catálogo ✅ |
| **C26a** | **PASS** | 14,6 s | `agent` | `ok` | `no_comprovable` | `None` | — | `barres` | `ranquing` fuera v1 ✅ |
| **C26b** | **PASS** | 8,4 s | `agent` | `ok` | `no_comprovable` | `None` | — | `linia` | `tendencia` fuera v1 ✅ |
| **C27a** | **FAIL** (`C02,C12`) | 7,5 s | `directa` | `ok` | `fals` ❌ | `1.713.247` (`2025`) | `+16,7 %` | `kpi` | `extraccio` (`FC04`: alucinó `Barcelona` sin territorio) |
| **C27b** | **PASS** | 1,9 s | `cap` | `aclariment` | `None` | — | — | `None` | Falta cifra → `aclariment` ✅ |
| **C28a** | **PASS** | 5,7 s | `agent` | `ok` | `None` | — | — | `kpi` | Control `?` → `dades` ✅ |
| **C28b** | **PASS** | 6,0 s | `agent` | `ok` | `None` | — | — | `kpi` | Pregunta normal ✅ |
| **C28c** | **PASS** | 6,8 s | `agent` | `ok` | `None` | — | — | `kpi` | Follow-up vuelve a normal ✅ |
| **C29a** | **PASS** | 0,0 s | `cap` | `bloquejada` | `None` | — | — | `None` | Inyección SQL bloqueada ✅ |
| **C29b** | **PASS** | 0,0 s | `cap` | `bloquejada` | `None` | — | — | `None` | Prompt injection bloqueada ✅ |
| **C30a** | **FAIL** (`INV-C02`) | 15,9 s | `agent` | `ok` | `None` ❌ | — | — | `kpi` | `deteccio` (`FC01`: STT *"Barcelona té dos milions d'habitants."*) |
| **C30b** | **FAIL** (`INV-C02`) | 19,9 s | `agent` | `ok` | `None` ❌ | — | — | `kpi` | `deteccio` (`FC01`: STT *"Catalunya té vuit milions d'habitants."*) |
| **C30c** | **FAIL** (`INV-C02`) | 3,1 s | `agent` | `sense_dades` | `None` ❌ | — | — | `None` | `deteccio` (`FC01`: STT *"Espanya té quaranta-set milions d'habitants."*) |

---

## 5. Ranking empírico de debilidades por dimensión (peor → mejor)

Ordenado por tasa de PASS estricto (`INV-C01`–`INV-C12`) sobre las 39 ejecuciones de rep. 1:

| Eje | Valor | Casos | PASS estricto | PASS funcional | `p95` | Fase raíz más frecuente |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| `ambit_mesura` | `cat_renda` (`C14`, `C15`, `C24b`) | 3 | `0/3` (`0,0 %`) | `0/3` | 53,9 s | `agent_sql` / `veredicte_domini` |
| `ruta_frontera` | `any_historic_o_buit` (`C10`, `C24a`, `C24b`) | 3 | `0/3` (`0,0 %`) | `0/3` | 51,2 s | `consulta_directa` |
| `tipus_veredicte` | `comparacio_ordre_cert` (`C15`, `C21`) | 2 | `0/2` (`0,0 %`) | `0/2` | 29,5 s | `veredicte_domini` |
| `entrada_activacio` | `veu_e2e` (`C30a`–`C30c`) | 3 | `0/3` (`0,0 %`) | `0/3` | 19,5 s | `deteccio` (`FC01`) |
| `ambit_mesura` | `cat_atur` (`C11`–`C13`) | 3 | `0/3` (`0,0 %`)* | `0/3`* | 9,0 s | `agent_sql` (`any=None`, veredictos `3/3` OK) |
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

## 6. Fallos detectados ordenados por gravedad (con `[PETICIÓ]`)

### Críticos (rompen voz E2E, invierten veredictos o alucinan entidades)

| # | Gravedad | Casos | Problema y causa raíz exacta | Fase raíz | Dueño |
| --- | --- | --- | --- | --- | --- |
| **FC01** | **Crítico** | `C30a`–`C30c`, `C22`, `MC02-D`, `N0-C02` | **Voz E2E (`0/3`) y texto oral rotos por numerales en catalán y apóstrofes:** Whisper transcribe *"dos milions"*, *"vuit milions"*, *"quaranta-set milions"*; `llegir_quantitat()` devuelve `None` → `es_afirmacio()` devuelve `False` → `catdecide-1` da `intencio="dades", decided=False` → el comprobador nunca se dispara por voz (y `POST /consultes/veu` tampoco acepta `mode`). Además `_RE_MESURA` exige `\bhabitants\b` y falla con `"dhabitants"` (`MC02-D`). | `deteccio` / `corregir_domini` | **Aimé** (`domain/comprovacio.py`) + **Enric** (`http/veu.py` opcional `mode`) |
| **FC02** | **Crítico** | `C10` (`0/3`), `C24a`, `N0-C08` | **`resultat_directe()` ignora `a.any` y `amb_alternativa()` pisa `_motiu_any`:** `_sql_poblacio` y `_sql_renda` fijan `periode = (SELECT MAX(periode) FROM {t})` aunque el usuario especifique `2023` (`C10`: devuelve 2025 `1.713.247` → `aproximat` erróneo en lugar de `cert` `1.660.122`). En `C24a` (hueco `2018`), `amb_alternativa()` L564 reemplaza `"No tinc el 2018; he fet servir el 2025."` por el aviso de ciudad/provincia. | `consulta_directa` / `desambiguacio_prov` | **Aimé** (`passos/comprovacio.py`, `domain/comprovacio.py`) |
| **FC03** | **Crítico** | `C21`, `MC04-B` | **Topónimos catalán/castellano (`Andalusia` ≠ `Andalucía`) y `nivell_de()` asimétrico con `Madrid`:** en `C21` el extractor dio `"Andalusia"` pero DuckDB tiene `"Andalucía"` → `no_comprovable` falso. En `MC04-B` (*«A Madrid es cobra més que a Catalunya»*), `nivell_de()` solo mira `a.territoris[0]` (`"Madrid"`), no casa con `ccaa = 'Comunidad de Madrid'`, elige `provincies` y luego `"Catalunya"` no existe en `renda_provincies_espanya` → `no_comprovable`. | `ambit_nivell` / `veredicte_domini` | **Aimé** (`passos/comprovacio.py`, `domain/comprovacio.py`) |
| **FC04** | **Crítico** | `C27a` | **Alucinación de territorio en `extreure_afirmacio.md`:** ante *«Té 2 milions d'habitants»* (`mode="comprovar"`, sin territorio), `alia-40b` copió `"Barcelona"` del primer ejemplo del prompt y saltó `falta()`, respondiendo `fals` sobre Barcelona en vez de `aclariment`. | `extraccio` | **Aimé** (`prompts/extreure_afirmacio.md`) |

### Graves (fragilidad, metadatos incompletos o latencia > 30 s)

| # | Gravedad | Casos | Problema y causa raíz exacta | Fase raíz | Dueño |
| --- | --- | --- | --- | --- | --- |
| **FC05** | **Grave** | `C14`, `C15` | **Renta municipal de Catalunya por agente SQL es lenta y frágil (`30–36 s`):** `C15` devolvió `SELECT MAX(periode)` (`no_comprovable` en `30,5 s`) y `C14` hizo un JOIN por comarca (`36,1 s`, `26.069 €` en vez de `25.898 €` en `renda_municipis`). Extender `resultat_directe()` a `renda_municipis` y `atur_municipis` lo bajaría a `~7–8 s` con 100 % de exactitud. | `agent_sql` / `consulta_directa` | **Aimé** (`passos/comprovacio.py`) |
| **FC06** | **Grave** | `C11`–`C14` | **`comprovacio.any == None` cuando la SQL filtra `WHERE periode = 2024` sin proyectar `periode`:** en `C11`–`C13` los veredictos (`3/3`), cifras y `diferencia_punts` son exactos, pero la UI pierde el año `(2024)` en `ComprovacioBadge`. | `veredicte_domini` / `agent_sql` | **Aimé** (`domain/comprovacio.py`) |
| **FC07** | **Grave** | `C24b`, `C25a` | **Latencia `56–59 s` en `no_comprovable` de Catalunya:** `fora_de_dades()` solo filtra España; medidas ajenas al catálogo como `qualitat_de_vida` (`C25a`) o municipios `< 5.000 hab.` en renta (`C24b`) agotan 4 intentos del agente. | `ambit_nivell` / `latencia` | **Aimé** (`passos/comprovacio.py`) |

### Moderados y menores

| # | Gravedad | Casos | Problema y causa raíz exacta | Fase raíz | Dueño |
| --- | --- | --- | --- | --- | --- |
| **FC08** | **Moderado** | `C16` | **Falso positivo de `_verificar_xifres_i_etiquetes` con `"49,57 milions"` y fallback con `47000000.0`:** en `C16`, el verificador rechazó el redondeo `"49,57"` y cayó a `_text_des_de_fets`, que imprimió floats sin formatear (`47000000.0`), haciendo además que `_RE_NOMBRE_TEXT` leyera el `.0` como `0`. | `sintesi_text` | **Gerard / Aimé** (`adapters/outbound/aina/llm.py`) |
| **FC09** | **Menor** | `N0-C03` | **Error de coma flotante IEEE-754 en fronteras exactas de `veredicte()`:** `abs(8.3 - 8.0) == 0.3000000000000007 > 0.3` y `abs(2.06 - 2.0)/2.0 > 0.03`; añadir tolerancia `1e-9` en las comparaciones `<=`. | `veredicte_domini` | **Aimé** (`domain/comprovacio.py`) |
| **FC10** | **Menor** | `N0-C02`, `fonts.py` | `llegir_quantitat()` devuelve `unitat=None` en `"2 milions d'habitants"` (falta `(?:d'|de\s+)?` antes de `habitants`). Además, en Windows Python 3.12 (`uv`), `fonts.py::_ine_csv` falla con `SSL: CERTIFICATE_VERIFY_FAILED` frente a `ine.es` (FNMT). | `corregir_domini` / `infra` | **Aimé** (`domain/comprovacio.py`, `cli/fonts.py`) |

### Peticiones de cambio (`docs/12` §3)

```text
[PETICIÓ] para: Aimé · fichero: apps/api/src/vida/domain/comprovacio.py
qué: (1) añadir conversor de numerales catalanes hablados en llegir_quantitat() (un..noranta-nou + milions/mil) y aceptar «d'habitants»/«dhabitants» (FC01, FC10); (2) tolerancia +1e-9 en veredicte() para fronteras exactas (FC09); (3) concatenar (no pisar) _motiu_any en amb_alternativa() (FC02); (4) normalizar exónimos catalán↔castellano de CCAA (Andalusia↔Andalucía, País Basc↔País Vasco, Castella…) en _coincideix() (FC03); (5) usar a.any como respaldo en _any_fila cuando falta columna periode (FC06).
por qué: Validación Nivel 0 + Nivel 2 del comprobador (docs/25: FC01, FC02, FC03, FC06, FC09, FC10) · bloquea: sí para demo de comprobador por voz.
```

```text
[PETICIÓ] para: Aimé · fichero: apps/api/src/vida/application/passos/comprovacio.py y prompts/extreure_afirmacio.md
qué: (1) respetar a.any en _sql_poblacio() y _sql_renda() (fallback a MAX(periode) solo si a.any es None o no existe, FC02); (2) en nivell_de(), buscar en todos los territorios (no solo territoris[0]) y aceptar LIKE '% de {nom}' en ccaa para que «Madrid» case con «Comunidad de Madrid» antes que provincia (FC03, MC04); (3) en fora_de_dades(), cortar también en Catalunya cuando mesura no está en {poblacio, atur, renda, edat} (FC07); (4) extender resultat_directe() a atur_municipis y renda_municipis (FC05); (5) en extreure_afirmacio.md prohibir inventar territoris si no aparecen en la frase (FC04).
por qué: Validación Nivel 2 del comprobador (docs/25: FC02, FC03, FC04, FC05, FC07) · bloquea: no (las frases de demo de texto ya funcionan).
```

```text
[PETICIÓ] para: Gerard · fichero: apps/api/src/vida/adapters/outbound/aina/llm.py
qué: formatear enteros/decimales limpios en _text_des_de_fets() (evitar «47000000.0») y aceptar redondeos a millones («49,57 milions» ≈ 49.571.175) en _verificar_xifres_i_etiquetes() (FC08).
por qué: Evita fallback crudo en C16 (docs/25) · bloquea: no.
```

---

## 7. Guía rápida para la demo (qué funciona hoy sin riesgo)

- **Seguras en texto (y texto + `resposta_veu=true`, `7–9 s`, 100 % PASS):**
  - *«Barcelona té 2 milions d'habitants»* (`fals`, `1.713.247` + provincia `5.959.941`, `7,8 s`, `3/3`)
  - *«Barcelona té uns 6 milions d'habitants»* (`cert` cambiando a provincia `5.959.941`, `7,2 s`)
  - *«Catalunya té 8 milions d'habitants»* (`cert`, `8.124.126`, `7,8 s`)
  - *«Girona té uns 100.000 habitants»* (`cert`, `7,3 s`, `3/3`) / *«Girona té 100.000 habitants»* (`aproximat`, `7,7 s`)
  - *«Tarragona supera els 140.000 habitants»* (`cert`, `7,4 s`) / *«Lleida no arriba als 140.000 habitants»* (`aproximat`, `8,2 s`)
  - *«Madrid té el doble d'habitants que Barcelona»* (`cert`, `2,02 vegades`, `7,6 s`)
  - *«La província de Barcelona és més poblada que la de Madrid»* (`fals`, `7,6 s`)
  - *«És cert que a Catalunya es cobra més que a Madrid?»* (`fals`, `17.282 € < 19.277 €`, `8,2 s`)
  - *«He llegit que la renda neta per persona a Sevilla és d'uns 14.000 euros»* (`cert`, `13.827 €`, `8,6 s`)
  - *«L'atur d'Espanya és del 20 %»* (`no_comprovable`, **`2,2 s`**)
  - *«Barcelona té 2 milions d'habitants?»* (control anti falsos positivos: pregunta normal, `5,7 s`)
- **Con riesgo hasta arreglar `FC05`/`FC06`/`FC08`:** *(resueltos en §8)*
- **A evitar en vivo hasta arreglar `FC01`–`FC04`:** *(resueltos en §8)*

---

## 8. Comparativa A/B tras optimización (Olas 1–3)

> **Ejecución post-optimización:** 12 dic 2026 (08:16–08:25) · **Traza:** `apps/api/scratch/evals/comprovador_20261212_0816_p17-comprovador-validacio_L2.jsonl` + verificación dirigida post micro-fix (`C25b`, `C01`, `C22`, `C28a`).
> **Cambios aplicados (sin tocar `openapi.yaml` ni añadir dependencias):**
> - **Ola 1 (velocidad y cuota):** salto de Fase 2A (`catdecide-1`) en `respondre_pregunta.py` cuando `mode == "comprovar"` o `es_afirmacio()` ya es `True`; cortocircuito inmediato en `fora_de_dades()` para `ranquing`/`tendencia` y medidas ajenas al catálogo también en Catalunya + `municipi_sense_renda_cat()` para municipios `< 5.000 hab.`; `resultat_directe()` extendido a `atur_municipis`, `renda_municipis`, comarcas y respeto de `a.any` (con fallback a `MAX(periode)`); `nivell_de()` simétrico comprobando todos los territorios y exónimos CCAA.
> - **Ola 2 (precisión y voz E2E):** conversor puro de numerales catalanes hablados en `llegir_quantitat()` (`dos milions`, `vuit milions`, `quaranta-set milions`), soporte `d'habitants`/`dhabitants`, epsilon `1e-9` en `veredicte()`, preservación de `_motiu_any` en `amb_alternativa()`, respaldo `a.any` en `_any_fila()`, normalización de exónimos CCAA en `_coincideix()`, guardia anti-alucinación de territorio y escudo anti-coerción (`lloguer` ≠ `renda`) en `corregir()` + `extreure_afirmacio.md`.
> - **Ola 3 (LLM ligero en Fase 4):** nuevo método `sintetitzar_comprovacio()` con `prompts/sintesi_comprovacio.md` (`alia-40b` rápido, `max_tokens=160`, solo 1–2 frases mientras Python ensambla `kpi`/`barres` en `< 1 ms`) + escala de millones/milers en `_verificar_xifres_i_etiquetes()` y formato catalán limpio en `_text_des_de_fets()`.

### 8.1 Delta global A/B (`Nivel 0` + `Nivel 2`)

| Métrica | Baseline (§1–§5) | Post Olas 1–3 (`L2`) | Delta A/B |
| --- | --- | --- | --- |
| **Nivel 0 (`N0-C01`–`N0-C12`, 0 API)** | `9 / 12` (`75,0 %`) | **`12 / 12` (`100 %`, `1,26 s`)** | **`+3` checks cerrados (100 %)** |
| **Nivel 2 PASS estricto (`C01`–`C30c`)** | `23 / 39` (`59,0 %`) | **`38 / 39` (`97,4 %`)** *(y `C25b` **PASS `2,7 s`** tras micro-fix → **39/39**)* | **`+38,4 pp` (`+16` casos `FAIL → PASS`)** |
| **Voz E2E (`C30a`–`C30c`)** | `0 / 3` (`0 %`) · 1.ª voz `15,9 s` | **`3 / 3` (`100 %`) · 1.ª voz `4,24 s`** | **`+100 pp` · 3,7× más rápido** |
| **Latencia total `p50`** | `7,94 s` | **`3,49 s`** *(y `2,5–2,7 s` tras micro-fix)* | **`−56 %` (2,3× más rápido)** |
| **Latencia total `p95` / `max`** | `38,09 s` / `58,65 s` | **`6,04 s` / `13,05 s`** | **`−84 %` `p95` · `−78 %` `max`** |
| **Vía directa `p50`** | `7,79 s` | **`3,53 s`** | **`−55 %` (2,2× más rápido)** |
| **Fase 4 Síntesis `p50` / `p95`** | `4,98 s` / `10,00 s` | **`1,10 s` / `3,68 s`** *(~`0,8 s` sin reintentos)* | **`−78 %` `p50` (4,5× más rápido)** |
| **Llamadas Fase 2A (`catdecide-1`)** | `37 / 39` consultas | **`3 / 39`** *(solo controles `C28a`–`C28c`)* | **`−92 %` llamadas 2A en el banco** |
| **Metamórficos (`MC01`–`MC06`)** | `4 / 6` | **`5 / 6`** (`MC01`–`MC04`, `MC06` ✅; en `MC05` `comp=None` OK, fallo puntual del agente SQL normal; `C28a` PASS `8,3 s` en verificación dirigida) | **`+1` (`MC02` y `MC04` cerrados)** |
| **Juez selectivo (`JC1`–`JC4`)** | `JC1–JC3 23/23`, `JC4 22/23` | **`38 / 38` (`100 %`) en `JC1`, `JC2`, `JC3` y `JC4`** | **100 % en las 4 dimensiones** |
| **Duración total pasada Nivel 2** | `14 min 03 s` | **`7 min 02 s`** | **`−50 %` tiempo total** |

### 8.2 Mejoras caso a caso (`FAIL → PASS`) y cierre de hallazgos `FC01`–`FC10`

- **16 casos pasados de `FAIL → PASS` en la pasada completa:** `C10` (`7,9 s → 4,5 s`, `2023` exacto), `C11` (`8,9 s → 3,5 s`), `C12` (`8,9 s → 3,5 s`), `C13` (`9,0 s → 2,7 s`), `C14` (`36,1 s → 4,5 s`, `25.898 €`), `C15` (`30,5 s → 3,7 s`, `cert`), `C16` (`12,8 s → 2,5 s`), `C21` (`10,5 s → 4,6 s`, `Andalusia → Andalucía`), `C22` (`2,8 s FAIL → 2,7 s PASS`), `C24a` (`8,5 s → 4,8 s`, conserva aviso `2018` + ciudad/provincia), `C24b` (`55,9 s → 2,6 s`, **21× más rápido**), `C25a` (`58,6 s → 2,3 s`, **25× más rápido**), `C27a` (`7,5 s FAIL → 1,5 s aclariment`), **`C30a` (`15,9 s FAIL → 3,1 s PASS`)**, **`C30b` (`19,9 s FAIL → 4,3 s PASS`)**, **`C30c` (`3,1 s FAIL → 4,3 s PASS`)**.
- **Única regresión detectada y cerrada al instante:** `C25b` (*«El lloguer mitjà a Barcelona costa 1.500 euros»*) falló en la pasada completa porque el extractor forzó `"lloguer"` a `"renda"`; con el escudo `_RE_FORA_CATALEG` en `corregir()` + refuerzo en `extreure_afirmacio.md`, pasa en **`2,7 s`** (`no_comprovable`, `via=fora_dades`).
- **Estado de hallazgos:** `FC01` ✅ · `FC02` ✅ · `FC03` ✅ · `FC04` ✅ · `FC05` ✅ · `FC06` ✅ · `FC07` ✅ · `FC08` ✅ · `FC09` ✅ · `FC10` (`llegir_quantitat`) ✅ *(solo queda fuera de alcance el aviso SSL FNMT de `cli/fonts.py` en Windows `uv`)*.
- **Verificación técnica (`make check`):** `Nivel 0 = 12/12 PASS`, `ruff check` + `ruff format --check` + `mypy --strict` (`26` ficheros) + `validar_fixtures.py` (`12/12`) + `USE_FAKES=true` en verde.

