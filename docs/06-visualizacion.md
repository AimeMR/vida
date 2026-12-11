# 06 · Visualización: motor, catálogo y mapas

## Flujo

```mermaid
flowchart LR
    R["Resultat<br/>(DuckDB)"] --> P["perfil.py<br/>tipos · cardinalidad · códigos geo · serie temporal"]
    P --> S["visualitzacio.py<br/>puntúa los 16 tipos"]
    S --> E["estadistica.py / mostreig.py<br/>bins · cuartiles · LTTB · top_n"]
    E --> C["ChartSpec principal<br/>+ top 3 alternativas"]
    C --> F["Frontend: chartFactory (ECharts)<br/>o MapaCatalunya (MapLibre)"]
```

- El LLM **no** elige el gráfico (D14). Las reglas son deterministas y están en `domain/visualitzacio.py`.
- `tipus_preferit` en la petición suma +0,3 al tipo pedido, si es compatible con el perfil.
- Cada spec trae sus propias `dades` (máximo 2.000 filas) ya preparadas para ese tipo, aunque eso las haga distintas de `taula`.
- `puntuacio` (0–1) y `motiu` (en catalán) explican la elección; el frontend enseña `motiu` en un tooltip del `VizSwitcher`.

## Perfil del resultado

| Rasgo | Cómo se detecta |
| --- | --- |
| Categórica | `text` con cardinalidad ≤ 50 |
| Medida | `enter`, `decimal`, `percentatge` |
| Temporal | `data`, `any`, o columna llamada `any`/`data`/`mes`/`periode` |
| Territorial | `codi_geo`, o columna `codi_comarca`/`codi_municipi` con valores que existen en la tabla de códigos Idescat |
| Jerárquica | 2–3 categóricas anidadas (cada valor hijo tiene un solo padre) |
| Sexo + edad | columnas `sexe` (2 valores) + `edat`/`grup_edat` |
| Una fila, una medida | KPI |

## Catálogo de 16 tipos

Cada fila dice qué espera el `ChartSpec` y cuándo puntúa alto. "Columnas de `dades`" son las claves de cada fila.

| `tipus` | Cuándo (regla principal) | `codificacio` | Columnas de `dades` | `opcions` | ECharts |
| --- | --- | --- | --- | --- | --- |
| `barres` | 1 categórica (≤ 30) + 1 medida | `x`: cat, `y[0]`: medida | cat, medida | `orientacio` (horizontal si > 8 categorías o etiquetas largas), `ordre` | `bar` |
| `barres_agrupades` | 1 categórica + 2–4 medidas, o cat + serie (≤ 6) | `x`, `y[]` o `serie` | cat, (serie), medidas | `apilat`, `orientacio` | `bar` con varias series |
| `linia` | temporal + 1–4 medidas o serie (≤ 6) | `x`: temporal, `y[]`, `serie?` | t, medidas | — | `line` |
| `area` | como `linia` cuando las series suman un total | igual que `linia` | igual | `apilat: true` | `line` + `areaStyle` |
| `pastis` | 1 categórica (2–6) + 1 medida positiva que es parte de un total | `x`, `y[0]` | cat, medida | `ordre: desc` | `pie` (donut, radio 40–70 %) |
| `dispersio` | 2 medidas (+ categórica opcional para color) | `x`: medida, `y[0]`: medida, `serie?` | m1, m2, (cat) | — | `scatter` |
| `bombolla` | 3 medidas (+ etiqueta) | `x`, `y[0]`, `mida` | m1, m2, m3, (etiqueta) | — | `scatter` con `symbolSize` |
| `caixa` | 1 categórica + distribución de una medida (≥ 5 valores por grupo en el original) | `x`: grupo, `y[0]`: medida | `grup, min, q1, mediana, q3, max` (bigotes a 1,5 × IQR; sin atípicos en la v1) | — | `boxplot` |
| `histograma` | 1 medida continua con ≥ 30 valores | `x`: interval, `y[0]`: freq | `interval_inici, interval_fi, freq` | — | `bar` con `barGap: 0` |
| `piramide` | sexe + grupo de edad + medida | `x`: grup_edat, `y[0]`: medida, `serie`: sexe | `grup_edat, homes, dones` (homes en negativo) | — | 2 `bar` horizontales |
| `treemap` | jerarquía (1–3 niveles) + medida positiva | `jerarquia[]` (o solo `x` si hay 1 nivel), `y[0]` | niveles…, medida | — | `treemap` |
| `dendrograma` | jerarquía de 2–3 niveles sin medida relevante, o con medida para el tamaño del nodo | `jerarquia[]`, `y[0]?` | niveles…, (medida) | `orientacio` | `tree` |
| `marimekko` | 2 categóricas (≤ 8 × ≤ 6) + medida positiva | `x`: cat1, `serie`: cat2, `y[0]` | cat1, cat2, medida | — | `custom` (anchura = total de cat1) |
| `kpi` | 1 fila con 1–3 medidas | `y[]` | medidas (+ `variacio` opcional) | — | componente propio (sin ECharts) |
| `mapa` | territorial + 1–2 medidas | `x`: nombre, `y[]` | codi, nombre, medidas | `mode_mapa` | MapLibre (ver abajo) |
| `taula` | nada encaja o > 6 medidas | — | igual que `taula` | — | TanStack Table |

