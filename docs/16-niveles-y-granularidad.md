# 16 · Niveles y granularidad: preguntar qué niveles quiere el usuario

> Diseño para frontend y backend (D62). Estado: **propuesta aprobada para implementar**. El contrato aún no está cambiado: lo cambia Aimé en `contract/nivells` (§4) antes de que nadie toque código.

## 1. Qué problema resuelve

Hoy la respuesta sale al nivel que el agente decide. Si el usuario pide «població per comarques», ve comarcas aunque haya datos por municipio, por provincia y el total de Catalunya. Si pide un mapa, el mapa solo enseña un nivel (A18 ya oculta los vacíos).

Queremos que, **cuando los datos de la pregunta existen a más de un nivel, el usuario elija cuáles quiere ver**: uno, varios o solo el que pidió. Y que valga para cualquier gráfico, no solo para el mapa: barras, líneas, tablas, pirámide.

Ejemplo:

```
Usuari:  Població per comarques el 2024
VIDA:    He trobat dades per comarques. També n'hi ha per municipis, per províncies i el total de Catalunya.
         Quins nivells vols veure?
         [✓ Comarques (demanat)]  [ Municipis ]  [ Províncies ]  [ Catalunya ]
         [Consultar]   [Només el que he demanat]
Usuari:  marca Comarques + Províncies → Consultar
VIDA:    una sola card con pestañas «Comarques · Províncies»; cada pestaña tiene su gráfico,
         su tabla y su selector de tipo de gráfico (mapa, barres…).
```

## 2. Conceptos

| Concepto | Qué es | Ejemplos |
| --- | --- | --- |
| **Dimensión** (`dimensio`) | Eje por el que se puede desglosar un dato | `territori`, `temps`, `sexe`, `edat` |
| **Nivel** (`nivell`) | Una granularidad de una dimensión | territori: `municipi` · `comarca` · `provincia` · `catalunya` (y con A19: `ccaa` · `espanya`) · sexe: `total` · `per_sexe` · edat: `edat` · `grup_quinquennal` · `grans_grups` |
| **Nivel base** | El nivel más fino que devuelve la SQL del agente | `municipi` para `poblacio_municipis` |
| **Nivel demanat** | El que nombra la pregunta («per comarques») | `comarca` |
| **Nivel disponible** | Uno al que se puede llegar con los datos: agregando desde el base o reescribiendo la SQL | `provincia`, `catalunya` |

Regla de A18, que se mantiene: **solo se ofrecen niveles que tienen datos**. Lo que no existe no aparece, ni como opción desactivada.

## 3. Flujo

```mermaid
sequenceDiagram
    participant U as Usuari (web)
    participant API as RespondrePregunta
    participant AG as Agent SQL
    participant N as Fase 3b · Nivells
    U->>API: NovaConsulta { pregunta }
    API->>AG: Fases 2A → 2B → 3 (igual que hoy)
    AG-->>API: SQL base + Resultat
    API->>N: nivell_demanat, nivell_base, taules de la SQL
    N-->>API: dimensions amb nivells disponibles
    alt hi ha més d'un nivell i cal preguntar
        API-->>U: estat aclariment, tipus nivells (sense síntesi: ràpid)
        U->>API: NovaConsulta { consulta_origen_id, nivells }
        API->>N: SQL per nivell (agregació determinista o 1 reescriptura)
        N-->>API: un Resultat per nivell
    end
    API-->>U: Resposta amb visualitzacio.per_nivell
```

### 3.1 Cuándo se pregunta

Se pregunta **solo si se cumplen todas**:

1. El resultado base es territorial y tiene ≥ 3 territorios (o la pregunta desglosa por sexo o edad).
2. Hay al menos un nivel disponible además de los demanats.
3. La petición no trae ya `nivells` (respuesta a una pregunta anterior o preferencia recordada) ni `preguntar_nivells: false`.
4. La pregunta no llegó por voz. Por voz no se bloquea (§6.4).
5. No es un follow-up que solo cambia un filtro («I a Lleida?»): se heredan los niveles del turno anterior.

