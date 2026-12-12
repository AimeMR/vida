# 06 · Visualització: selecció per agent, validació i mapes

> **Actualitzat per D58 i D60:** el motor determinista de puntuació (`perfil.py`) se substitueix per **selecció dirigida per l'agent post-SQL (`alia-40b` ràpid)** + **validació i assemblatge determinista en Python** (`visualitzacio.py`, `estadistica.py`, `mostreig.py`, `geo.py`). El contracte `ChartSpec` enviat al frontend no canvia.

## Flux (D58)

```mermaid
flowchart LR
    R["Resultat\n(DuckDB)"] --> PREP["Python: esquema + fets\n+ mostra (<= 20 files)"]
    PREP --> LLM["alia-40b (nr) · JSON únic\nProposa principal + 0-3 alternatives\n(tipus, codificacio, opcions, motiu)"]
    LLM --> VAL["visualitzacio.py (Gerard)\nValida columnes i compatibilitat"]
    VAL --> CALC["estadistica.py · mostreig.py · geo.py\nbins · quartils · piràmide · LTTB · geo.capes"]
    CALC --> C["ChartSpec principal\n+ 0-3 alternatives vàlides\n(fallback segur: taula)"]
    C --> F["Frontend: chartFactory (ECharts)\no MapaCatalunya (MapLibre)"]
```

- **L'agent decideix quines visualitzacions són coherents (D58):** a partir de la pregunta de l'usuari, la SQL, l'esquema de columnes retornades, els `fets` i una mostra acotada (≤ 20 files), `alia-40b` ràpid (`enable_thinking=False`) tria el gràfic `principal` i de `0` a `3` `alternatives` coherents del catàleg de 16 tipus, amb la seva `codificacio`, `opcions`, `titol` i `motiu` (en català, mostrat al tooltip del `VizSwitcher`).
- **Python valida i calcula tots els números exactes (D26, D27, D58):** l'LLM **mai** calcula bins, quartils, mostreig LTTB ni valors de `geo.capes`, ni rep la taula completa. `visualitzacio.py` valida que cada columna proposada existeixi i sigui compatible amb el `tipus`, delega els càlculs numèrics/geo a `estadistica.py`, `mostreig.py` i `geo.py`, i construeix els `ChartSpec` finals.
- **`tipus_preferit`:** si l'usuari ha seleccionat un tipus a la UI (`NovaConsulta.tipus_preferit`), es passa al prompt a l'agent per prioritzar-lo com a `principal` sempre que sigui coherent amb les columnes retornades.
- **Cada spec porta les seves pròpies `dades` (màxim 2.000 files)** ja preparades per a aquell tipus, encara que això les faci diferents de `taula`.
- **Fallback determinista:** qualsevol proposta amb columnes inexistents o incompatibles es descarta a la validació; si cap proposta sobreviu (o el JSON de l'agent falla després d'1 reintent), `visualitzacio.py` retorna `taula` com a `principal` (garantint que el frontend no es trenqui mai).

## Esquema de proposta de l'agent (`PropostaVisualitzacio`)

La crida JSON de Fase 4 (`sintesi_visualitzacio.md`, detall a [08-ia-y-agente.md](08-ia-y-agente.md)) retorna `visualitzacions`: llista ordenada d'1 a 4 elements (el primer és `principal`, la resta `alternatives`), cadascun amb:

```jsonc
{
  "tipus": "barres",                         // un dels 16 tipus del catàleg
  "titol": "Municipis més poblats...",       // en català
  "subtitol": "Any 2025 · habitants",        // opcional
  "puntuacio": 0.92,                         // confiança/adequació [0, 1]
  "motiu": "Compara una mesura entre 10 municipis.",
  "codificacio": {
    "x": "municipi",                         // nom exacte de columna a Resultat (o null)
    "y": ["poblacio"],                       // noms exactes de columnes numèriques
    "serie": null,                           // opcional
    "mida": null,                            // només bombolla
    "jerarquia": []                          // només treemap / dendrograma
  },
  "opcions": {
    "orientacio": "horitzontal",             // vertical | horitzontal
    "apilat": false,
    "ordre": "desc",                         // asc | desc | null
    "mode_mapa": null                        // coropleta | extrusio | calor | comparativa (només mapa)
  }
}
```

### Regles de validació i assemblatge a `visualitzacio.py` (sense puntuació heurística)

Abans de construir cada `ChartSpec`, `visualitzacio.py` aplica únicament **comprovacions estructurals d'integritat**:

