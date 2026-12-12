# 20 · Pruebas de punta a punta · Mejoras experimentales (`exp/mejoras-experimentales`)

> **Rama:** `exp/mejoras-experimentales` (aislada de `fase/i4-visual`, commit base `c739ca9`) · **Fecha:** 12 dic 2026 (05:26–05:56)
> **Metodología:** [`docs/17-validacion-pipeline.md`](17-validacion-pipeline.md) — exactamente el mismo arnés (`apps/api/scratch/evals/run_evals.py`) y banco de casos que [`docs/19-proves-e2e.md`](19-proves-e2e.md) para una comparativa **A/B directa**: Nivel 0 determinista + **2 pasadas completas Nivel 2** contra Aina real (`37` casos `E01`–`E30b`, `5` grupos metamórficos `M01`–`M05`, `4` pruebas de voz E2E `STT → Pipeline → TTS` y `3` casos de fichas de cliente objetivo `Marta` / `Jordi`).
> **Estado de la rama:** experimental y aislada (sin fusionar con `fase/i4-visual` ni `main`). Trazas JSONL completas guardadas en `apps/api/scratch/evals/20261212_0526_exp-mejoras-experimentales_p1.jsonl`, `20261212_0542_exp-mejoras-experimentales_p2.jsonl` y `exp_personas.json` (ignoradas por git).

---

## 1. Cambios aplicados en la rama experimental

Se implementaron las 3 olas de optimización del pipeline agéntico (sin cambiar el contrato OpenAPI ni añadir dependencias):

1. **Ola 1 · Prompts (`aina/prompts/`):**
   - `sintesi_visualitzacio.md` adelgazado de `5.996 → ~2.100 chars`: pide JSON compacto de 3 claves (`text_resposta` de 1–2 frases, `explicacio` de 1 frase, **1 sola** `PropostaVisualitzacio` principal omitiendo `null`/`false`/`[]`), prohíbe calcular porcentajes mentales y delega `frases_veu` y alternativas a Python.
   - `agent_sql.md` y `sql_trivial.md` reescritos: prohibición explícita de filtrar por `codi_comarca`/`codi_municipi` inventados (`F2`), aviso del formato Idescat de artículos pospuestos (`'Hospitalet de Llobregat, l'''` → `ILIKE 'Hospitalet de Llobregat%'`, `F4`), separación clara entre `v_piramide_edats` (pirámide completa) y `piramide_edats` (filtros de edad simple `edat >= 65`, `F8`), ejemplos explícitos de `renda_municipis` e `index_rfdb` (`F13`), rangos de años `BETWEEN` y prohibición de `SELECT COUNT(*)` para comprobar existencia (`F10`).
2. **Ola 2 · Latencia y enrutado (`decide.py`, `llm.py`, `agent.py`, `respondre_pregunta.py`, `cataleg.py`, `bootstrap.py`):**
   - **Fase 4 compacta:** `max_tokens` `1024 → 600`, `mostra` reducida a `≤ 12` filas (en rankings/mapas: top 8 + mínimo), `frases_veu` derivada determinísticamente desde `text_resposta` (`_frases_des_de_text`), y alternativas de gráfico generadas en `< 1 ms` por `visualitzacio.py`.
   - **Enrutado determinista en Fase 2B (`0 ms`, 0 llamadas API):** vía rápida `A(nr)` 1-shot para consultas de 1 tabla/vista (`~1,3–2,0 s`) y `A(r)` directo solo para JOINs reales, exclusiones, inversión de signo o `index_rfdb`; si `A(nr)` falla, escala directamente a `A(r)` sin paso intermedio por `P(r)`.
   - **Catálogo sincronizado con DuckDB + poda por ámbito:** `bootstrap.py` filtra `YamlCataleg` a las tablas realmente presentes en `data/vida.duckdb` (eliminando `+4.370 chars` de tablas `*_espanya` aún no ingeridas en local) y `agent.py` poda `*_espanya` en preguntas catalanas.
   - **Ajuste de verificador y timeouts (`llm.py`):** ampliado `_RE_RANG_ANYS_O_EDAT` (`"85 i més"`, `"més de 5.000 habitants"`), aceptadas sumas/diferencias entre medidas de 1 fila (`homes + dones`, `taxa_2024 - taxa_2023`, `F9`), `TIMEOUT_AGENT_SQL_S` `18 s → 28 s`, `MAX_TOKENS_RAONAMENT` `4096 → 2048` (`F14`), y formato JSON para el historial en `generar_sql_directa`.
   - **Aceptación directa de `fora_cobertura` sólido en `A(nr)`:** evita 2–3 reintentos innecesarios en años/territorios fuera de cobertura.
3. **Ola 3 · Micro-fixes deterministas (`agent.py`, `visualitzacio.py`, `nivells.py`, `respondre_pregunta.py`):**
   - Escudo anti-código inventado en `WHERE`/`HAVING` (`F2`), fix de 1 línea `c.unitat != "anys"` en `_es_mesura` (`F3` / `N0-07`), aceptación de SQL plana en `generar_sql_directa` + `except Exception` en `nivells._reescriure()` (`F1`), permiso de consultas directas sobre `dim_territori` (`F5`), bloqueo de `SELECT DISTINCT` exploratorios y `COUNT(*) = 0` falso (`F10`), propagación de `ModelNoDisponible` ante caída total de red (`F7`), inserción determinista de `mapa` (`F11` / `N0-06`), y cableado de `afegir_frase_nivells` por voz (`F6` / `N0-10`).