Si no se pregunta, se responde al nivel demanat (o al base, si la pregunta no nombra ninguno) y la card ofrece los demás como chips «Afegeix nivells» (§6.3), sin bloquear.

### 3.2 Cómo se calcula cada nivel (sin inventar números)

- **Más grueso que el base** (municipi → comarca, provincia, catalunya; per_sexe → total): **agregación determinista en SQL**. Se envuelve la SQL base y se agrupa por el código del nivel destino, uniendo con `dim_territori`. La regla de agregación de cada medida sale del catálogo (§5.1). No hay llamada al LLM.

  ```sql
  WITH base AS (<SQL base sin LIMIT>)
  SELECT d.codi_comarca, d.comarca, b.periode, SUM(b.poblacio) AS poblacio
  FROM base b JOIN dim_territori d ON d.codi_municipi = b.codi_municipi
  GROUP BY ALL
  ORDER BY poblacio DESC
  ```

  **Excepción: de comarca a provincia no se agrega.** Cerdanya, Berguedà, Osona y Selva tienen municipios en dos provincias y se contarían dos veces. Ese salto se trata como «más fino»: se reescribe a municipio y se agrega desde ahí (`nivells.com_calcular()` devuelve `reescriptura`).

  Si una tasa necesita un peso (`taxa_atur` ponderada por `poblacio`), se une con la tabla del peso por `codi_municipi` y `periode`. Si la medida es `no_agregable` (un índice), ese nivel no se ofrece.
- **Más fino que el base** (la SQL salió por comarca y se pide municipi): **una sola reescritura** `A(nr)` («la mateixa consulta, per municipi», con la pista del catálogo y la tabla equivalente si hace falta, como `v_atur_comarques` → `atur_municipis`). Se reescribe al nivel más fino elegido y el resto se agrega desde ahí. Es el mismo mecanismo que G11 (4).
- Todas las SQL pasan por `GuardaSQLPort` y se ejecutan en paralelo (`asyncio.gather` + `to_thread`), con ≤ 10 s de presupuesto para la fase. Un nivel que falle o dé < 3 filas (salvo `catalunya`) se descarta sin romper la respuesta.

### 3.3 Qué se redacta

- `visualitzacio.ensamblar_visualitzacio()` se llama una vez por nivel y da un `principal` y sus `alternatives` para cada uno.
- `fets` se calcula por nivel. La síntesis (Fase 4) es **una sola llamada**: recibe los `fets` del nivel principal completos y, de los demás, solo máximo y mínimo. El texto describe el nivel principal y puede citar los otros con esas cifras. El LLM sigue sin ver tablas enteras.
- El **nivel principal** es el demanat; si se eligieron varios y ninguno era el demanat, el primero en orden de la lista.

## 4. Contrato (solo campos opcionales; lo cambia Aimé en `contract/nivells`)

```yaml
Aclariment:                      # existente
  properties:
    pregunta: …                  # existente
    opcions: …                   # existente (texto libre, D49)
    tipus:                       # NUEVO
      type: string
      enum: [text, nivells]
      default: text
    dimensions:                  # NUEVO · solo con tipus = nivells
      type: array
      items: { $ref: DimensioNivells }

DimensioNivells:                 # NUEVO
  required: [id, etiqueta, multiple, nivells]
  properties:
    id: { type: string, examples: [territori, sexe, edat, temps] }
    etiqueta: { type: string, examples: ["Nivell territorial"] }
    multiple: { type: boolean, description: "true = se pueden elegir varios" }
    nivells:
      type: array
      items: { $ref: OpcioNivell }

OpcioNivell:                     # NUEVO
  required: [id, etiqueta, demanat]
  properties:
    id: { type: string, examples: [municipi, comarca, provincia, catalunya, total, per_sexe] }
    etiqueta: { type: string, examples: ["Municipis"] }
    demanat: { type: boolean, description: "Lo nombra la pregunta: va preseleccionado" }
    nota: { type: [string, "null"], examples: ["947 municipis"] }

NovaConsulta:                    # existente
  properties:
    nivells:                     # NUEVO · selección del usuario
      type: [object, "null"]
      additionalProperties: { type: array, items: { type: string } }
      examples: [{ territori: [comarca, provincia] }]
    consulta_origen_id:          # NUEVO · responde a un aclariment de nivells
      type: [string, "null"]
      description: Reutiliza la SQL base de esa consulta; no repite 2A, 2B ni el agente
    preguntar_nivells:           # NUEVO
      type: boolean
      default: true
      description: false = no preguntar; responder al nivel demanat o a `nivells`

Visualitzacio:                   # existente
  properties:
    per_nivell:                  # NUEVO · solo si hay ≥ 2 niveles
      type: array
      items: { $ref: VistaNivell }

VistaNivell:                     # NUEVO
  required: [dimensio, nivell, etiqueta, principal, alternatives]
  properties:
    dimensio: { type: string }
    nivell: { type: string }
    etiqueta: { type: string, examples: ["Comarques"] }
    principal: { $ref: ChartSpec }
    alternatives: { type: array, maxItems: 3, items: { $ref: ChartSpec } }

Resposta:                        # existente
  properties:
    nivells_disponibles:         # NUEVO · para los chips «Afegeix nivells»
      type: array
      items: { $ref: DimensioNivells }
```

