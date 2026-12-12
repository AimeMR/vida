# 07 · Datos e ingesta

## Origen

Datos abiertos estáticos, descargados al inicio del proyecto y cargados en DuckDB con `make ingest`. Durante la demo no se consulta ninguna API en directo.

| Fuente (`data/raw/<nom>.json`) | Dataset | Tabla | Cobertura |
| --- | --- | --- | --- |
| `municipis` | Dades Obertes `9aju-tpwc` (Municipis de Catalunya) | `dim_territori` | 947 municipios, 43 comarcas |
| `padro` | Dades Obertes `t8qj-f8j4` (Padró per municipi, any i sexe) | `poblacio_municipis` | 2009–2025, sin 2018 |
| `piramide` | Dades Obertes `7yq2-acdk` (Registre central de població del CatSalut) | `piramide_edats` | último año, edad simple |
| `indicadors` | Dades Obertes `8aaj-ypcb` (Indicadors territorials, Observatori del Territori) | `atur_municipis` | 2023 y 2024 |
| `renda` | Idescat `taules/v2/rfdbc/21181/25017/mun` (RFDB municipal, JSON-stat) | `renda_municipis` | 2010–2023, municipios > 5.000 hab. (~470) |
| `ine_padro` (CSV) | INE tabla 29005 (padrón por municipio y sexo) | `dim_territori_espanya`, `poblacio_municipis_espanya` | España, 8.132 municipios, 1996–2026 (sin 1997) |
| `ine_renda` (CSV) | INE tabla 53689 (ADRH, renta media por CCAA y provincia) | `renda_provincies_espanya`, `renda_ccaa_espanya` | 2015–2024 (País Vasco y Navarra desde 2021) |

Las fuentes del INE (A19) se explican en [`21-datos-ine.md`](21-datos-ine.md): códigos INE de 5 dígitos, sin comarcas, y Catalunya aparece también en las tablas `_espanya` con las mismas cifras oficiales. La descarga usa el almacén de certificados del sistema, porque el certificado del INE (FNMT) no está en `certifi`.

La fuente de paro no es Idescat (no publica el paro registrado por municipio en su API): es la tasa de paro registral del Observatori del Territori. La pirámide sale del registro del CatSalut, no del padrón, porque es la única fuente abierta por edad simple y municipio.

> **D19 sigue pendiente:** confirmar con la organización (events@eurecat.org) si darán datasets. Si los dan, entran por la misma ingesta.

## Pipeline

```mermaid
flowchart LR
    DL["data/scripts/descarrega_*.py<br/>→ data/raw/ (gitignored)"] --> PL["Polars<br/>limpieza: tipos, códigos con ceros, nombres en snake_case,<br/>municipios con el artículo delante"]
    PL --> DB[("data/vida.duckdb")]
    PL --> Y["data/catalog/*.yaml<br/>(se revisa a mano)"]
    DB --> V["vistas v_* semánticas frecuentes"]
```

- `make ingest` = `uv run vida-ingest todo`: descarga lo que falte en `data/raw/` (`--force` para repetir), carga DuckDB y comprueba el catálogo. También `vida-ingest descarrega [font]`, `carrega` (sin red) y `comprova`.
- Código: `adapters/inbound/cli/` (`fonts.py` descarga con httpx, `transformacions.py` limpia con Polars, `ingest.py` carga vía Parquet, sin pyarrow). Las vistas están en `data/sql/vistes.sql`. `application/ingerir_dataset.py` comprueba que catálogo y base cuadran: si una tabla no está en el catálogo, el agente no la ve y la guarda la bloquea.
- La base se escribe en `vida.duckdb.tmp` y se sustituye al final: si la API la tiene abierta, ciérrala antes.
- **El año se llama `periode`, no `any`:** `any` es palabra reservada en DuckDB y obligaría al LLM a escribir `"any"` entre comillas. En el catálogo su `tipus` sigue siendo `any`.
- Los años que la fuente publica copiando el anterior (2018 y 2026 del padrón) se descartan en la limpieza.
- Los códigos territoriales se guardan siempre como `VARCHAR` con ceros a la izquierda (`'08019'` → se completa al de 6 dígitos con `dim_territori`).
- Toda tabla de hechos con territorio lleva `codi_comarca` o `codi_municipi` que exista en `dim_territori`.
- La base se abre en runtime con `duckdb.connect(path, read_only=True)`.

## Catálogo YAML (con metadatos de cobertura)

Uno por tabla o vista en `data/catalog/`. Es la fuente única de verdad para el pipeline agéntico (`CatalegPort`): alimenta tanto la **Barrera 1** (`catdecide-1` Fase 2A vía `cataleg.cobertura()`) como el **contexto de esquema y cobertura** del agente SQL (`cataleg.esquema_complet()`). Por eso las descripciones, etiquetas y límites de cobertura van en catalán y tienen que ser exactos.