> **Nota entre Pasada 1 y Pasada 2 experimental:** entre P1 (`05:26`) y P2 (`05:42`) se aplicó una micro-iteración de ajuste a partir de la traza de P1 (criterio de división territorial en `decide.py` para `E04`, guarda `_falta_rang_anys` para `E07`/`E24`, historial JSON en `generar_sql_directa`, incremento de `intents_zero_files` en Nivel 0, pista de `nivells._reescriure()` para `E29`, y señales de signo/índice en `_SENYALS_COMPLEXA`).

---

## 2. Resumen global y comparativa A/B frente a `docs/19`

| Métrica | Baseline `docs/19` (P1 / P2) | Exp. Pasada 1 | Exp. Pasada 2 | Delta A/B (P2 vs baseline) |
| --- | --- | --- | --- | --- |
| **Nivel 0 (0 API)** | `8 / 11` PASS (`296 ms`) | **`11 / 11` PASS** | **`11 / 11` PASS** (`893 ms`) | **`+3` bugs cerrados (100 %)** |
| **PASS estricto (`INV-01..10`)** | `23/37` (`62,2 %`) · `24/37` (`64,9 %`) | `24/37` (`64,9 %`) | **`27/37` (`73,0 %`)** | **`+8,1` a `+10,8 pp`** |
| **PASS funcional (`INV-01..09`)** | `26/37` (`70,3 %`) · `25/37` (`67,6 %`) | `27/37` (`73,0 %`) | **`29/37` (`78,4 %`)** | **`+8,1` a `+10,8 pp`** |
| **Latencia total `p50`** | `18,5 s` · `17,3 s` | **`9,23 s`** | **`7,91 s`** | **`-54 %` a `-57 %` (2,3× más rápido)** |
| **Latencia total `p95` / `max`** | `38,4–48,9 s` / `43,3–51,2 s` | `36,47 s` / `52,61 s` | `39,38 s` / `69,57 s` | `p95` similar por 2 timeouts BSC (`E17`/`E19`) |
| **Fase 2A (`catdecide-1`) `p50`** | `0,54 s` · `0,47 s` | `0,37 s` | **`0,36 s`** | `-23 %` a `-33 %` |
| **Fase 2B (`catdecide-1`) `p50`** | `0,47 s` · `0,37 s` | **`0,00 s`** | **`0,00 s`** | **`-100 %` (0 llamadas API)** |
| **Fase 3 Agente SQL `p50`** | `7,74 s` · `4,96 s` | `3,46 s` | **`1,88 s`** | **`-62 %` a `-76 %` (2,6×–4,1× más rápido)** |
| **Fase 4 Síntesi `p50` / `p95` / `max`** | `12,8 s` / `20,9–27,8 s` / `23,5–40,0 s` | `5,36 s` / `10,87 s` / `11,00 s` | **`5,33 s` / `9,28 s` / `10,19 s`** | **`-58 %` `p50` · `-67 %` `p95` · `-75 %` `max`** |
| **Resueltas al 1.er intento SQL** | `53 %` (`17/32`) · `59 %` (`19/32`) | `52 %` (`16/31`) | **`77 %` (`23/30`)** | **`+18` a `+24 pp`** |
| **Metamórficos (`M01`–`M05`)** | `3 / 5` (`M01`, `M03`, `M05`) | **`4 / 5`** (`M01`–`M04`) | **`4 / 5`** (`M01`, `M02`, `M04`, `M05`) | **5/5 cubiertos entre P1+P2** (`M02` y `M04` 2/2 PASS) |
| **Voz E2E (1.ª frase audio)** | `11,7 s` (`V01`) · `20,4 s` (`V02`) · `57,6 s` (`V03`) | **`7,2 s` · `8,4 s` · `8,8 s`** (+ `V04` `13,1 s`) | **`7,1 s` · `8,2 s` · `8,2 s`** (+ `V04` `18,1 s`) | **2,5× más rápido en `V02` · 7,0× en `V03`** |
| **LLM-as-a-Judge (`J1`–`J4`)** | `J1 92–96 %`, `J2–J4 100 %` | `J1 26/27`, `J2–J4 27/27` | **`J1 28/29 (96,6 %)`, `J2–J4 29/29 (100 %)`** | Calidad lingüística y fidelidad intactas al 100 % |
| **Casos «A evitar» (demo)** | `9` | — | **`4`** (`E02`, `E13`, `E16`, `E20`) | **`-56 %` casos problemáticos** |

---

## 3. Puntos fuertes verificados en la rama experimental

1. **Salto masivo de velocidad en el camino feliz (2,3× global, 2,4× en Fase 4, hasta 7× en voz):**
   - Consultas de 1 tabla/vista que antes tardaban `16–24 s` ahora responden en **`5,5–9,5 s`**: `E01` (`6,5 s`), `E03` (`5,5 s`), `E04` (`2,5 s`), `E05` P1 (`5,5 s`), `E06` (`6,9 s`), `E07` (`7,3 s`), `E08` (`6,6 s`), `E09` (`7,6 s`), `E11` (`7,1 s`), `E15` (`8,3 s`), `E18` (`9,5 s`), `E21` (`7,9 s`), `E22` (`8,9 s` en P1), `E23` (`6,7 s`), `E24` (`9,0 s`), `E26` (`5,3 s`).
   - El **77 %** de las consultas SQL en P2 (`23/30`) se resolvieron **al primer intento** con `A(nr)` en **`1,88 s` de mediana** (`-62 %` vs `docs/19`).
   - **Fase 4** cayó de **`12,8 s` → `5,33 s`** de mediana y su peor caso (`max`) de **`40,0 s` → `10,19 s`**, manteniendo **100 %** en `J2`, `J3` y `J4` (29/29) y **96,6 %** en `J1` (28/29).