Compatibilidad:
- `visualitzacio.principal` y `alternatives` siguen siendo las del nivel principal, así que un cliente que no conozca `per_nivell` funciona igual.
- `Geo.alternatiu` (A18) se mantiene. Si llega `per_nivell`, el mapa toma los niveles de ahí y no de `alternatiu`. G11 (4) pasa a rellenar `per_nivell` con este mecanismo en lugar de `alternatiu`.
- `estat` no cambia: es `aclariment`, con `aclariment.tipus = nivells`.

Fixtures nuevos: `resposta_aclariment_nivells.json` (pregunta de niveles) y `resposta_per_nivell.json` (comarca + provincia, con mapa y barras), con códigos Idescat válidos.

## 5. Backend

### 5.1 Catálogo: bloque `nivells` (Aimé, `data/catalog/*.yaml`)

Es la fuente de verdad de qué niveles existen y cómo se agrega cada medida.

```yaml
nivells:
  territori:
    base: municipi
    disponibles: [municipi, comarca, provincia, catalunya]
    unio: dim_territori            # tabla para subir de nivel
  sexe:                            # solo en las tablas que lo tienen
    base: per_sexe
    disponibles: [per_sexe, total]
  equivalents: []                  # misma medida a otro nivel base, en otra tabla
mesures:
  poblacio: { agregacio: suma }
  taxa_atur: { agregacio: ponderada, pes: poblacio, taula_pes: poblacio_municipis }
  rfdb_per_habitant: { agregacio: quocient, numerador: "rfdb_milers_eur * 1000", denominador: poblacio, taula_pes: poblacio_municipis }
  index_rfdb: { agregacio: no_agregable }
```

Valores para las tablas de hoy:

| Tabla | territori | Otras dimensiones | Notas |
| --- | --- | --- | --- |
| `poblacio_municipis` | base `municipi` → `comarca`, `provincia`, `catalunya` | sexe (`homes`, `dones` → `total`) | todo `suma` |
| `renda_municipis` | base `municipi` → `comarca`, `provincia`, `catalunya` | — | solo municipios > 5.000 hab.: la nota del nivel lo dice; `rfdb_per_habitant` como `quocient` |
| `atur_municipis` | base `municipi` → `comarca`, `provincia`, `catalunya` | — | `taxa_atur` `ponderada` por `poblacio` |
| `v_atur_comarques` | solo `comarca` | — | la vista no lleva peso, así que no se agrega; `equivalents: [atur_municipis]` para ofrecer municipio, provincia y Catalunya (con reescritura) |
| `piramide_edats` | base `municipi` → `comarca`, `provincia`, `catalunya` | sexe, edat (`edat` → `grup_quinquennal`) | `suma` |
| `v_poblacio_any` | solo `catalunya` | sexe | no se pregunta nunca: un solo nivel |