**Lo que sí hace el cliente** con esos datos (presentación, no cálculo): construir el árbol a partir de filas planas (treemap, dendrograma), calcular anchuras proporcionales en marimekko, porcentajes de etiqueta en el `pastis`, voltear el signo de `homes` para la etiqueta de la pirámide.

### Puntuación (resumen de `visualitzacio.py`)

```
puntuacio = encaje_base(tipus, perfil)      # 0 si no es compatible; 0.5–0.9 según la regla
          + 0.1 si cardinalidad en el rango ideal del tipo
          + 0.3 si tipus == tipus_preferit
          - 0.2 si hay que reducir (mostreig) para este tipo
          → se recorta a [0, 1]; principal = máximo; alternatives = siguientes 3 con puntuacio ≥ 0.4
```

`taula` siempre es compatible, con 0,3. Nunca es la principal si hay otra ≥ 0,4.

### Reducción

| Caso | Método | `mostreig` |
| --- | --- | --- |
| Serie temporal > 2.000 puntos | LTTB por serie | `{metode: "lttb", files_originals, files_enviades}` |
| Categóricas > límite del tipo | top N por medida + "Altres" | `{metode: "top_n", …}` |

## Mapas

### Geometrías

| Nivel | Fichero | Propiedad clave | Formato del código |
| --- | --- | --- | --- |
| Comarca (42) | `apps/web/public/geo/comarques.topo.json` | `codi` | Idescat, 2 dígitos, como texto (`"13"`) |
| Municipio (947) | `apps/web/public/geo/municipis.topo.json` | `codi` | Idescat, 6 dígitos con dígito de control, como texto (`"080193"`) |

Las geometrías salen de la cartografía oficial del ICGC, simplificadas (`mapshaper -simplify 10%`). El backend lleva la misma tabla de códigos en DuckDB (`dim_territori`), así que todo código que envía existe en el TopoJSON. Las comarcas siguen la división vigente que use el ICGC (verificar el número al descargar).

### `geo` en el `ChartSpec`

```json
{
  "nivell": "comarca",
  "camp_codi": "codi_comarca",
  "capes": [
    { "camp_valor": "atur_2023", "etiqueta": "Atur 2023", "unitat": "%", "valors": { "13": 9.1, "40": 8.7 } },
    { "camp_valor": "atur_2024", "etiqueta": "Atur 2024", "unitat": "%", "valors": { "13": 8.6, "40": 8.2 } }
  ],
  "etiquetes": { "13": "Barcelonès", "40": "Vallès Occidental" }
}
```

### Modos (`opcions.mode_mapa`)

| Modo | Requiere | MapLibre | Cuándo lo sugiere el backend |
| --- | --- | --- | --- |
| `coropleta` | 1 capa | `fill` con `fill-color` por cuantiles (5 clases) | por defecto |
| `extrusio` | 1 capa | `fill-extrusion` con altura proporcional; `pitch: 50` | medida absoluta (población, número de…) |
| `calor` | 1 capa | `heatmap` sobre el centro del bbox de cada polígono (lo calcula el cliente al cargar el TopoJSON) | nivel municipio con muchos valores |
| `comparativa` | 2 capas | dos mapas sincronizados uno al lado del otro, con la misma escala de color | 2 periodos o 2 variables del mismo indicador |

El usuario puede cambiar de modo en el cliente; `comparativa` solo aparece si hay 2 capas.

## Exportación de la visualización

- PNG y SVG del gráfico: `chart.getDataURL({ type, pixelRatio: 2, backgroundColor: '#fff' })`.
- PNG del mapa: `map.getCanvas().toDataURL()` (requiere `preserveDrawingBuffer: true`).
- El Excel del backend incluye un gráfico nativo de XlsxWriter equivalente a `principal` cuando el tipo es `barres`, `barres_agrupades`, `linia`, `area`, `pastis` o `dispersio`; para el resto, solo la tabla.
