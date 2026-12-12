# 07 · Dades i ingesta

## Origen

Dades obertes estàtiques, descarregades a l'inici del projecte i carregades a DuckDB amb `make ingest`. Durant la demo no es consulta cap API en directe.

| Font (`data/raw/<nom>.json`) | Dataset | Taula | Cobertura |
| --- | --- | --- | --- |
| `municipis` | Dades Obertes `9aju-tpwc` (Municipis de Catalunya) | `dim_territori` | 947 municipis, 43 comarques |
| `padro` | Dades Obertes `t8qj-f8j4` (Padró per municipi, any i sexe) | `poblacio_municipis` | 2009–2025, sense 2018 |
| `piramide` | Dades Obertes `7yq2-acdk` (Registre central de població del CatSalut) | `piramide_edats` | últim any, edat simple |
| `indicadors` | Dades Obertes `8aaj-ypcb` (Indicadors territorials, Observatori del Territori) | `atur_municipis` | 2023 i 2024 |
| `renda` | Idescat `taules/v2/rfdbc/21181/25017/mun` (RFDB municipal, JSON-stat) | `renda_municipis` | 2010–2023, municipis > 5.000 hab. (~470) |
| `ine_padro` (CSV) | INE taula 29005 (padró per municipi i sexe) | `dim_territori_espanya`, `poblacio_municipis_espanya` | Espanya, 8.132 municipis, 1996–2026 (sense 1997) |
| `ine_renda` (CSV) | INE taula 53689 (ADRH, renda mitjana per CCAA i província) | `renda_provincies_espanya`, `renda_ccaa_espanya` | 2015–2024 (País Basc i Navarra des del 2021) |

Les fonts de l'INE (A19) s'expliquen a [`21-dades-ine.md`](21-dades-ine.md): codis INE de 5 dígits, sense comarques, i Catalunya apareix també a les taules `_espanya` amb les mateixes xifres oficials. La descàrrega fa servir el magatzem de certificats del sistema, perquè el certificat de l'INE (FNMT) no és a `certifi`.