Con A19 (España): las tablas INE llevan `territori.base: municipi_ine` y `disponibles: [municipi_ine, provincia_ine, ccaa, espanya]` con `unio: dim_territori_espanya`, y se enlazan con las catalanas por `equivalents`.

### 5.2 Piezas y dueños

| Pieza | Capa | Dueño | Qué hace |
| --- | --- | --- | --- |
| Bloque `nivells`/`mesures` en los YAML y `CatalegPort.nivells(taula) -> NivellsCataleg` | datos + adaptador | Aimé | Lee el bloque; `esquema_complet()` no cambia |
| `domain/nivells.py` | dominio (puro) | Aimé | `ORDRE_TERRITORI`, `nivell_columnes(columnes)`, `nivells_disponibles(taules, columnes, demanat, equivalents) -> list[DimensioNivells]`, `com_calcular(origen, desti)` (`mateix` · `agregacio` · `reescriptura`), `cal_preguntar(dimensions, files, …)`, `text_pregunta(dimensions)`, `sql_agregada(sql_base, origen, desti, columnes, mesures, taula) -> str` (genera el `WITH base AS …`; sin ejecutar nada; lanza `NoAgregable` de `domain/errors.py`). Solo `territori` (fase 1) |
| `domain/granularitat.py` | dominio (puro) | Gerard (G11) | `nivell_demanat(pregunta)` y `nivell_resultat(columnes)`: se reutilizan aquí |
| Fase 3b en `respondre_pregunta.py` + `passos/nivells.py` | aplicación | Aimé (G12, cedida por Gerard) | Decide preguntar o no; con `consulta_origen_id`, recupera SQL y `Resultat` con `converses`, genera y ejecuta las SQL por nivel, ensambla `per_nivell` |
| Reescritura a un nivel más fino | `passos/nivells.py` con `llm.generar_sql_directa()` | Aimé (G12) | Una llamada `A(nr)` con la SQL base y «la mateixa consulta, per municipis». Sin prompt nuevo: `reescriure_nivell.md` solo si el resultado no basta |
| `ensamblar_visualitzacio` por nivel | `domain/visualitzacio.py` | Gerard | Sin cambios de lógica: se llama N veces |
| `fets` por nivel | `domain/fets.py` | Aimé | `calcular_fets` ya sirve; añadir `fets_resum(fets)` (máximo y mínimo) para los niveles secundarios |
| Guarda | `outbound/sqlguard/` | Enric | Comprobar que `WITH base AS (…) … JOIN dim_territori` pasa (subconsulta + tabla de la lista blanca). Ajustar solo si no |
| Modelos del contrato | `domain/models.py` | Aimé | `DimensioNivells`, `OpcioNivell`, `VistaNivell` y los campos nuevos |
| Fakes | `fakes/` | dueño de cada puerto | El fake del LLM devuelve los dos fixtures nuevos según la petición |

### 5.3 Textos (catalán, en los prompts o en `domain/nivells.py`)

- Pregunta: «He trobat dades per {demanat}. També n'hi ha per {altres}. Quins nivells vols veure?»
- Etiquetas: `municipi` «Municipis», `comarca` «Comarques», `provincia` «Províncies», `catalunya` «Catalunya», `ccaa` «Comunitats autònomes», `espanya` «Espanya», `total` «Total», `per_sexe` «Per sexe», `grup_quinquennal` «Grups de 5 anys».
- Nota de cobertura: «Només municipis de més de 5.000 habitants» (renta).

### 5.4 Cómo quedó la Fase 3b (G12)