| Comprovació | Si falla |
| --- | --- |
| Tots els noms a `codificacio` (`x`, `y[]`, `serie`, `mida`, `jerarquia[]`) existeixen a `Resultat.columnes` | Es descarta la proposta |
| Columnes a `y[]` (i `mida`) són numèriques (`enter`, `decimal`, `percentatge`) | Es descarta la proposta |
| `mapa`: existeix columna `codi_comarca` o `codi_municipi` amb almenys 1 codi vàlid a `dim_territori` i 1–2 mesures a `y[]`; `comparativa` només si `len(y) == 2` | Es descarta la proposta (si `comparativa` amb 1 capa, baixa a `coropleta`) |
| `piramide`: existeixen columnes de sexe (2 valors), grup d'edat i mesura; `estadistica.py` calcula `homes` en negatiu | Es descarta la proposta |
| `histograma`: mesura contínua amb ≥ 30 valors; `estadistica.py` calcula bins (Freedman–Diaconis, 5–30 bins) | Es descarta la proposta |
| `caixa`: categòrica + mesura amb ≥ 5 valors per grup; `estadistica.py` calcula `min, q1, mediana, q3, max` | Es descarta la proposta |
| `kpi`: `len(Resultat.files) == 1` i 1–3 mesures | Es descarta la proposta |
| Files > 2.000 (sèries temporals o categories excessives) | `mostreig.py` aplica LTTB o `top_n` + «Altres» i omple `spec.mostreig` |
| Cap proposta supera la validació | Fallback determinista a `ChartSpec(tipus="taula")` |

## Catàleg de 16 tipus

Cada fila diu què espera el `ChartSpec` i quan puntua alt. «Columnes de `dades`» són les claus de cada fila.

| `tipus` | Quan (regla principal) | `codificacio` | Columnes de `dades` | `opcions` | ECharts |
| --- | --- | --- | --- | --- | --- |
| `barres` | 1 categòrica (≤ 30) + 1 mesura | `x`: cat, `y[0]`: mesura | cat, mesura | `orientacio` (horitzontal si > 8 categories o etiquetes llargues), `ordre` | `bar` |
| `barres_agrupades` | 1 categòrica + 2–4 mesures, o cat + sèrie (≤ 6) | `x`, `y[]` o `serie` | cat, (sèrie), mesures | `apilat`, `orientacio` | `bar` amb diverses sèries |
| `linia` | temporal + 1–4 mesures o sèrie (≤ 6) | `x`: temporal, `y[]`, `serie?` | t, mesures | — | `line` |
| `area` | com `linia` quan les sèries sumen un total | igual que `linia` | igual | `apilat: true` | `line` + `areaStyle` |
| `pastis` | 1 categòrica (2–6) + 1 mesura positiva que és part d'un total | `x`, `y[0]` | cat, mesura | `ordre: desc` | `pie` (donut, radi 40–70 %) |
| `dispersio` | 2 mesures (+ categòrica opcional per al color) | `x`: mesura, `y[0]`: mesura, `serie?` | m1, m2, (cat) | — | `scatter` |
| `bombolla` | 3 mesures (+ etiqueta) | `x`, `y[0]`, `mida` | m1, m2, m3, (etiqueta) | — | `scatter` amb `symbolSize` |
| `caixa` | 1 categòrica + distribució d'una mesura (≥ 5 valors per grup a l'original) | `x`: grup, `y[0]`: mesura | `grup, min, q1, mediana, q3, max` (bigotis a 1,5 × IQR; sense atípics a la v1) | — | `boxplot` |
| `histograma` | 1 mesura contínua amb ≥ 30 valors | `x`: interval, `y[0]`: freq | `interval_inici, interval_fi, freq` | — | `bar` amb `barGap: 0` |
| `piramide` | sexe + grup d'edat + mesura | `x`: grup_edat, `y[0]`: mesura, `serie`: sexe | `grup_edat, homes, dones` (homes en negatiu) | — | 2 `bar` horitzontals |
| `treemap` | jerarquia (1–3 nivells) + mesura positiva | `jerarquia[]` (o només `x` si hi ha 1 nivell), `y[0]` | nivells…, mesura | — | `treemap` |
| `dendrograma` | jerarquia de 2–3 nivells sense mesura rellevant, o amb mesura per a la mida del node | `jerarquia[]`, `y[0]?` | nivells…, (mesura) | `orientacio` | `tree` |
| `marimekko` | 2 categòriques (≤ 8 × ≤ 6) + mesura positiva | `x`: cat1, `serie`: cat2, `y[0]` | cat1, cat2, mesura | — | `custom` (amplada = total de cat1) |
| `kpi` | 1 fila amb 1–3 mesures | `y[]` | mesures (+ `variacio` opcional) | — | component propi (sense ECharts) |
| `mapa` | territorial + 1–2 mesures | `x`: nom, `y[]` | codi, nom, mesures | `mode_mapa` | MapLibre (vegeu més avall) |
| `taula` | res encaixa o > 6 mesures | — | igual que `taula` | — | TanStack Table |

