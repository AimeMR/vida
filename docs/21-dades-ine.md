# 21 · Dades d'Espanya (INE i SEPE) · recerca d'A19

> **Estat (12 des):** fase 1 feta a `p03-datos/espanya` (contracte a `contract/geo-espanya`): `ine_padro` i `ine_renda` a `make ingest`, quatre taules noves amb el seu catàleg i `geo.py` amb `ambit`. El mapa ja pinta `provincia` i `ccaa` amb `ambit: espanya` (Enric, E14, PR #64). Els nivells de D62 per a Espanya també estan fets (`docs/16` §5.5). Fases 2 i 3 sense començar.

Primer pas d'A19: quines dades serveixen per a l'àmbit Espanya, com es descarreguen i com encaixen amb el que ja tenim. Tot el que segueix està provat el 12 des 2026 amb descàrregues reals; les xifres són d'aquestes descàrregues.

## 1. Resum

| Font | Taula | Nivell més fi | Anys | Descàrrega | Hi entra? |
| --- | --- | --- | --- | --- | --- |
| INE · Padró (operació 22, DPOP) | **29005** «Xifres oficials del padró per municipi» (municipi × sexe) | Municipi (8.132 vius, 8.138 amb els desapareguts) | 1996–2026 | Un CSV de 28 MB, ~30 s | **Sí, fase 1** |
| INE · Padró | 2852 «Població per províncies i sexe» | Província | 1996–2026 | API JSON o CSV petit | No cal: surt d'agregar 29005 |
| INE · ADRH (operació 353) | **53689** «Indicadors de renda mitjana» (Espanya, CCAA, província, illa) | Província | 2015–2024 | Un CSV de 0,4 MB, ~1 s | **Sí, fase 1** |
| INE · ADRH | «Indicadors de renda mitjana i mediana», **una taula per província** (54: 52 províncies, Ceuta i Melilla; ids 30656…31295) | Municipi, districte i secció censal | 2015–2024 | 54 CSV de ~3 MB (~4 s cadascun) | Sí, fase 2 |
| SEPE · Atur registrat per municipi | `Paro_por_municipios_<año>_csv.csv` (datos.gob.es `ea0041513`) | Municipi × mes, amb sexe, edat i sector | 2006–2026 (CSV anual i XLS per semestre) | Un CSV per any, ~10 MB, ~13 s | Sí, fase 3 |
| INE · Cens anual (operació 463) | 68065 (municipi × sexe) | Municipi | 2021–2026 | — | No: el padró dona el mateix amb sèrie més llarga |
| INE · Padró | 33781 / 33956 (municipi × edat) | Municipi | 2003–2022 | Una taula per província; les metadades de 33781 pesen 15 MB | No per ara: només caldria per a una piràmide o una taxa d'atur d'Espanya |

**Recomanació:** fase 1 (padró municipal i renda per província i CCAA). Amb això ja funcionen «Població per províncies d'Espanya» i «Renda mitjana per comunitats» amb mapa. Les fases 2 i 3 només si sobra temps.

## 2. Com es descarrega

Sense clau, sense registre i sense límits publicats. Les dues rutes de l'INE:

```bash
# CSV complet d'una taula (separador ';', UTF-8 amb BOM, milers amb '.', decimals amb ',')
curl -o 29005.csv https://www.ine.es/jaxiT3/files/t/es/csv_bdsc/29005.csv

# API JSON (Tempus): metadades i sèries
curl https://servicios.ine.es/wstempus/js/ES/GRUPOS_TABLA/29005        # dimensions: Municipios, Sexo
curl https://servicios.ine.es/wstempus/js/ES/TABLAS_OPERACION/353     # totes les taules de l'ADRH
curl "https://servicios.ine.es/wstempus/js/ES/DATOS_SERIE/DPOP160?nult=5"
```

**Si `make ingest` no pot descarregar** (per exemple, un error de certificat): obre `https://www.ine.es/jaxiT3/files/t/es/csv_bdsc/29005.csv` i `…/53689.csv` al navegador, desa'ls com a `data/raw/ine_padro.csv` i `data/raw/ine_renda.csv` i passa `uv run vida-ingest carrega` (a `apps/api`). La lectura accepta la marca BOM i qualsevol final de línia.

**Fer servir el CSV, no l'API JSON**: l'API retorna una sèrie per combinació (24.399 sèries a 68065) i les metadades d'algunes taules no caben en una resposta (33781 talla el JSON als 15 MB). El CSV arriba sencer d'una vegada.

SEPE: `https://sede.sepe.gob.es/es/portaltrabaja/resources/sede/datos_abiertos/datos/Paro_por_municipios_<año>_csv.csv`. La llista de fitxers surt de `https://datos.gob.es/apidata/catalog/dataset/ea0041513-paro-registrado-por-municipio.json`.

**Llicència:** INE, reutilització lliure citant la font («Font: INE»). SEPE a datos.gob.es, reutilització lliure amb atribució (Llei 37/2007 i RD 1495/2011). Totes dues són compatibles amb la demo; la font va al catàleg (`font`).

## 3. Forma de cada fitxer

**Padró 29005**: `Municipios;Sexo;Periodo;Total`
```
08019 Barcelona;Total;2025;1.731.649
```
- `Municipios` = codi INE de 5 dígits + espai + nom. Sexe: `Total`, `Hombres`, `Mujeres`.
- 756.834 files; 26.310 de buides (municipis que encara no existien o ja no existeixen aquell any): es descarten.
- No porta fila de total nacional ni de província: s'agrega.
- **Comprovat:** Catalunya 2024 a l'INE = **8.034.743**, igual que la nostra `poblacio_municipis` (947 municipis). Són la mateixa xifra oficial.

**Renda 53689**: `Total Nacional;Comunidades y Ciudades Autónomas;Provincias;Islas;Indicadores de renta media;Periodo;Total`
- El nivell de cada fila se sap per quina columna ve omplerta (CCAA buida = Espanya; província buida = CCAA; etc.). Ve amb **noms, no codis**: cal mapejar nom → codi INE (52 províncies i 19 CCAA, taula fixa).
- Indicadors: renda neta mitjana per persona i per llar, mitjana i mediana per unitat de consum, renda bruta mitjana per persona i per llar. 4.920 files.

**Renda municipal (54 taules)**: `Municipios;Distritos;Secciones;<indicador>;Periodo;Total`. Les files amb `Distritos` i `Secciones` buits són el municipi; la resta es descarta. Inclou tots els municipis (també els de menys de 5.000 habitants, a diferència de l'Idescat) i també el País Basc i Navarra.

**Atur SEPE**: ISO-8859-1, CRLF, una línia de títol abans de la capçalera. Columnes: mes (`202510`), CCAA, província, `Codigo Municipio` (5 dígits), total i desglossaments per sexe × edat i per sector. **Els valors menors de 5 venen com a `<5`, també al total**: es desen com a nul i el catàleg ho avisa. És un nombre d'aturats, no una taxa: per a la taxa caldria la població de 16 a 64 anys (taules per edat de la fila 33781). Per a una dada anual, mitjana dels 12 mesos o el mes de desembre (a decidir a la fase 3).

## 4. Com encaixa amb el que ja hi ha

**Codis.** L'INE fa servir el codi de 5 dígits (`PPMMM`, província + municipi). L'Idescat en fa servir 6: els mateixos 5 + un dígit de control (`08019` → `080193`). Província = 2 dígits, CCAA = 2 dígits (`01` Andalusia … `09` Catalunya … `19` Melilla).
- Les geometries d'Espanya de `public/geo/` (PR #24) **ja fan servir aquests codis**: municipis `04001`, províncies `04`, CCAA `01`–`19`. No cal tocar-les.

**`dim_territori_espanya`** (nova, sense dependències noves): municipi (5 dígits) i nom surten del CSV del padró; la província són els 2 primers dígits; la CCAA surt d'una taula fixa província → CCAA (52 files) al codi d'ingesta. Columnes: `codi_municipi`, `municipi`, `codi_provincia`, `provincia`, `codi_ccaa`, `ccaa`. El diccionari oficial de l'INE (`diccionario26.xlsx`) no es fa servir perquè llegir xlsx necessitaria `fastexcel`, que no és a `docs/03`.

**Taules noves** (noms provisionals):

| Taula | Columnes | Nivells (D62) | Mesures |
| --- | --- | --- | --- |
| `poblacio_municipis_espanya` | `periode`, `codi_municipi`, `municipi`, `codi_provincia`, `provincia`, `codi_ccaa`, `ccaa`, `poblacio`, `homes`, `dones` | `municipi` → `provincia` → `ccaa` → `espanya` (unio `dim_territori_espanya`) | `suma` |
| `renda_espanya` | `periode`, `nivell`, `codi`, `nom`, indicadors | Només `provincia`, `ccaa`, `espanya` (els publica l'INE; no es calculen) | `no_agregable` |
| `renda_municipis_espanya` (fase 2) | com `renda_municipis` | `municipi` (els nivells superiors, amb `equivalents: [renda_espanya]`) | `no_agregable` |
| `atur_municipis_espanya` (fase 3) | `periode`, `mes`, codis, `parats`, desglossaments | `municipi` → … → `espanya` | `suma` (amb l'avís de `<5`) |

Fora de Catalunya no hi ha comarques (les comarques agràries del MAPA són una altra divisió): el nivell intermedi és la província.

**Catalunya surt dues vegades** (a les taules catalanes i a les d'Espanya). El catàleg ho ha de deixar clar a les `pistes`: per a Catalunya, municipis i comarques, les taules catalanes; per a Espanya, províncies o CCAA, les `_espanya`.

## 5. Què cal fora de la ingesta

La ingesta sola no pinta el mapa d'Espanya. També cal:

1. **Contracte** (Aimé, branca `contract/…`): `Geo.nivell` i `GeoNivell.nivell` només admeten `comarca` i `municipi`. Cal afegir `provincia` i `ccaa` (i decidir com es distingeix un municipi d'Espanya d'un de català: per la longitud del codi o amb un camp opcional `ambit`).
2. **`domain/geo.py`** (Aimé): avui completa els codis de municipi a 6 dígits (Idescat), i un codi INE de 5 es convertiria en un altre de diferent. Ha de reconèixer l'àmbit i els nivells nous.
3. **Mapa** (`answer/map/`, ara de l'Enric per D64): `geometries.ts` ja detecta codis d'Espanya; cal comprovar que pinta amb `nivell: provincia | ccaa` quan el contracte ho permeti. Va com a petició a l'Enric (§3 de `docs/12`).
4. **`domain/nivells.py` i el bloc `nivells`** (Aimé): els nivells `provincia`, `ccaa` i `espanya` amb `unio: dim_territori_espanya`.

## 6. Pla d'A19

| Fase | Què | Fitxers | Quant | Preguntes que permet |
| --- | --- | --- | --- | --- |
| 1 | Padró 29005 + `dim_territori_espanya` + renda 53689, catàleg i pistes; contracte i `geo.py` per a `provincia`/`ccaa`; petició a l'Enric per al mapa | `cli/{fonts,transformacions,ingest}.py`, `data/catalog/`, `data/sql/vistes.sql`, `packages/contracts/`, `domain/{models,geo,nivells}.py` | ~3 h | «Població per províncies d'Espanya», «Quines són les comunitats amb més renda per persona?», «Evolució de la població de Madrid des del 2000» |
| 2 | Renda municipal (54 CSV) | `cli/`, `data/catalog/` | ~1 h | «Renda per persona als municipis de Sevilla» |
| 3 | Atur SEPE (un CSV per any, a triar quants) | `cli/`, `data/catalog/` | ~1,5 h | «Atur registrat per províncies el 2025» (en nombre d'aturats, no en taxa) |

Abans de la fase 1 cal decidir el punt 1 de la §5 (com es distingeix l'àmbit a `Geo`), perquè és un canvi de contracte.