- **Qué se ofrece** (`passos/nivells.nivells_oferibles`): nada si el resultado tiene menos de 3 filas. Los niveles que se agregan se **ejecutan ya** (SQL de milisegundos, en paralelo) y solo se ofrecen si dan ≥ 3 filas, o 1 en `catalunya`. Así no se ofrece «Comarques» para los municipios de una sola comarca.
- **Filtro territorial:** si la SQL base filtra por territorio (`municipi = 'Lleida'`, `codi_comarca IN (…)`), `catalunya` no se agrega (daría solo la parte filtrada) y la nota de cada opción dice cuántas filas salen de verdad.
- **Cuándo no se pregunta**, además de §3.1: un follow-up en una conversación cuyo último turno ya traía `per_nivell` o `nivells_disponibles` («I a Lleida?»). En esta fase no se heredan los niveles: se responde al nivel normal con los chips.
- **Respuesta con `consulta_origen_id`:** se recuperan la `Resposta` y el `Resultat` guardados y se saltan 2A, 2B y el agente. Una sola reescritura al nivel más fino que haga falta (a municipio si se pide provincia desde comarca) y el resto se agrega desde el base o desde el reescrito.
- **Gráficos de los niveles secundarios:** las propuestas de la síntesis del principal con las columnas territoriales cambiadas (`codi_comarca` → `codi_provincia`…) y el título adaptado; `ensamblar_visualitzacio` repara o rescata. Ids con prefijo de nivel (`provincia_c2`) para que no se repitan entre pestañas.
- **`fets`:** los del principal completos y, de los demás, solo máximo, mínimo o valor, con la clave prefijada (`provincia:maxim:poblacio`).

### 5.5 España (A19, `docs/21`)

El ámbito sale del catálogo de las tablas de la SQL base (`nivells.ambit_taules`): si alguna va hasta `ccaa` o `espanya`, la consulta es de España.

| Ámbito | Niveles (de fino a grueso) | Tabla de unión | Total |
| --- | --- | --- | --- |
| `catalunya` | municipi → comarca → provincia → catalunya | `dim_territori` | «el total de Catalunya» |
| `espanya` | municipi → provincia → ccaa → espanya | `dim_territori_espanya` | «el total d'Espanya» |

- En España todo salto hacia arriba se agrega (cada provincia está en una sola CCAA). Desde un nivel que no es municipio, la unión se hace con los pares distintos (`SELECT DISTINCT codi_provincia, codi_ccaa, ccaa FROM dim_territori_espanya`) para no repetir filas.
- `passos/nivells.demanat()` reconoce «per comunitats autònomes» y «el total d'Espanya» antes de `granularitat.nivell_demanat`, que solo conoce los niveles de Catalunya.
- Hoy solo `poblacio_municipis_espanya` tiene bloque `nivells`. La renta del INE (`renda_*_espanya`) son medias publicadas, que no se agregan, y no ofrece niveles.
- Verificado con DuckDB real y la guarda: «Població per províncies d'Espanya el 2025» ofrece municipis, comunitats autònomes y el total d'Espanya, y los cuatro niveles suman 49.114.494.

## 6. Frontend

### 6.1 Card de pregunta de niveles (Jose, `chat/Aclariment.tsx`)

- Si `aclariment.tipus === 'nivells'`, en vez de las 4 sugerencias (D49) pinta un grupo de chips con casilla por cada `dimensio`, en una sola fila si cabe.
- El `demanat` sale marcado y con la marca «demanat». Si `multiple` es `false`, se comporta como radio.
- Botones: **Consultar** (desactivado sin ningún nivel marcado) y **Només el que he demanat**.
- Casilla **«Recorda-ho en aquesta conversa»**: guarda la selección en `preferencies` y las siguientes preguntas de la conversación se envían con `nivells` y `preguntar_nivells: false`.
- Envía con una acción nueva del slice de conversa: `respondreNivells(consultaId, seleccio, recordar)` → `enviarPregunta(pregunta original, { consultaOrigenId, nivells })`. Ningún componente llama a la API.

### 6.2 Pestañas de nivel en la respuesta (Jose, `answer/VizSwitcher.tsx` y `answer/` + Aimé en `answer/map/`)

- Con `visualitzacio.per_nivell` (≥ 2), encima del gráfico aparece un control segmentado con las `etiqueta` («Comarques · Províncies»).
- Cada pestaña pinta su `principal` y su selector de tipo de gráfico (`alternatives`). `DataTable` enseña los `dades` del gráfico activo.
- El nivel activo vive en `artefactes[consultaId].nivellActiu` (slice de Jose), para que el informe PDF y las comandas de voz sepan qué se está viendo.
- `MapaCatalunya` (Aimé): con `per_nivell`, el selector de nivel del mapa es el mismo que el de las pestañas y no se duplica; sin `per_nivell`, sigue con `geo.alternatiu` (A18).