La font d'atur no és l'Idescat (no publica l'atur registrat per municipi a la seva API): és la taxa d'atur registral de l'Observatori del Territori. La piràmide surt del registre del CatSalut, no del padró, perquè és l'única font oberta per edat simple i municipi.

> **D19 continua pendent:** confirmar amb l'organització (events@eurecat.org) si donaran datasets. Si els donen, entren per la mateixa ingesta.

## Pipeline

```mermaid
flowchart LR
    DL["data/scripts/descarrega_*.py<br/>→ data/raw/ (gitignored)"] --> PL["Polars<br/>neteja: tipus, codis amb zeros, noms en snake_case,<br/>municipis amb l'article al davant"]
    PL --> DB[("data/vida.duckdb")]
    PL --> Y["data/catalog/*.yaml<br/>(es revisa a mà)"]
    DB --> V["vistes v_* semàntiques freqüents"]
```

- `make ingest` = `uv run vida-ingest todo`: descarrega el que falti a `data/raw/` (`--force` per repetir), carrega DuckDB i comprova el catàleg. També `vida-ingest descarrega [font]`, `carrega` (sense xarxa) i `comprova`.
- Codi: `adapters/inbound/cli/` (`fonts.py` descarrega amb httpx, `transformacions.py` neteja amb Polars, `ingest.py` carrega via Parquet, sense pyarrow). Les vistes són a `data/sql/vistes.sql`. `application/ingerir_dataset.py` comprova que el catàleg i la base quadrin: si una taula no és al catàleg, l'agent no la veu i la guarda la bloqueja.
- La base s'escriu a `vida.duckdb.tmp` i se substitueix al final: si l'API la té oberta, tanca-la abans.
- **L'any es diu `periode`, no `any`:** `any` és paraula reservada a DuckDB i obligaria l'LLM a escriure `"any"` entre cometes. Al catàleg el seu `tipus` continua sent `any`.
- Els anys que la font publica copiant l'anterior (2018 i 2026 del padró) es descarten a la neteja.
- Els codis territorials es guarden sempre com a `VARCHAR` amb zeros a l'esquerra (`'08019'` → es completa al de 6 dígits amb `dim_territori`).
- Tota taula de fets amb territori porta `codi_comarca` o `codi_municipi` que existeixi a `dim_territori`.
- La base s'obre en temps d'execució amb `duckdb.connect(path, read_only=True)`.

## Catàleg YAML (amb metadades de cobertura)

Un per taula o vista a `data/catalog/`. És la font única de veritat per al pipeline agèntic (`CatalegPort`): alimenta tant la **Barrera 1** (`catdecide-1` Fase 2A via `cataleg.cobertura()`) com el **context d'esquema i cobertura** de l'agent SQL (`cataleg.esquema_complet()`). Per això les descripcions, etiquetes i límits de cobertura van en català i han de ser exactes.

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

`tipus` fa servir els mateixos valors que `Camp.tipus` del contracte. El bloc `cobertura` és clau per a la doble barrera de BD acotada (D56): permet avisar sense inventar SQL quan l'usuari demana un any absent (p. ex. 2018 al padró, 2025 en renda), un municipi < 5.000 hab. a `renda_municipis` o un indicador inexistent a la BD.

### Blocs `nivells` i `mesures` (D62, `docs/16` §5.1)

Diuen a quins nivells es pot portar cada taula i com s'agrega cada mesura en pujar de nivell. Els llegeixen `CatalegPort.nivells(taula)` i `CatalegPort.mesures(taula)`; `esquema_complet()` no els inclou.

```yaml
nivells:
  territori:
    base: municipi                                   # el nivell més fi de la taula
    disponibles: [municipi, comarca, provincia, catalunya]
    unio: dim_territori                              # taula per pujar de nivell
    notes: { municipi: "Només municipis de més de 5.000 habitants" }   # opcional
  sexe: { base: per_sexe, disponibles: [per_sexe, total] }
  equivalents: [atur_municipis]                      # mateixa mesura en una altra taula, a un altre nivell
mesures:
  poblacio: { agregacio: suma }
  taxa_atur: { agregacio: ponderada, pes: poblacio }               # taula_pes: None = la mateixa taula
  rfdb_per_habitant: { agregacio: quocient, numerador: "rfdb_milers_eur * 1000", denominador: poblacio, taula_pes: poblacio_municipis }
  index_rfdb: { agregacio: no_agregable }                          # aquest nivell no s'ofereix
```

Dimensions possibles: `territori`, `sexe`, `edat`, `temps`. `dim_territori` no porta bloc. Valors d'avui: `poblacio_municipis`, `renda_municipis`, `atur_municipis`, `piramide_edats` i `v_piramide_edats` van de `municipi` a `catalunya`; `v_atur_comarques` només `comarca` (sense pes, amb `equivalents: [atur_municipis]`); `v_poblacio_any` només `catalunya`.

## Bateria de preguntes de referència (avaluació, no hardcodejades)

Aquestes consultes serveixen com a **bateria de prova i validació** per mesurar precisió, cobertura i selecció visual del pipeline; **no es hardcodegen ni es posen en memòria cau** (D56): el pipeline resol qualsevol pregunta lliure dins del catàleg i avisa de les que quedin fora. Les vistes `v_*` continuen sent útils com a capa semàntica neta a DuckDB per simplificar agregacions freqüents:

| Pregunta de referència | Vista / taula esperada | Gràfic coherent esperat |
| --- | --- | --- |
| Municipis més poblats d'una comarca | `poblacio_municipis` | `barres` horitzontal |
| Evolució de la població de Catalunya | `v_poblacio_any` | `linia` |
| Atur per comarques 2023 vs 2024 | `v_atur_comarques` (columnes `taxa_atur_2023`, `taxa_atur_2024`, `variacio_punts`; mitjana ponderada per població) | `mapa` comparativa |
| Piràmide d'edats d'un municipi | `v_piramide_edats` (grups de 5 anys; `piramide_edats` per edat simple) | `piramide` |
| Renda per municipi | `renda_municipis` | `mapa` extrusió |
| Distribució de la renda | `renda_municipis` | `histograma` / `caixa` per comarca |
| *(Control fora de BD)* Accidents de trànsit a Barcelona el 2024 | — (Barrera 1: `catdecide-1`) | `estat = fora_abast` |
| *(Control fora de cobertura)* Renda municipal de 2025 | — (Barrera 2: agent SQL) | `estat = sense_dades` |

## Fitxers generats (gitignored)

`data/raw/`, `data/vida.duckdb` (i `vida.duckdb.tmp` si una càrrega falla), `data/vida_converses.sqlite`, la carpeta temporal (`TMP_DIR`).