```yaml
taula: poblacio_municipis
descripcio: Població empadronada per municipi i any.
cobertura:
  ambit: Catalunya (947 municipis, 43 comarques)
  periode: "2009–2025 (sense 2018)"
  restriccions: "Dades anuals per municipi i sexe; no inclou barris ni districtes."
font:
  id: idescat_padro
  nom: "Idescat · Padró municipal d'habitants"
  url: https://www.idescat.cat/
  data_actualitzacio: 2025-01-01
columnes:
  - { camp: periode, etiqueta: Any, tipus: any }
  - { camp: codi_municipi, etiqueta: Codi municipi, tipus: codi_geo, nivell: municipi }
  - { camp: municipi, etiqueta: Municipi, tipus: text }
  - { camp: codi_comarca, etiqueta: Codi comarca, tipus: codi_geo, nivell: comarca }
  - { camp: comarca, etiqueta: Comarca, tipus: text }
  - { camp: poblacio, etiqueta: Població, tipus: enter, unitat: habitants }
exemples:
  - "Quins són els municipis més poblats del Vallès Occidental?"
```

`tipus` usa los mismos valores que `Camp.tipus` del contrato. El bloque `cobertura` es clave para la doble barrera de BD acotada (D56): permite avisar sin inventar SQL cuando el usuario pide un año ausente (p. ej. 2018 en padrón, 2025 en renta), un municipio < 5.000 hab. en `renda_municipis` o un indicador inexistente en la BD.

### Bloques `nivells` y `mesures` (D62, `docs/16` §5.1)

Dicen a qué niveles se puede llevar cada tabla y cómo se agrega cada medida al subir de nivel. Los lee `CatalegPort.nivells(taula)` y `CatalegPort.mesures(taula)`; `esquema_complet()` no los incluye.

```yaml
nivells:
  territori:
    base: municipi                                   # el nivel más fino de la tabla
    disponibles: [municipi, comarca, provincia, catalunya]
    unio: dim_territori                              # tabla para subir de nivel
    notes: { municipi: "Només municipis de més de 5.000 habitants" }   # opcional
  sexe: { base: per_sexe, disponibles: [per_sexe, total] }
  equivalents: [atur_municipis]                      # misma medida en otra tabla, a otro nivel
mesures:
  poblacio: { agregacio: suma }
  taxa_atur: { agregacio: ponderada, pes: poblacio }               # taula_pes: None = la misma tabla
  rfdb_per_habitant: { agregacio: quocient, numerador: "rfdb_milers_eur * 1000", denominador: poblacio, taula_pes: poblacio_municipis }
  index_rfdb: { agregacio: no_agregable }                          # ese nivel no se ofrece
```

Dimensiones posibles: `territori`, `sexe`, `edat`, `temps`. `dim_territori` no lleva bloque. Valores de hoy: `poblacio_municipis`, `renda_municipis`, `atur_municipis`, `piramide_edats` y `v_piramide_edats` van de `municipi` a `catalunya`; `v_atur_comarques` solo `comarca` (sin peso, con `equivalents: [atur_municipis]`); `v_poblacio_any` solo `catalunya`.

## Batería de preguntas de referencia (evaluación, no hardcodeadas)

Estas consultas sirven como **batería de prueba y validación** para medir precisión, cobertura y selección visual del pipeline; **no se hardcodean ni se cachean** (D56): el pipeline resuelve cualquier pregunta libre dentro del catálogo y avisa de las que queden fuera. Las vistas `v_*` siguen siendo útiles como capa semántica limpia en DuckDB para simplificar agregaciones frecuentes:

| Pregunta de referencia | Vista / tabla esperada | Gráfico coherente esperado |
| --- | --- | --- |
| Municipis més poblats d'una comarca | `poblacio_municipis` | `barres` horizontal |
| Evolució de la població de Catalunya | `v_poblacio_any` | `linia` |
| Atur per comarques 2023 vs 2024 | `v_atur_comarques` (columnas `taxa_atur_2023`, `taxa_atur_2024`, `variacio_punts`; media ponderada por población) | `mapa` comparativa |
| Piràmide d'edats d'un municipi | `v_piramide_edats` (grupos de 5 años; `piramide_edats` por edad simple) | `piramide` |
| Renda per municipi | `renda_municipis` | `mapa` extrusió |
| Distribució de la renda | `renda_municipis` | `histograma` / `caixa` per comarca |
| *(Control fuera de BD)* Accidents de trànsit a Barcelona el 2024 | — (Barrera 1: `catdecide-1`) | `estat = fora_abast` |
| *(Control fuera de cobertura)* Renda municipal de 2025 | — (Barrera 2: agente SQL) | `estat = sense_dades` |

## Ficheros generados (gitignored)

`data/raw/`, `data/vida.duckdb` (y `vida.duckdb.tmp` si una carga falla), `data/vida_converses.sqlite`, la carpeta temporal (`TMP_DIR`).
