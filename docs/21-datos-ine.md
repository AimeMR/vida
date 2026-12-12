# 21 · Datos de España (INE y SEPE) · investigación de A19

> **Estado (12 dic):** fase 1 hecha en `p03-datos/espanya` (contrato en `contract/geo-espanya`): `ine_padro` e `ine_renda` en `make ingest`, cuatro tablas nuevas con su catálogo y `geo.py` con `ambit`. El mapa ya pinta `provincia` y `ccaa` con `ambit: espanya` (Enric, E14, PR #64). Los niveles de D62 para España también están hechos (`docs/16` §5.5). Fases 2 y 3 sin empezar.

Primer paso de A19: qué datos sirven para el ámbito Espanya, cómo se descargan y cómo encajan con lo que ya tenemos. Todo lo de abajo está probado el 12 dic 2026 con descargas reales; las cifras son de esas descargas.

## 1. Resumen

| Fuente | Tabla | Nivel más fino | Años | Descarga | ¿Entra? |
| --- | --- | --- | --- | --- | --- |
| INE · Padrón (operación 22, DPOP) | **29005** «Cifras oficiales del padrón por municipio» (municipio × sexo) | Municipio (8.132 vivos, 8.138 con los desaparecidos) | 1996–2026 | Un CSV de 28 MB, ~30 s | **Sí, fase 1** |
| INE · Padrón | 2852 «Población por provincias y sexo» | Provincia | 1996–2026 | API JSON o CSV pequeño | No hace falta: sale de agregar 29005 |
| INE · ADRH (operación 353) | **53689** «Indicadores de renta media» (España, CCAA, provincia, isla) | Provincia | 2015–2024 | Un CSV de 0,4 MB, ~1 s | **Sí, fase 1** |
| INE · ADRH | «Indicadores de renta media y mediana», **una tabla por provincia** (54: 52 provincias, Ceuta y Melilla; ids 30656…31295) | Municipio, distrito y sección censal | 2015–2024 | 54 CSV de ~3 MB (~4 s cada uno) | Sí, fase 2 |
| SEPE · Paro registrado por municipio | `Paro_por_municipios_<año>_csv.csv` (datos.gob.es `ea0041513`) | Municipio × mes, con sexo, edad y sector | 2006–2026 (CSV anual y XLS por semestre) | Un CSV por año, ~10 MB, ~13 s | Sí, fase 3 |
| INE · Censo anual (operación 463) | 68065 (municipio × sexo) | Municipio | 2021–2026 | — | No: el padrón da lo mismo con serie más larga |
| INE · Padrón | 33781 / 33956 (municipio × edad) | Municipio | 2003–2022 | Una tabla por provincia; los metadatos de 33781 pesan 15 MB | No por ahora: solo haría falta para una pirámide o una tasa de paro de España |

**Recomendación:** fase 1 (padrón municipal y renta por provincia y CCAA). Con eso ya funcionan «Població per províncies d'Espanya» y «Renda mitjana per comunitats» con mapa. Las fases 2 y 3 solo si sobra tiempo.

## 2. Cómo se descarga

Sin clave, sin registro y sin límites publicados. Las dos rutas del INE:

```bash
# CSV completo de una tabla (separador ';', UTF-8 con BOM, miles con '.', decimales con ',')
curl -o 29005.csv https://www.ine.es/jaxiT3/files/t/es/csv_bdsc/29005.csv

# API JSON (Tempus): metadatos y series
curl https://servicios.ine.es/wstempus/js/ES/GRUPOS_TABLA/29005        # dimensiones: Municipios, Sexo
curl https://servicios.ine.es/wstempus/js/ES/TABLAS_OPERACION/353     # todas las tablas del ADRH
curl "https://servicios.ine.es/wstempus/js/ES/DATOS_SERIE/DPOP160?nult=5"
```

**Si `make ingest` no puede descargar** (por ejemplo, un error de certificado): abre `https://www.ine.es/jaxiT3/files/t/es/csv_bdsc/29005.csv` y `…/53689.csv` en el navegador, guárdalos como `data/raw/ine_padro.csv` y `data/raw/ine_renda.csv` y pasa `uv run vida-ingest carrega` (en `apps/api`). La lectura acepta la marca BOM y cualquier final de línea.

**Usar el CSV, no la API JSON**: la API devuelve una serie por combinación (24.399 series en 68065) y los metadatos de algunas tablas no caben en una respuesta (33781 corta el JSON a los 15 MB). El CSV llega entero de una vez.

SEPE: `https://sede.sepe.gob.es/es/portaltrabaja/resources/sede/datos_abiertos/datos/Paro_por_municipios_<año>_csv.csv`. La lista de ficheros sale de `https://datos.gob.es/apidata/catalog/dataset/ea0041513-paro-registrado-por-municipio.json`.

**Licencia:** INE, reutilización libre citando la fuente («Fuente: INE»). SEPE en datos.gob.es, reutilización libre con atribución (Ley 37/2007 y RD 1495/2011). Las dos son compatibles con la demo; la fuente va en el catálogo (`font`).

## 3. Forma de cada fichero

**Padrón 29005**: `Municipios;Sexo;Periodo;Total`
```
08019 Barcelona;Total;2025;1.731.649
```
- `Municipios` = código INE de 5 dígitos + espacio + nombre. Sexo: `Total`, `Hombres`, `Mujeres`.
- 756.834 filas; 26.310 vacías (municipios que aún no existían o ya no existen ese año): se descartan.
- No trae fila de total nacional ni de provincia: se agrega.
- **Comprobado:** Catalunya 2024 en el INE = **8.034.743**, igual que nuestra `poblacio_municipis` (947 municipios). Son la misma cifra oficial.

**Renta 53689**: `Total Nacional;Comunidades y Ciudades Autónomas;Provincias;Islas;Indicadores de renta media;Periodo;Total`
- El nivel de cada fila se sabe por qué columna viene rellena (CCAA vacía = España; provincia vacía = CCAA; etc.). Viene con **nombres, no códigos**: hay que mapear nombre → código INE (52 provincias y 19 CCAA, tabla fija).
- Indicadores: renta neta media por persona y por hogar, media y mediana por unidad de consumo, renta bruta media por persona y por hogar. 4.920 filas.

**Renta municipal (54 tablas)**: `Municipios;Distritos;Secciones;<indicador>;Periodo;Total`. Las filas con `Distritos` y `Secciones` vacíos son el municipio; el resto se descarta. Incluye todos los municipios (también los de menos de 5.000 habitantes, a diferencia de Idescat) y también País Vasco y Navarra.

**Paro SEPE**: ISO-8859-1, CRLF, una línea de título antes de la cabecera. Columnas: mes (`202510`), CCAA, provincia, `Codigo Municipio` (5 dígitos), total y desgloses por sexo × edad y por sector. **Los valores menores de 5 vienen como `<5`, también en el total**: se guardan como nulo y el catálogo lo avisa. Es un número de parados, no una tasa: para la tasa haría falta la población de 16 a 64 años (tablas por edad de la fila 33781). Para un dato anual, media de los 12 meses o el mes de diciembre (a decidir en la fase 3).

## 4. Cómo encaja con lo que ya hay

**Códigos.** El INE usa el código de 5 dígitos (`PPMMM`, provincia + municipio). Idescat usa 6: los mismos 5 + un dígito de control (`08019` → `080193`). Provincia = 2 dígitos, CCAA = 2 dígitos (`01` Andalucía … `09` Cataluña … `19` Melilla).
- Las geometrías de España de `public/geo/` (PR #24) **ya usan estos códigos**: municipios `04001`, provincias `04`, CCAA `01`–`19`. No hace falta tocarlas.

**`dim_territori_espanya`** (nueva, sin dependencias nuevas): municipio (5 dígitos) y nombre salen del CSV del padrón; la provincia son los 2 primeros dígitos; la CCAA sale de una tabla fija provincia → CCAA (52 filas) en el código de ingesta. Columnas: `codi_municipi`, `municipi`, `codi_provincia`, `provincia`, `codi_ccaa`, `ccaa`. El diccionario oficial del INE (`diccionario26.xlsx`) no se usa porque leer xlsx necesitaría `fastexcel`, que no está en `docs/03`.

**Tablas nuevas** (nombres provisionales):

| Tabla | Columnas | Niveles (D62) | Medidas |
| --- | --- | --- | --- |
| `poblacio_municipis_espanya` | `periode`, `codi_municipi`, `municipi`, `codi_provincia`, `provincia`, `codi_ccaa`, `ccaa`, `poblacio`, `homes`, `dones` | `municipi` → `provincia` → `ccaa` → `espanya` (unio `dim_territori_espanya`) | `suma` |
| `renda_espanya` | `periode`, `nivell`, `codi`, `nom`, indicadores | Solo `provincia`, `ccaa`, `espanya` (los publica el INE; no se calculan) | `no_agregable` |
| `renda_municipis_espanya` (fase 2) | como `renda_municipis` | `municipi` (los niveles superiores, con `equivalents: [renda_espanya]`) | `no_agregable` |
| `atur_municipis_espanya` (fase 3) | `periode`, `mes`, códigos, `parats`, desgloses | `municipi` → … → `espanya` | `suma` (con el aviso de `<5`) |

Fuera de Catalunya no hay comarcas (las comarcas agrarias del MAPA son otra división): el nivel intermedio es la provincia.

**Catalunya sale dos veces** (en las tablas catalanas y en las de España). El catálogo tiene que dejarlo claro en las `pistes`: para Catalunya, municipios y comarcas, las tablas catalanas; para España, provincias o CCAA, las `_espanya`.

## 5. Qué hace falta fuera de la ingesta

La ingesta sola no pinta el mapa de España. También hace falta:

1. **Contrato** (Aimé, rama `contract/…`): `Geo.nivell` y `GeoNivell.nivell` solo admiten `comarca` y `municipi`. Hay que añadir `provincia` y `ccaa` (y decidir cómo se distingue un municipio de España de uno catalán: por la longitud del código o con un campo opcional `ambit`).
2. **`domain/geo.py`** (Aimé): hoy completa los códigos de municipio a 6 dígitos (Idescat), y un código INE de 5 se convertiría en otro distinto. Tiene que reconocer el ámbito y los niveles nuevos.
3. **Mapa** (`answer/map/`, ahora de Enric por D64): `geometries.ts` ya detecta códigos de España; hay que comprobar que pinta con `nivell: provincia | ccaa` cuando el contrato lo permita. Va como petición a Enric (§3 de `docs/12`).
4. **`domain/nivells.py` y el bloque `nivells`** (Aimé): los niveles `provincia`, `ccaa` y `espanya` con `unio: dim_territori_espanya`.

## 6. Plan de A19

| Fase | Qué | Ficheros | Cuánto | Preguntas que permite |
| --- | --- | --- | --- | --- |
| 1 | Padrón 29005 + `dim_territori_espanya` + renta 53689, catálogo y pistas; contrato y `geo.py` para `provincia`/`ccaa`; petición a Enric para el mapa | `cli/{fonts,transformacions,ingest}.py`, `data/catalog/`, `data/sql/vistes.sql`, `packages/contracts/`, `domain/{models,geo,nivells}.py` | ~3 h | «Població per províncies d'Espanya», «Quines són les comunitats amb més renda per persona?», «Evolució de la població de Madrid des del 2000» |
| 2 | Renta municipal (54 CSV) | `cli/`, `data/catalog/` | ~1 h | «Renda per persona als municipis de Sevilla» |
| 3 | Paro SEPE (un CSV por año, a elegir cuántos) | `cli/`, `data/catalog/` | ~1,5 h | «Atur registrat per províncies el 2025» (en número de parados, no en tasa) |

Antes de la fase 1 hay que decidir el punto 1 de la §5 (cómo se distingue el ámbito en `Geo`), porque es un cambio de contrato.
