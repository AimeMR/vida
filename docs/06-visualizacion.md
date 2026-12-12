# 06 · Visualización: selección por agente, validación y mapas

> **Actualizado por D58 y D60:** el motor determinista de puntuación (`perfil.py`) se sustituye por **selección dirigida por el agente post-SQL (`alia-40b` rápido)** + **validación y ensamblado determinista en Python** (`visualitzacio.py`, `estadistica.py`, `mostreig.py`, `geo.py`). El contrato `ChartSpec` enviado al frontend no cambia.

## Flujo (D58)

```mermaid
flowchart LR
    R["Resultat\n(DuckDB)"] --> PREP["Python: esquema + fets\n+ mostra (<= 20 files)"]
    PREP --> LLM["alia-40b (nr) · JSON únic\nProposa principal + 0-3 alternatives\n(tipus, codificacio, opcions, motiu)"]
    LLM --> VAL["visualitzacio.py (Gerard)\nValida columnes i compatibilitat"]
    VAL --> CALC["estadistica.py · mostreig.py · geo.py\nbins · quartils · piràmide · LTTB · geo.capes"]
    CALC --> C["ChartSpec principal\n+ 0-3 alternatives vàlides\n(fallback segur: taula)"]
    C --> F["Frontend: chartFactory (ECharts)\no MapaCatalunya (MapLibre)"]
```

- **El agente decide qué visualizaciones son coherentes (D58):** a partir de la pregunta del usuario, la SQL, el esquema de columnas devueltas, los `fets` y una muestra acotada (≤ 20 filas), `alia-40b` rápido (`enable_thinking=False`) elige el gráfico `principal` y de `0` a `3` `alternatives` coherentes del catálogo de 16 tipos, con su `codificacio`, `opcions`, `titol` y `motiu` (en catalán, mostrado en el tooltip del `VizSwitcher`).
- **Python valida y calcula todos los números exactos (D26, D27, D58):** el LLM **nunca** calcula bins, cuartiles, muestreo LTTB ni valores de `geo.capes`, ni recibe la tabla completa. `visualitzacio.py` valida que cada columna propuesta exista y sea compatible con el `tipus`, delega los cálculos numéricos/geo a `estadistica.py`, `mostreig.py` y `geo.py`, y construye los `ChartSpec` finales.
- **`tipus_preferit`:** si el usuario seleccionó un tipo en la UI (`NovaConsulta.tipus_preferit`), se pasa en el prompt al agente para priorizarlo como `principal` siempre que sea coherente con las columnas devueltas.
- **Cada spec trae sus propias `dades` (máximo 2.000 filas)** ya preparadas para ese tipo, aunque eso las haga distintas de `taula`.
- **Fallback determinista:** cualquier propuesta con columnas inexistentes o incompatibles se descarta en la validación; si ninguna propuesta sobrevive (o el JSON del agente falla tras 1 reintento), `visualitzacio.py` devuelve `taula` como `principal` (garantizando que el frontend nunca se rompa).

## Esquema de propuesta del agente (`PropostaVisualitzacio`)

La llamada JSON de Fase 4 (`sintesi_visualitzacio.md`, detalle en [08-ia-y-agente.md](08-ia-y-agente.md)) devuelve `visualitzacions`: lista ordenada de 1 a 4 elementos (el primero es `principal`, el resto `alternatives`), cada uno con:

```jsonc
{
  "tipus": "barres",                         // uno de los 16 tipos del catálogo
  "titol": "Municipis més poblats...",       // en catalán
  "subtitol": "Any 2025 · habitants",        // opcional
  "puntuacio": 0.92,                         // confianza/adecuación [0, 1]
  "motiu": "Compara una mesura entre 10 municipis.",
  "codificacio": {
    "x": "municipi",                         // nombre exacto de columna en Resultat (o null)
    "y": ["poblacio"],                       // nombres exactos de columnas numéricas
    "serie": null,                           // opcional
    "mida": null,                            // solo bombolla
    "jerarquia": []                          // solo treemap / dendrograma
  },
  "opcions": {
    "orientacio": "horitzontal",             // vertical | horitzontal
    "apilat": false,
    "ordre": "desc",                         // asc | desc | null
    "mode_mapa": null                        // coropleta | extrusio | calor | comparativa (solo mapa)
  }
}
```

### Reglas de validación y ensamblado en `visualitzacio.py` (sin puntuación heurística)