### 6.3 Chips «Afegeix nivells» (Jose)

Si la respuesta trae `nivells_disponibles` con niveles no elegidos, debajo del gráfico: «També disponible: [+ Municipis] [+ Catalunya]». Un clic envía `NovaConsulta { pregunta, consulta_origen_id, nivells: actuales + nuevo, preguntar_nivells: false }`, que reutiliza la SQL base y responde rápido.

### 6.4 Voz (Enric)

- Por voz no se bloquea. Se responde al nivel demanat y la última frase de `frases_veu` dice: «També tinc dades per municipis i per províncies.»
- Si el usuario contesta «i per províncies?», 2A lo trata como follow-up: se envía con `consulta_origen_id` y el nivel añadido.
- Si la card de pregunta de niveles está en pantalla (llegó por texto), una respuesta por voz con nombres de niveles («comarques i províncies») se resuelve en el backend con `nivell_demanat()` sobre la transcripción.

### 6.5 Composer (Jose, extra)

Junto a «Gràfic automàtic», un selector «Nivells»: **Pregunta'm** (por defecto, `preguntar_nivells: true`) o **Només el que demano** (`false`). Se guarda en `preferencies`.

### 6.6 Mocks

`api/mocks/` sirve `resposta_aclariment_nivells.json` cuando la pregunta contiene «per comarques» y, tras Consultar, `resposta_per_nivell.json`. Así se prueba todo sin backend.

## 7. Fuera de alcance (por ahora)

- Niveles de España (`ccaa`, `espanya`, municipios INE): dependen de A19. El diseño ya los admite.
- `temps` (mes, trimestre): los datos de hoy son anuales; la dimensión existe en el contrato para cuando haya datos.
- Mezclar fuentes distintas en un mismo nivel (Idescat + INE): solo vía `equivalents`, y cada nivel cita su fuente.

## 8. Plan por fases

| Fase | Qué | Quién | Cuándo |
| --- | --- | --- | --- |
| **1 · Territorio** | Contrato + fixtures; catálogo `nivells` en las 6 tablas; `domain/nivells.py` con `sql_agregada`; Fase 3b con pregunta y `per_nivell`; card de niveles; pestañas; mapa desde `per_nivell`; mocks | Aimé (contrato, catálogo, `nivells.py`, mapa) · Gerard (Fase 3b, reescritura) · Jose (card, pestañas, mocks) · Enric (comprobar la guarda) | Tras G11 (1)–(3); objetivo antes de `i4` (h 18). Si no llega, queda para `i6-extres` sin tocar el MVP |
| 2 · Otras dimensiones y comodidad | `sexe` y `edat`; chips «Afegeix nivells»; «Recorda-ho»; selector del composer; voz | Jose, Enric, Gerard | Extra |
| 3 · España | Niveles INE con A19 y `equivalents` | Aimé, Gerard | Extra, tras A19 |

## 9. Cómo se verifica

- **Mocks** (`VITE_USE_MOCKS=true`): «població per comarques» → card de niveles → marcar Comarques y Províncies → card con dos pestañas, cada una con mapa y barras.
- **API real**:
  - «Població per comarques el 2024» → `aclariment` con `tipus: nivells`, en < 15 s y sin síntesis.
  - Con `{ territori: [comarca, provincia, catalunya] }` → `per_nivell` con 3 vistas. Las 4 provincias y las 43 comarcas suman lo mismo que Catalunya: 8.034.743 en 2024, igual que `v_poblacio_any`.
  - «Atur per comarques» + Municipis → una sola reescritura a `atur_municipis` (en el log), comarcas ponderadas por población.
  - «Població de Lleida» → no pregunta (1 territorio).
  - «Renda per municipis» → no ofrece un nivel con `index_rfdb` agregado (`no_agregable`).
  - Por voz, «població per comarques» → responde sin preguntar y la última frase menciona los otros niveles.
- La guarda sigue bloqueando las 10 SQL de `docs/09`, y `/seguretat/bloquejades` no recibe las SQL de agregación.