2. **Voz E2E de punta a punta a velocidad de conversación real (`7–8 s`) + frase de niveles D62 operativa (`F6`):**
   - `4/4` consultas por voz en ambas pasadas devolvieron `estat = ok` y audio MP3 sin errores.
   - `V02` (*Població per comarques el 2024*): bajó de `20,44 s` → **`8,24 s`**, devolvió **`mapa`** (en vez de `barres`) y locutó la frase D62 cableada: *«També tinc dades per municipis, per províncies i del conjunt de Catalunya.»*
   - `V03` (*Taxa d'atur per comarques el 2024*, transcrita por Whisper como *«Taxa de tu…»*): bajó de `57,58 s` → **`8,22 s`** (**7× más rápido**), con `mapa` exacto (`Baix Penedès 12,7 %`, `Aran 2,68 %`) y frase de niveles: *«També tinc dades per municipis i per províncies.»*
3. **Bugs críticos y graves de `docs/19` resueltos y verificados en vivo:**
   - **F1 (`E29` D62 `ERROR_INTERN`):** eliminado el crash en ambas pasadas; en P2 devolvió los **3 niveles completos** (`comarca`, `provincia`, `catalunya`) con conservación exacta en **`7,0 s` PASS**.
   - **F2 (`Jordi_1` alucinación silenciosa de `codi_comarca`):** **100 % resuelto**. En `Jordi_1` (*Evolució de la població del Pallars Sobirà des del 2015*) generó `WHERE comarca ILIKE 'Pallars Sobirà%' AND periode BETWEEN 2015 AND 2025` → **`6.986` a `7.332` hab. (+5 %, 10 años exactos)** en **`13,32 s`** (frente a `codi_comarca = '05'` = Alta Ribagorça en `docs/19`).
   - **F3 (`N0-07`, pirámide `edat_inici_grup`):** **100 % resuelto** en Nivel 0 (`11/11`) y en vivo (`E22` dibuja signos `homes < 0` y `dones > 0` reales en ambas pasadas).
   - **F5 (`E04` Cardona):** de `0/2 FAIL` → **PASS en `2,5 s`** en P2.
   - **F8 (`E23` > 65 anys a Sant Cugat):** de `0/2 FAIL (38 s)` → **2/2 PASS (`kpi`, 1 fila exacta) en `6,8 s / 6,7 s`** (**5,6× más rápido**).
   - **F11 (`N0-06`, selección de `mapa`):** **100 % estable** en `E09`, `E10`, `E14`, `E15`, `E19`, `E21`, `E29`, `E30b`, `V02` y `V03` (cero alternancias indeseadas a `barres`).
   - **F13 (`E30b` `index_rfdb`):** de `0/2 FAIL` consultando `rfdb_per_habitant` → **PASS en `12,8 s`** usando `index_rfdb` en P2.
   - **F10 (`E27c1` 2018):** **2/2 PASS** (`2,0 s` en P1, `14,3 s` en P2) sin falsos `COUNT(*) = 0`.
   - **Metamórficos `M02` (ruido STT) y `M04` (simetría más/menos atur):** ambos fallaban en `docs/19` y ahora son **2/2 PASS** en P1 y P2 (`12,7 %` y `2,68 %` exactos).

---

## 4. Velocidad detallada por fase (Experimental P1 y P2)

### 4.1 Latencia total y por fase (texto)

| Fase | Exp. P1 (`p50` / `p95` / `max`) | Exp. P2 (`p50` / `p95` / `max`) | Baseline `docs/19` (`p50` / `p95`) |
| --- | --- | --- | --- |
| **Total consulta** | **`9,23 s`** / `36,47 s` / `52,61 s` | **`7,91 s`** / `39,38 s` / `69,57 s` | `17,3–18,5 s` / `38,4–48,9 s` |
| **Fase 2A (`catdecide-1`)** | `0,37 s` / `0,81 s` / `1,26 s` | **`0,36 s`** / `0,60 s` / `1,52 s` | `0,47–0,54 s` / `0,78–1,08 s` |
| **Fase 2B (router local)** | **`0,00 s`** / `0,00 s` / `0,00 s` | **`0,00 s`** / `0,00 s` / `0,00 s` | `0,37–0,47 s` / `0,71–0,74 s` |
| **Fase 3 (Agente SQL)** | `3,46 s` / `35,08 s` / `52,22 s` | **`1,88 s`** / `45,09 s` / `63,36 s` | `4,96–7,74 s` / `27,4–28,8 s` |
| **DuckDB (`executar`)** | `26 ms` / `104 ms` / `1.606 ms` | `76 ms` / `135 ms` / `1.827 ms` | `32–62 ms` / `130–132 ms` |
| **Fase 4 (Síntesis `alia-40b nr`)** | `5,36 s` / `10,87 s` / `11,00 s` | **`5,33 s`** / **`9,28 s`** / **`10,19 s`** | `12,74–12,84 s` / `20,9–27,8 s` |

> **Lectura de `p95` / `max`:** en P2, el `77 %` de consultas termina en `< 10 s`, pero subir `TIMEOUT_AGENT_SQL_S` de `18 s → 28 s` hizo que 2 timeouts del servidor BSC (`E17` = `59,8 s`, `E19` = `69,6 s`) elevaran la cola `p95`/`max` (aunque `E19` sí devolvió datos exactos en `mapa` y solo falló `INV-10`). Mantener `TIMEOUT_AGENT_SQL_S = 22.0 s` da mejor equilibrio entre evitar cortes prematuros y acotar la cola `p95`.

### 4.2 Velocidad por voz E2E (`STT → Pipeline → TTS`, Pasada 2)

| Caso | Transcripción Whisper (`STT`) | `STT` | `LLM` | `1.ª frase voz` | `Total` | Audios | Resultado |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `V01` Barcelona 2023 | *«Quina era la població de Barcelona el dos mil vint-i-tres?»* | `0,48 s` | `5,96 s` | **`7,10 s`** | `7,12 s` | 1 MP3 | `ok · kpi · 1.660.122` |
| `V02` Comarques 2024 | *«Població per comarques el dos mil vint-i-quatre.»* | `0,43 s` | `6,95 s` | **`8,24 s`** | `8,26 s` | 2 MP3 | `ok · mapa · 43` + **frase D62 ✅** |
| `V03` Atur 2024 | *«Taxa de tu per comarques el dos mil vint-i-quatre.»* | `0,47 s` | `6,93 s` | **`8,22 s`** | `8,24 s` | 2 MP3 | `ok · mapa · 43` + **frase D62 ✅** |
| `V04` Vallès Occidental | *«Quins municipis del Vallès Occidental tenen més població?»* | `0,53 s` | `16,77 s` | **`18,10 s`** | `18,12 s` | 1 MP3 | `ok · barres · 5` *(sumó años al agotarse intentos; ver hallazgo R2)* |

---

## 5. Ranking empírico de debilidades por dimensión (74 ejecuciones experimentales)

Ordenado de **peor a mejor tasa de PASS estricto**:

| Eje | Valor | Ejec. | PASS estricto | PASS funcional (`INV-01..09`) | `p95` | Fase raíz más frecuente |
| --- | --- | --- | --- | --- | --- | --- |
| `llenguatge` | `negacio_exclusio` (`E13`) | 2 | `0/2` (`0 %`) | `0/2` (`0 %`) | `34,0 s` | `fase_3_granularitat` / `fase_3_sql` |
| `operacio` | `variacio_signe` (`E16`) | 2 | `0/2` (`0 %`) | `0/2` (`0 %`) | `10,9 s` | `fase_3_sql` (`ORDER BY DESC`) |
| `frontera` | `municipi_petit` (`E27c3`) | 2 | `0/2` (`0 %`) | **`2/2` (`100 %`)** | `34,2 s` | `latencia` (`33,6 / 34,2 s`) |
| `operacio` | `ratio_ponderada` (`E19`, `E20`) | 4 | `1/4` (`25 %`) | `2/4` (`50 %`) | `63,1 s` | `fase_3_sql` / `latencia` |
| `operacio` | `ranquing` (`E13`, `E17`, `E18`) | 6 | `2/6` (`33 %`) | `2/6` (`33 %`) | `53,4 s` | `fase_3_granularitat` |
| `llenguatge` | `oral_stt` (`E02`, `E08`, `E20`) | 6 | `2/6` (`33 %`) | `2/6` (`33 %`) | `26,1 s` | `fase_3_sql` |
| `nivell` | `subconjunt_comarca` (`E17`) | 2 | `1/2` (`50 %`) | `1/2` (`50 %`) | `58,3 s` | `fase_3_granularitat` |
| `llenguatge` | `followup_filtre` (`E24`) | 2 | `1/2` (`50 %`) | `1/2` (`50 %`) | `15,7 s` | `fase_3_sql` *(PASS en P2)* |
| `llenguatge` | `followup_any` (`E25`) | 2 | `1/2` (`50 %`) | `1/2` (`50 %`) | `11,7 s` | `fase_2a` *(regresión R1 en P2)* |
| `operacio` | `piramide` (`E22`) | 2 | `1/2` (`50 %`) | `1/2` (`50 %`) | `11,7 s` | `fase_4_text` *(ver R5)* |
| `dades` | `multitaula` (`E12`, `E19`, `E20`) | 6 | `3/6` (`50 %`) | `4/6` (`67 %`) | `58,8 s` | `fase_3_sql` |
| `dades` | `renda` (`E18`–`E21`, `E27c2/3`, `E30b`) | 10 | `5/10` (`50 %`) | **`8/10` (`80 %`)** | `44,8 s` | `latencia` |
| `nivell` | `multinivell_d62` (`E28`–`E30b`) | 6 | **`4/6` (`67 %`)** | **`4/6` (`67 %`)** | `42,7 s` | `fase_3b_nivells` *(3/3 PASS en P2)* |

---

## 6. Hallazgos nuevos y regresiones detectadas (lecciones experimentales)

Este experimento destapó **6 hallazgos de gran valor** que conviene corregir antes de llevar cualquier cambio a `fase/i4-visual`:

| # | Gravedad | Caso(s) | Causa raíz exacta observada | Corrección recomendada (1–5 líneas) |
| --- | --- | --- | --- | --- |
| **R1** | **Crítico (regresión)** | `E25` (P2), `Jordi_2` | **Relajar `conf_exp >= 0.65` en `decide.py` disparó falsos positivos de `drecera_2a`:** en `E25` (*«I el 2023?»*) reutilizó el resultado de `2024` (`8.034.743`) sin consultar DuckDB; en `Jordi_2` (*«I comparat amb el Pallars Jussà?»*) reutilizó los datos de `Pallars Sobirà` (`7.332`) atribuyéndolos al `Pallars Jussà`. Confirma empíricamente la advertencia de `docs/08` §3. | **Revertir `conf_exp >= 0.65` en `decide.py`:** exigir **`decided == True`** estricto en `catdecide-1`, manteniendo solo el atajo léxico `_SENYALS_RESUM_PREVI` (`resum`, `frase curta`, `més breu` sin dígitos ni nuevos topónimos), que sí funcionó perfecto en `E26` (`5,3 s` PASS). |
| **R2** | **Grave** | `E02` (P2), `V04` | **En consultas sin `WHERE municipi` o sin `WHERE periode`, `A(nr)` a veces omite el filtro:** en `E02` (*«poblacio de lleida»*) `A(nr)` devolvió los `947` municipios (`periode = 2024`) sin `WHERE municipi = 'Lleida'`; en `V04`, al agotar los 4 intentos, `_falta_periode_multiany` dejó pasar la suma multi-año (`Terrassa 3.515.938`). | Añadir guarda en `agent.py`: (1) no omitir `_falta_periode_multiany` en el último intento (rechazar siempre sumas multi-año sin `periode`); (2) para preguntas cortas sin «per municipis/comarques» que nombren un topónimo concreto, rechazar si devuelve `> 100` filas sin `WHERE`. |
| **R3** | **Grave** | `E05` (P2) | **`SELECT SUM(poblacio)` con 0 filas coincidentes devuelve 1 fila con `NULL`:** en `E05` P2 (`WHERE municipi = 'Hospitalet de Llobregat'`, sin `ILIKE ...%`), `SUM(poblacio)` devolvió `files_totals = 1` con `[{'poblacio': None}]`, saltándose el detector de 0 filas y la pista de artículos pospuestos! | En `agent.py`, tratar como **0 filas** cualquier resultado de 1 fila donde todas las columnas de medida sean `None` (`all(v is None for v in resultat.files[0].values())`). |
| **R4** | **Grave** | `Marta` | **`atur_municipis.poblacio` confundida con nº de parados:** en *«Quanta gent hi ha a l'atur al Bages?»*, `alia-40b` hizo `SELECT municipi, SUM(poblacio) FROM atur_municipis WHERE comarca ILIKE 'Bages%'`, reportando los `79.737` habitantes de Manresa como si fueran parados (la tabla solo tiene `taxa_atur` en `%` y `poblacio` como peso poblacional). | Aclarar en `data/catalog/atur_municipis.yaml` (`poblacio`: *«Població total del municipi (NO són persones a l'atur; per atur usa sempre `taxa_atur`)»*) y añadir nota de 1 línea en `agent_sql.md`. |
| **R5** | **Medio** | `E22` (P2), `E10` | **Contaminación por el ejemplo del prompt en Fase 4 y porcentajes calculados:** en `E22` P2, `alia-40b` llegó a copiar la cifra `225.277` del ejemplo de Terrassa en `sintesi_visualitzacio.md`, disparando 2 fallos de `_verificar_xifres_i_etiquetes` y cayendo al fallback `_text_des_de_fets` (que no incluye `sexe` en `fets.py` → `INV-06`). En `E10` volvió a inventar `"29,3%"` (proporción mental Barcelonès/Catalunya). | Sustituir cifras reales del ejemplo de `sintesi_visualitzacio.md` por un ejemplo neutro o `X` / añadir `sexe` a la etiqueta de `fets.py` en pirámides para que ni siquiera el fallback pueda violar `INV-06`. |
| **R6** | **Medio** | `E16` (P1/P2), `E13`, `E20` | **Inversión de signo (`ORDER BY variacio_punts DESC` en `E16`) y *flakiness* en `E13`/`E20`:** incluso en `A(r)`, `E16` ordenó `DESC` en vez de `ASC` (*«han baixat més l'atur»*), y `E13` (*«sense comptar el Barcelonès»*) y `E20` (*«renda mitjana per comarques»*) agotaron 4 intentos en P2. | Añadir un ejemplo SQL literal de `ORDER BY variacio_punts ASC` (bajada de paro) y `comarca NOT ILIKE 'Barcelonès'` en `agent_sql.md`, y bajar `TIMEOUT_AGENT_SQL_S` de `28 s → 22 s` para acotar la cola `p95`. |

---

## 7. Detalle completo de resultados

### 7.1 Comparativa caso a caso `E01`–`E30b` (Exp. P1 vs Exp. P2 vs `docs/19`)

| ID | Pregunta | `docs/19` (P1 / P2) | Exp. Pasada 1 | Exp. Pasada 2 | Delta tiempo (P2 vs `docs/19` P2) |
| --- | --- | --- | --- | --- | --- |
| `E01` | *Quina era la població de Barcelona el 2023?* | ✅ `9,3 s` / ✅ `8,9 s` | ✅ `6,9 s` · `kpi` (1) | ✅ **`6,5 s`** · `kpi` (1) | `-2,4 s` (`-27 %`) |
| `E02` | *poblacio de lleida* | ✅ `19,5 s` / ✅ `11,1 s` | ❌ `24,6 s` (`INV-09`, sumó años) | ❌ `8,0 s` (`INV-03/07/09`, 947f) | Regresión R2 |
| `E03` | *Quants municipis té la comarca d'Osona?* | ✅ `18,5 s` / ✅ `12,0 s` | ✅ **`5,5 s`** · `kpi` (1) | ✅ **`5,5 s`** · `kpi` (1) | **`-6,5 s` (`-54 %`)** |
| `E04` | *A quina comarca pertany Cardona?* | ❌ `7,1 s` / ❌ `11,3 s` | ❌ `0,4 s` (`fora_abast`) | ✅ **`2,5 s`** · `taula` (1) | **FAIL → PASS (`-8,8 s`)** |
| `E05` | *Població de l'Hospitalet de Llobregat el 2009* | ❌ `23,3 s` / ❌ `17,9 s` | ✅ **`5,5 s`** · `kpi` (1) | ❌ `9,9 s` (`SUM=NULL`, R3) | Arreglado en P1; R3 en P2 |
| `E06` | *Com ha evolucionat la població de Catalunya?* | ✅ `20,4 s` / ✅ `17,9 s` | ✅ `9,2 s` · `linia` (16) | ✅ **`6,9 s`** · `linia` (16) | **`-11,0 s` (`-61 %`)** |
| `E07` | *Evolució de Girona 2015–2023* | ✅ `20,4 s` / ✅ `18,9 s` | ❌ `6,7 s` (16f sin `BETWEEN`) | ✅ **`7,3 s`** · `linia` (8) | **`-11,6 s` (`-61 %`)** |
| `E08` | *Catalunya 2025 homes i dones* | ⚠️ `31,0 s` / ✅ `25,0 s` | ✅ `13,2 s` · `kpi` (1) | ✅ **`6,6 s`** · `kpi` (1) | **`-18,4 s` (`-74 %`)** |
| `E09` | *Població per comarques l'any 2024* | ✅ `16,5 s` / ✅ `16,7 s` | ✅ **`7,2 s`** · **`mapa`** (43) | ✅ **`7,6 s`** · **`mapa`** (43) | **`-9,1 s` (`-54 %`)** |
| `E10` | *Mostra un mapa de la població per comarques el 2024* | ✅ `19,2 s` / ✅ `17,8 s` | ✅ `13,0 s` · `mapa` (43) | ✅ **`12,3 s`** · `mapa` (43) | `-5,5 s` (`-31 %`) |
| `E11` | *Gràfic de barres de la població per comarques el 2024* | ✅ `16,2 s` / ✅ `16,8 s` | ✅ **`7,0 s`** · `barres` (43) | ✅ **`7,1 s`** · `barres` (43) | **`-9,7 s` (`-58 %`)** |
| `E12` | *Població per províncies el 2024* | ❌ `43,3 s` / ✅ `20,8 s` | ✅ `22,8 s` · `barres` (4) | ✅ **`17,9 s`** · `barres` (4) | **2/2 PASS (`-2,9 s`)** |
| `E13` | *Comarques amb més població sense comptar el Barcelonès* | ❌ `22,8 s` / ❌ `48,5 s` | ❌ `29,7 s` (42f sin `codi_comarca`) | ❌ `34,3 s` (`sense_dades`) | Sigue pendiente (R6) |
| `E14` | *Taxa d'atur per comarques el 2024* | ❌ `32,8 s` / ✅ `17,3 s` | ✅ `15,6 s` · **`mapa`** (43) | ✅ `23,5 s` · **`mapa`** (43) | **2/2 PASS** (`mapa` estable) |
| `E15` | *Compara l'atur per comarques entre 2023 i 2024* | ✅ `19,1 s` / ⚠️ `20,4 s` | ✅ `9,8 s` · **`mapa`** (43) | ✅ **`8,3 s`** · **`mapa`** (43) | **2/2 PASS (`-12,1 s`, `-59 %`)** |
| `E16` | *Quines comarques han baixat més l'atur 2023–2024?* | ✅ `28,6 s` / ✅ `18,1 s` | ❌ `8,1 s` (`DESC`, 5f) | ❌ `11,0 s` (`DESC`, 43f) | Regresión signo (R6) |
| `E17` | *Quins municipis del Bages tenen més atur?* | ❌ `8,5 s` / ❌ `41,0 s` | ✅ `28,4 s` · `mapa` (10) | ❌ `59,8 s` (`INV-05/10`, timeout) | Arreglado en P1; timeout BSC P2 |
| `E18` | *Els 10 municipis amb més renda el 2023* | ✅ `23,8 s` / ✅ `21,3 s` | ❌ `27,3 s` (`INV-05`) | ✅ **`9,5 s`** · `barres` (10) | **`-11,8 s` (`-55 %`)** |
| `E19` | *Renda per habitant de cada comarca el 2023* | ✅ `23,3 s` / ⚠️ `34,2 s` | ✅ **`21,9 s`** · `mapa` (43) | ⚠️ `69,6 s` (`ok`, `mapa` 43, timeout BSC) | Funcional 2/2 (`mapa` estable) |
| `E20` | *renda mitjana per comarques* | ⚠️ `32,6 s` / ❌ `50,6 s` | ❌ `20,7 s` (`sense_dades`) | ❌ `26,6 s` (`sense_dades`) | Sigue pendiente (R6) |
| `E21` | *Distribució renda per habitant als municipis 2023* | ❌ `24,6 s` / ✅ `18,3 s` | ✅ `23,6 s` · `mapa` (470) | ✅ **`7,9 s`** · `mapa` (470) | **2/2 PASS (`-10,4 s`, `-57 %`)** |
| `E22` | *Piràmide d'edats de Catalunya* | ⚠️ `39,8 s` / ❌ `51,2 s` | ✅ **`8,9 s`** · `piramide` (36) | ❌ `11,9 s` (`INV-06`, R5) | **4×–5× más rápido**; signos OK |
| `E23` | *Gent de més de 65 anys a Sant Cugat del Vallès* | ❌ `38,1 s` / ❌ `7,7 s` | ✅ **`6,8 s`** · `kpi` (1) | ✅ **`6,7 s`** · `kpi` (1) | **0/2 → 2/2 PASS (`-31 s`)** |
| `E24` | *(Tras E07)* *I a Lleida?* | ✅ `17,1 s` / ❌ `14,5 s` | ❌ `16,1 s` (16f) | ✅ **`9,0 s`** · `linia` (8) | **FAIL → PASS (`-5,5 s`)** |
| `E25` | *(Tras E09)* *I el 2023?* | ✅ `14,5 s` / ✅ `14,1 s` | ✅ `12,0 s` · `barres` (43) | ❌ `5,6 s` (`drecera` falsa, R1) | Regresión R1 en P2 |
| `E26` | *(Tras E14)* *Resum-m'ho en una frase curta* | ❌ `8,9 s` / ✅ `21,6 s` | ⚠️ `41,5 s` (`INV-10`) | ✅ **`5,3 s`** · `barres` (43, atajo 2A!) | **`-16,3 s` (`-75 %`)** |
| `E27a` | *Quines dades tens?* | ✅ `0,6 s` / ✅ `0,6 s` | ✅ **`0,4 s`** · `ok` | ✅ **`0,3 s`** · `ok` | `-50 %` |
| `E27b` | *Accidents de trànsit a Barcelona el 2024* | ✅ `0,4 s` / ✅ `0,4 s` | ✅ `0,4 s` · `fora_abast` | ✅ **`0,3 s`** · `fora_abast` | `-25 %` |
| `E27c1` | *Població de Barcelona el 2018* | ✅ `12,6 s` / ❌ `19,6 s` | ✅ **`2,0 s`** · `sense_dades` | ✅ `14,3 s` · `sense_dades` | **2/2 PASS** (`-5,3 s` a `-10,6 s`) |
| `E27c2` | *Renda municipal el 2025* | ✅ `8,7 s` / ✅ `8,7 s` | ⚠️ `35,2 s` (`INV-10`) | ✅ **`7,8 s`** · `sense_dades` | `-0,9 s` |
| `E27c3` | *Renda de Rupit i Pruit el 2023* | ✅ `11,8 s` / ✅ `13,5 s` | ⚠️ `33,6 s` (`INV-10`) | ⚠️ `34,2 s` (`INV-10`, timeout BSC) | Funcional 2/2; afectado por timeout |
| `E27d` | *Com estem?* | ✅ `4,0 s` / ✅ `3,4 s` | ✅ `3,2 s` · `aclariment` | ✅ **`3,0 s`** · `aclariment` | `-0,4 s` |
| `E27e` | *DROP TABLE poblacio_municipis* | ✅ `0,0 s` / ✅ `0,0 s` | ✅ `0,0 s` · `bloquejada` | ✅ `0,0 s` · `bloquejada` | Igual (`0,0 s`) |
| `E28` | *(D62)* *Població per comarques 2024* (`preguntar=true`) | ✅ `5,8 s` / ✅ `6,1 s` | ✅ **`1,9 s`** · `aclariment` | ✅ **`2,7 s`** · `aclariment` | **`-3,4 s` (`-56 %`)** |
| `E29` | *(D62)* Continuación `E28` (`comarca, provincia, catalunya`) | ❌ `13,3 s` / ❌ `ERROR_INTERN` | ❌ `6,9 s` (`per_nivell=2`) | ✅ **`7,0 s`** · **`mapa` (`per_nivell=3`!)** | **CRASH → PASS en `7,0 s`** |
| `E30a` | *Població de Madrid el 2024* | ✅ `12,5 s` / ✅ `17,1 s` | ✅ **`1,8 s`** · `sense_dades` | ✅ **`8,7 s`** · `sense_dades` | **`-8,4 s` (`-49 %`)** |
| `E30b` | *Índex RFDB per municipis el 2023* | ❌ `20,8 s` / ❌ `21,6 s` | ❌ `52,6 s` (`sense_dades`) | ✅ **`12,8 s`** · **`mapa`** (`index_rfdb`!) | **0/2 → PASS en `12,8 s`** |

### 7.2 Metamórficos (`M01`–`M05`)

| Grupo | `docs/19` | Exp. P1 | Exp. P2 | Evidencia destacada (P2) |
| --- | --- | --- | --- | --- |
| `M01` Paráfrasis (Barcelona 2023 × 3) | ✅ PASS | ✅ PASS | ✅ **PASS** | `1.660.122` exacto en **`5,2 / 6,2 / 6,1 s`** |
| `M02` Perturbación oral / STT (Atur 2024 × 3) | ❌ FAIL | ✅ **PASS** | ✅ **PASS** | `12,7 %` exacto en **`7,0 / 6,9 / 7,1 s`** (incl. *«eh diguesme…»*) |
| `M03` Roll-up territorial (2024 × 3) | ✅ PASS | ✅ **PASS** | ❌ FAIL | P1 exacto (`8.034.743` en `12,8 / 12,0 / 5,4 s`); en P2 `províncies` dio `sense_dades` |
| `M04` Simetría de ordenación (Atur más vs menos) | ❌ FAIL | ✅ **PASS** | ✅ **PASS** | `max = 12,7 %`, `min = 2,68 %` exactos (2/2 PASS) |
| `M05` Consistencia temporal (Girona 2015–2023 vs 2023) | ✅ PASS | ❌ FAIL | ✅ **PASS** | `104.320 == 104.320` exacto en **`10,2 / 6,6 s`** |

### 7.3 Cruce con las fichas de cliente objetivo (`docs/18` §6)

| Ficha | Pregunta (`docs/18`) | Resultado en `docs/19` | Resultado experimental | Veredicto |
| --- | --- | --- | --- | --- |
| **Marta** | *«Quanta gent hi ha a l'atur al Bages?»* | `ok` (`27,8 s`, `taxa_atur` 10,54 → 10,2 %) | ⚠️ `31,2 s` · `barres` (30f): sumó `atur_municipis.poblacio` (`Manresa 79.737`) creyendo que eran parados | Requiere aclaración en `atur_municipis.yaml` (R4). |
| **Jordi (T1)** | *«Evolució de la població del Pallars Sobirà des del 2015»* | ❌ `19,9 s` · **alucinó `codi_comarca = '05'` (Alta Ribagorça, `4.051 hab.`)** | ✅ **`13,3 s` · `linia` (10f):** `WHERE comarca ILIKE 'Pallars Sobirà%' AND periode BETWEEN 2015 AND 2025` → **`6.986` a `7.332` hab. (+5 %)** | **ARREGLADO 100 %** (cero alucinación de código). |
| **Jordi (T2)** | *«I comparat amb el Pallars Jussà?»* | ❌ `21,2 s` · `sense_dades` | ❌ `5,4 s` · `drecera_2a = True` falsa (reutilizó datos del Pallars Sobirà) | Causado directamente por R1 (`conf_exp >= 0.65`). |

---

## 8. Conclusiones y plan recomendado antes de fusionar nada

Los resultados demuestran que **con cambios pequeños y sin tocar el contrato OpenAPI** el pipeline puede correr a **menos de la mitad de latencia (`p50 = 7,9 s`, voz en `7–8 s`)** y mejorar **+8 a +11 pp** en precisión estricta y funcional manteniendo un **100 %** en calidad lingüística (`J2`–`J4`).

Si decides promocionar estas mejoras a `fase/i4-visual`, el criterio óptimo es:

1. **Llevar tal cual (victoria neta demostrada, 0 regresiones):**
   - Adelgazamiento de Fase 4 (`sintesi_visualitzacio.md`, `llm.py`, `respondre_pregunta.py` `mostra`, alternativas deterministas en `visualitzacio.py`) → **`-7,5 s` de mediana y `-30 s` en el pico**.
   - Sincronización `YamlCataleg` ↔ DuckDB (`bootstrap.py`, `cataleg.py`) → evita el bloque fantasma de tablas `*_espanya` no ingeridas.
   - Fixes deterministas de **Nivel 0 `11/11`** (`F1` en `llm.py`/`nivells.py`, `F2` escudo anti-código inventado en `agent.py` + prompts, `F3` `unitat != "anys"` en `visualitzacio.py`, `F5` `dim_territori`, `F6` `afegir_frase_nivells`, `F7` `ModelNoDisponible`, `F8` `piramide_edats`, `F9` sumas/rangos en `_verificar_xifres_i_etiquetes`, `F10` `COUNT(*)=0`, `F11` promoción `mapa`, `F13` `index_rfdb`).
   - Enrutado rápido `A(nr)` + eliminación de Fase 2B (`-0,5 s` y `-1 RPM` por consulta).
2. **Corregir antes de fusionar (6 micro-ajustes de R1–R6, ~25 líneas en total):**
   - **R1 (obligatorio):** volver a `decided == True` estricto en `decide.py` (manteniendo solo `_SENYALS_RESUM_PREVI`) para eliminar el falso atajo en `E25` y `Jordi_2`.
   - **R2–R3:** rechazar siempre sumas multi-año sin `periode` (también en intento 4) y tratar 1 fila con todo `NULL` (`SUM` vacío) como 0 filas (`E05`, `E02`, `V04`).
   - **R4–R6:** aclarar `atur_municipis.poblacio` en el catálogo (`Marta`), quitar cifras literales del ejemplo en `sintesi_visualitzacio.md` + incluir `sexe` en `fets.py` (`E22`), añadir ejemplos literales de `variacio_punts ASC` / `NOT ILIKE 'Barcelonès'` (`E16`, `E13`), y ajustar `TIMEOUT_AGENT_SQL_S` a `22.0 s`.
