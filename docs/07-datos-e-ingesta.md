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

La fuente de paro no es Idescat (no publica el paro registrado por municipio en su API): es la tasa de paro registral del Observatori del Territori. La pirámide sale del registro del CatSalut, no del padrón, porque es la única fuente abierta por edad simple y municipio.

> **D19 sigue pendiente:** confirmar con la organización (events@eurecat.org) si darán datasets. Si los dan, entran por la misma ingesta.

## Pipeline

```mermaid
flowchart LR
    DL["data/scripts/descarrega_*.py<br/>→ data/raw/ (gitignored)"] --> PL["Polars<br/>limpieza: tipos, códigos con ceros, nombres en snake_case"]
    PL --> DB[("data/vida.duckdb")]
    PL --> Y["data/catalog/*.yaml<br/>(se revisa a mano)"]
    DB --> V["vistas v_* para las preguntas estrella"]
```

- `make ingest` = `uv run vida-ingest todo`: descarga lo que falte en `data/raw/` (`--force` para repetir), carga DuckDB y comprueba el catálogo. También `vida-ingest descarrega [font]`, `carrega` (sin red) y `comprova`.
- Código: `adapters/inbound/cli/` (`fonts.py` descarga con httpx, `transformacions.py` limpia con Polars, `ingest.py` carga vía Parquet, sin pyarrow). Las vistas están en `data/sql/vistes.sql`. `application/ingerir_dataset.py` comprueba que catálogo y base cuadran: si una tabla no está en el catálogo, el agente no la ve y la guarda la bloquea.
- La base se escribe en `vida.duckdb.tmp` y se sustituye al final: si la API la tiene abierta, ciérrala antes.
- **El año se llama `periode`, no `any`:** `any` es palabra reservada en DuckDB y obligaría al LLM a escribir `"any"` entre comillas. En el catálogo su `tipus` sigue siendo `any`.
- Los años que la fuente publica copiando el anterior (2018 y 2026 del padrón) se descartan en la limpieza.
- Los códigos territoriales se guardan siempre como `VARCHAR` con ceros a la izquierda (`'08019'` → se completa al de 6 dígitos con `dim_territori`).
- Toda tabla de hechos con territorio lleva `codi_comarca` o `codi_municipi` que exista en `dim_territori`.
- La base se abre en runtime con `duckdb.connect(path, read_only=True)`.

## Catálogo YAML

Uno por tabla en `data/catalog/`. Es lo que lee el agente (`CatalegPort`), así que las descripciones y etiquetas van en catalán y tienen que ser buenas.

```yaml
taula: poblacio_municipis
descripcio: Població empadronada per municipi i any.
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

`tipus` usa los mismos valores que `Camp.tipus` del contrato.

## Preguntas estrella (demo)

Preparar una vista `v_*` por pregunta, para que el agente acierte a la primera y el gráfico sea el esperado:

| Pregunta | Vista | Gráfico esperado |
| --- | --- | --- |
| Municipis més poblats d'una comarca | `poblacio_municipis` | `barres` horizontal |
| Evolució de la població de Catalunya | `v_poblacio_any` | `linia` |
| Atur per comarques 2023 vs 2024 | `v_atur_comarques` (columnas `taxa_atur_2023`, `taxa_atur_2024`, `variacio_punts`; media ponderada por población) | `mapa` comparativa |
| Piràmide d'edats d'un municipi | `v_piramide_edats` (grupos de 5 años; `piramide_edats` por edad simple) | `piramide` |
| Renda per municipi | `renda_municipis` | `mapa` extrusió |
| Distribució de la renda | `renda_municipis` | `histograma` / `caixa` per comarca |

## Ficheros generados (gitignored)

`data/raw/`, `data/vida.duckdb` (y `vida.duckdb.tmp` si una carga falla), `data/vida_converses.sqlite`, la carpeta temporal (`TMP_DIR`).