Antes de construir cada `ChartSpec`, `visualitzacio.py` aplica únicamente **comprobaciones estructurales de integridad**:

| Comprobación | Si falla |
| --- | --- |
| Todos los nombres en `codificacio` (`x`, `y[]`, `serie`, `mida`, `jerarquia[]`) existen en `Resultat.columnes` | Se descarta la propuesta |
| Columnas en `y[]` (y `mida`) son numéricas (`enter`, `decimal`, `percentatge`) | Se descarta la propuesta |
| `mapa`: existe columna `codi_comarca` o `codi_municipi` con al menos 1 código válido en `dim_territori` y 1–2 medidas en `y[]`; `comparativa` solo si `len(y) == 2` | Se descarta la propuesta (si `comparativa` con 1 capa, baja a `coropleta`) |
| `piramide`: existen columnas de sexo (2 valores), grupo de edad y medida; `estadistica.py` calcula `homes` en negativo | Se descarta la propuesta |
| `histograma`: medida continua con ≥ 30 valores; `estadistica.py` calcula bins (Freedman–Diaconis, 5–30 bins) | Se descarta la propuesta |
| `caixa`: categórica + medida con ≥ 5 valores por grupo; `estadistica.py` calcula `min, q1, mediana, q3, max` | Se descarta la propuesta |
| `kpi`: `len(Resultat.files) == 1` y 1–3 medidas | Se descarta la propuesta |
| Filas > 2.000 (series temporales o categorías excesivas) | `mostreig.py` aplica LTTB o `top_n` + «Altres» y rellena `spec.mostreig` |
| Ninguna propuesta supera la validación | Fallback determinista a `ChartSpec(tipus="taula")` |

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

### Reducción (`mostreig.py`)

| Caso | Método | `mostreig` |
| --- | --- | --- |
| Serie temporal > 2.000 puntos | LTTB por serie | `{metode: "lttb", files_originals, files_enviades}` |
| Categóricas > límite del tipo | top N por medida + "Altres" | `{metode: "top_n", …}` |

## Mapas

### Geometrías

| Nivel | Fichero | Propiedad clave | Formato del código |
| --- | --- | --- | --- |
| Comarca (43, con el Lluçanès) | `apps/web/public/geo/comarques.topo.json` | `codi` | Idescat, 2 dígitos, como texto (`"13"`) |
| Municipio (947) | `apps/web/public/geo/municipis.topo.json` | `codi` | Idescat, 6 dígitos con dígito de control, como texto (`"080193"`) |
| España · municipio (8.212) | `apps/web/public/geo/espanya-municipis.topo.json` | `codi` | INE, 5 dígitos (`"08019"`) · `geo.ambit: espanya` |
| España · provincia (52) | `apps/web/public/geo/espanya-provincies.topo.json` | `codi` | INE, 2 dígitos (`"08"`) · `geo.ambit: espanya` |
| España · CCAA (19) | `apps/web/public/geo/espanya-ccaa.topo.json` | `codi` | INE, 2 dígitos (`"09"`) · `geo.ambit: espanya` |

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
  "etiquetes": { "13": "Barcelonès", "40": "Vallès Occidental" },
  "alternatiu": {
    "nivell": "municipi",
    "camp_codi": "codi_municipi",
    "capes": [{ "camp_valor": "atur_2023", "etiqueta": "Atur 2023", "unitat": "%", "valors": { "080193": 7.8 } }],
    "etiquetes": { "080193": "Barcelona" }
  }
}
```

**Niveles según los datos (A18).** `alternatiu` (opcional, `GeoNivell`) es el mismo indicador al otro nivel (comarca ↔ municipio), calculado por el backend (G11). El mapa ofrece el selector Comarques/Municipis solo si llega `alternatiu` con algún valor; si no, muestra solo `nivell`. El ámbito (Catalunya o Espanya) lo decide `detectarTerritori()` a partir de los códigos y no tiene selector: mientras los datos sean solo de Catalunya, no aparece Espanya (A19 traerá datos de España).

**Con `visualitzacio.per_nivell` (D62, `docs/16`).** El nivel lo eligen las pestañas de la card (`LevelTabs`, `artefactes[id].nivellActiu`) y cada pestaña trae su propio `ChartSpec`. El mapa pinta solo el `geo.nivell` de la pestaña activa: no muestra su selector Comarques/Municipis ni usa `geo.alternatiu`, para no duplicar el control (A20 (4)).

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