**El que sí que fa el client** amb aquestes dades (presentació, no càlcul): construir l'arbre a partir de files planes (treemap, dendrograma), calcular amplades proporcionals a marimekko, percentatges d'etiqueta al `pastis`, capgirar el signe d'`homes` per a l'etiqueta de la piràmide.

### Reducció (`mostreig.py`)

| Cas | Mètode | `mostreig` |
| --- | --- | --- |
| Sèrie temporal > 2.000 punts | LTTB per sèrie | `{metode: "lttb", files_originals, files_enviades}` |
| Categòriques > límit del tipus | top N per mesura + «Altres» | `{metode: "top_n", …}` |

## Mapes

### Geometries

| Nivell | Fitxer | Propietat clau | Format del codi |
| --- | --- | --- | --- |
| Comarca (43, amb el Lluçanès) | `apps/web/public/geo/comarques.topo.json` | `codi` | Idescat, 2 dígits, com a text (`"13"`) |
| Municipi (947) | `apps/web/public/geo/municipis.topo.json` | `codi` | Idescat, 6 dígits amb dígit de control, com a text (`"080193"`) |
| Espanya · municipi (8.212) | `apps/web/public/geo/espanya-municipis.topo.json` | `codi` | INE, 5 dígits (`"08019"`) · `geo.ambit: espanya` |
| Espanya · província (52) | `apps/web/public/geo/espanya-provincies.topo.json` | `codi` | INE, 2 dígits (`"08"`) · `geo.ambit: espanya` |
| Espanya · CCAA (19) | `apps/web/public/geo/espanya-ccaa.topo.json` | `codi` | INE, 2 dígits (`"09"`) · `geo.ambit: espanya` |

Les geometries surten de la cartografia oficial de l'ICGC, simplificades (`mapshaper -simplify 10%`). El backend porta la mateixa taula de codis a DuckDB (`dim_territori`), així que tot codi que envia existeix al TopoJSON. Les comarques segueixen la divisió vigent que faci servir l'ICGC (verificar el nombre en descarregar).

### `geo` al `ChartSpec`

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

**Nivells segons les dades (A18).** `alternatiu` (opcional, `GeoNivell`) és el mateix indicador a l'altre nivell (comarca ↔ municipi), calculat pel backend (G11). El mapa ofereix el selector Comarques/Municipis només si arriba `alternatiu` amb algun valor; si no, mostra només `nivell`. L'àmbit (Catalunya o Espanya) el decideix `detectarTerritori()` a partir dels codis i no té selector: mentre les dades siguin només de Catalunya, no apareix Espanya (A19 portarà dades d'Espanya).

**Amb `visualitzacio.per_nivell` (D62, `docs/16`).** El nivell el trien les pestanyes de la card (`LevelTabs`, `artefactes[id].nivellActiu`) i cada pestanya porta el seu propi `ChartSpec`. El mapa pinta només el `geo.nivell` de la pestanya activa: no mostra el seu selector Comarques/Municipis ni fa servir `geo.alternatiu`, per no duplicar el control (A20 (4)).

### Modes (`opcions.mode_mapa`)

| Mode | Requereix | MapLibre | Quan ho suggereix el backend |
| --- | --- | --- | --- |
| `coropleta` | 1 capa | `fill` amb `fill-color` per quantils (5 classes) | per defecte |
| `extrusio` | 1 capa | `fill-extrusion` amb alçada proporcional; `pitch: 50` | mesura absoluta (població, nombre de…) |
| `calor` | 1 capa | `heatmap` sobre el centre del bbox de cada polígon (el calcula el client en carregar el TopoJSON) | nivell municipi amb molts valors |
| `comparativa` | 2 capes | dos mapes sincronitzats l'un al costat de l'altre, amb la mateixa escala de color | 2 períodes o 2 variables del mateix indicador |

L'usuari pot canviar de mode al client; `comparativa` només apareix si hi ha 2 capes.

## Exportació de la visualització

- PNG i SVG del gràfic: `chart.getDataURL({ type, pixelRatio: 2, backgroundColor: '#fff' })`.
- PNG del mapa: `map.getCanvas().toDataURL()` (requereix `preserveDrawingBuffer: true`).
- L'Excel del backend inclou un gràfic nadiu d'XlsxWriter equivalent a `principal` quan el tipus és `barres`, `barres_agrupades`, `linia`, `area`, `pastis` o `dispersio`; per a la resta, només la taula.
