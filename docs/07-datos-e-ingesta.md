# 07 · Datos e ingesta

## Origen

Datos abiertos estáticos, descargados al inicio del proyecto y cargados en DuckDB con `make ingest`. Durante la demo no se consulta ninguna API en directo.

| Fuente | Ejemplos de tablas | Nivel |
| --- | --- | --- |
| Idescat (EMEX, padrón, atur, renta) | `poblacio_municipis`, `atur_comarques`, `renda_municipis`, `piramide_edats` | comarca, municipio |
| Dades Obertes de Catalunya (Socrata) | según el reto | variable |
| Tabla de códigos Idescat | `dim_territori` (codi_municipi 6 dígitos, codi_comarca 2 dígitos, nombres, provincia) | — |

> **D19 sigue pendiente:** confirmar con la organización (events@eurecat.org) si darán datasets. Si los dan, entran por la misma ingesta.

## Pipeline

```mermaid
flowchart LR
    DL["data/scripts/descarrega_*.py<br/>→ data/raw/ (gitignored)"] --> PL["Polars<br/>limpieza: tipos, códigos con ceros, nombres en snake_case"]
    PL --> DB[("data/vida.duckdb")]
    PL --> Y["data/catalog/*.yaml<br/>(se revisa a mano)"]
    DB --> V["vistas v_* para las preguntas estrella"]
```

- `make ingest` = `uv run vida-ingest todo` (typer en `adapters/inbound/cli/ingest.py` → caso de uso `IngerirDataset`).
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
  - { camp: any, etiqueta: Any, tipus: any }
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
| Atur per comarques 2023 vs 2024 | `v_atur_comarques` | `mapa` comparativa |
| Piràmide d'edats d'un municipi | `piramide_edats` | `piramide` |
| Renda per municipi | `renda_municipis` | `mapa` extrusió |
| Distribució de la renda | `renda_municipis` | `histograma` / `caixa` per comarca |

## Ficheros generados (gitignored)

`data/raw/`, `data/vida.duckdb`, `data/vida_converses.sqlite`, la carpeta temporal (`TMP_DIR`).
