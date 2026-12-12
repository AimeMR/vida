# 16 · Nivells i granularitat: preguntar quins nivells vol l'usuari

> Disseny per a frontend i backend (D62). Estat: **proposta aprovada per implementar**. El contracte encara no està canviat: el canvia l'Aimé a `contract/nivells` (§4) abans que ningú toqui codi.

## 1. Quin problema resol

Avui la resposta surt al nivell que l'agent decideix. Si l'usuari demana «població per comarques», veu comarques encara que hi hagi dades per municipi, per província i el total de Catalunya. Si demana un mapa, el mapa només ensenya un nivell (A18 ja oculta els buits).

Volem que, **quan les dades de la pregunta existeixen a més d'un nivell, l'usuari triï quins vol veure**: un, diversos o només el que ha demanat. I que valgui per a qualsevol gràfic, no només per al mapa: barres, línies, taules, piràmide.

Exemple:

```
Usuari:  Població per comarques el 2024
VIDA:    He trobat dades per comarques. També n'hi ha per municipis, per províncies i el total de Catalunya.
         Quins nivells vols veure?
         [✓ Comarques (demanat)]  [ Municipis ]  [ Províncies ]  [ Catalunya ]
         [Consultar]   [Només el que he demanat]
Usuari:  marca Comarques + Províncies → Consultar
VIDA:    una sola targeta amb pestanyes «Comarques · Províncies»; cada pestanya té el seu gràfic,
         la seva taula i el seu selector de tipus de gràfic (mapa, barres…).
```

## 2. Conceptes

| Concepte | Què és | Exemples |
| --- | --- | --- |
| **Dimensió** (`dimensio`) | Eix pel qual es pot desglossar una dada | `territori`, `temps`, `sexe`, `edat` |
| **Nivell** (`nivell`) | Una granularitat d'una dimensió | territori: `municipi` · `comarca` · `provincia` · `catalunya` (i amb A19: `ccaa` · `espanya`) · sexe: `total` · `per_sexe` · edat: `edat` · `grup_quinquennal` · `grans_grups` |
| **Nivell base** | El nivell més fi que retorna la SQL de l'agent | `municipi` per a `poblacio_municipis` |
| **Nivell demanat** | El que anomena la pregunta («per comarques») | `comarca` |
| **Nivell disponible** | Un al qual es pot arribar amb les dades: agregant des del base o reescrivint la SQL | `provincia`, `catalunya` |

Regla d'A18, que es manté: **només s'ofereixen nivells que tenen dades**. El que no existeix no apareix, ni com a opció desactivada.

## 3. Flux

```mermaid
sequenceDiagram
    participant U as Usuari (web)
    participant API as RespondrePregunta
    participant AG as Agent SQL
    participant N as Fase 3b · Nivells
    U->>API: NovaConsulta { pregunta }
    API->>AG: Fases 2A → 2B → 3 (igual que avui)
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

### 3.1 Quan es pregunta

Es pregunta **només si es compleixen totes les condicions següents**:

1. El resultat base és territorial i té ≥ 3 territoris (o la pregunta desglossa per sexe o edat).
2. Hi ha almenys un nivell disponible a més dels demanats.
3. La petició no porta ja `nivells` (resposta a una pregunta anterior o preferència recordada) ni `preguntar_nivells: false`.
4. La pregunta no ha arribat per veu. Per veu no es bloqueja (§6.4).
5. No és un seguiment (*follow-up*) que només canvia un filtre («I a Lleida?»): s'hereten els nivells del torn anterior.

Si no es pregunta, es respon al nivell demanat (o al base, si la pregunta no n'anomena cap) i la targeta ofereix els altres com a xips «Afegeix nivells» (§6.3), sense bloquejar.

### 3.2 Com es calcula cada nivell (sense inventar números)

- **Més gruixut que el base** (municipi → comarca, província, catalunya; per_sexe → total): **agregació determinista en SQL**. S'envolta la SQL base i s'agrupa pel codi del nivell destí, unint amb `dim_territori`. La regla d'agregació de cada mesura surt del catàleg (§5.1). No hi ha crida a l'LLM.

  ```sql
  WITH base AS (<SQL base sense LIMIT>)
  SELECT d.codi_comarca, d.comarca, b.periode, SUM(b.poblacio) AS poblacio
  FROM base b JOIN dim_territori d ON d.codi_municipi = b.codi_municipi
  GROUP BY ALL
  ORDER BY poblacio DESC
  ```

  **Excepció: de comarca a província no s'agrega.** La Cerdanya, el Berguedà, Osona i la Selva tenen municipis en dues províncies i es comptarien dues vegades. Aquest salt es tracta com a «més fi»: es reescriu a municipi i s'agrega des d'allà (`nivells.com_calcular()` retorna `reescriptura`).

  Si una taxa necessita un pes (`taxa_atur` ponderada per `poblacio`), s'uneix amb la taula del pes per `codi_municipi` i `periode`. Si la mesura és `no_agregable` (un índex), aquest nivell no s'ofereix.
- **Més fi que el base** (la SQL ha sortit per comarca i es demana municipi): **una sola reescriptura** `A(nr)` («la mateixa consulta, per municipi», amb la pista del catàleg i la taula equivalent si cal, com `v_atur_comarques` → `atur_municipis`). Es reescriu al nivell més fi triat i la resta s'agrega des d'allà. És el mateix mecanisme que G11 (4).
- Totes les SQL passen per `GuardaSQLPort` i s'executen en paral·lel (`asyncio.gather` + `to_thread`), amb ≤ 10 s de pressupost per a la fase. Un nivell que falli o doni < 3 files (tret de `catalunya`) es descarta sense trencar la resposta.

### 3.3 Què es redacta

- `visualitzacio.ensamblar_visualitzacio()` es crida una vegada per nivell i dona un `principal` i les seves `alternatives` per a cadascun.
- `fets` es calcula per nivell. La síntesi (Fase 4) és **una sola crida**: rep els `fets` del nivell principal complets i, dels altres, només màxim i mínim. El text descriu el nivell principal i pot citar els altres amb aquestes xifres. L'LLM continua sense veure taules senceres.
- El **nivell principal** és el demanat; si se n'han triat diversos i cap era el demanat, el primer en ordre de la llista.

## 4. Contracte (només camps opcionals; el canvia l'Aimé a `contract/nivells`)

```yaml
Aclariment:                      # existent
  properties:
    pregunta: …                  # existent
    opcions: …                   # existent (text lliure, D49)
    tipus:                       # NOU
      type: string
      enum: [text, nivells]
      default: text
    dimensions:                  # NOU · només amb tipus = nivells
      type: array
      items: { $ref: DimensioNivells }

DimensioNivells:                 # NOU
  required: [id, etiqueta, multiple, nivells]
  properties:
    id: { type: string, examples: [territori, sexe, edat, temps] }
    etiqueta: { type: string, examples: ["Nivell territorial"] }
    multiple: { type: boolean, description: "true = se'n poden triar diversos" }
    nivells:
      type: array
      items: { $ref: OpcioNivell }

OpcioNivell:                     # NOU
  required: [id, etiqueta, demanat]
  properties:
    id: { type: string, examples: [municipi, comarca, provincia, catalunya, total, per_sexe] }
    etiqueta: { type: string, examples: ["Municipis"] }
    demanat: { type: boolean, description: "L'anomena la pregunta: va preseleccionat" }
    nota: { type: [string, "null"], examples: ["947 municipis"] }

NovaConsulta:                    # existent
  properties:
    nivells:                     # NOU · selecció de l'usuari
      type: [object, "null"]
      additionalProperties: { type: array, items: { type: string } }
      examples: [{ territori: [comarca, provincia] }]
    consulta_origen_id:          # NOU · respon a un aclariment de nivells
      type: [string, "null"]
      description: Reutilitza la SQL base d'aquesta consulta; no repeteix 2A, 2B ni l'agent
    preguntar_nivells:           # NOU
      type: boolean
      default: true
      description: false = no preguntar; respondre al nivell demanat o a `nivells`

Visualitzacio:                   # existent
  properties:
    per_nivell:                  # NOU · només si hi ha ≥ 2 nivells
      type: array
      items: { $ref: VistaNivell }

VistaNivell:                     # NOU
  required: [dimensio, nivell, etiqueta, principal, alternatives]
  properties:
    dimensio: { type: string }
    nivell: { type: string }
    etiqueta: { type: string, examples: ["Comarques"] }
    principal: { $ref: ChartSpec }
    alternatives: { type: array, maxItems: 3, items: { $ref: ChartSpec } }

Resposta:                        # existent
  properties:
    nivells_disponibles:         # NOU · per als xips «Afegeix nivells»
      type: array
      items: { $ref: DimensioNivells }
```

Compatibilitat:
- `visualitzacio.principal` i `alternatives` continuen sent les del nivell principal, de manera que un client que no conegui `per_nivell` funciona igual.
- `Geo.alternatiu` (A18) es manté. Si arriba `per_nivell`, el mapa pren els nivells d'aquí i no d'`alternatiu`. G11 (4) passa a omplir `per_nivell` amb aquest mecanisme en lloc d'`alternatiu`.
- `estat` no canvia: és `aclariment`, amb `aclariment.tipus = nivells`.

Fixtures nous: `resposta_aclariment_nivells.json` (pregunta de nivells) i `resposta_per_nivell.json` (comarca + província, amb mapa i barres), amb codis Idescat vàlids.

## 5. Backend

### 5.1 Catàleg: bloc `nivells` (Aimé, `data/catalog/*.yaml`)

És la font de veritat de quins nivells existeixen i com s'agrega cada mesura.

```yaml
nivells:
  territori:
    base: municipi
    disponibles: [municipi, comarca, provincia, catalunya]
    unio: dim_territori            # taula per pujar de nivell
  sexe:                            # només a les taules que ho tenen
    base: per_sexe
    disponibles: [per_sexe, total]
  equivalents: []                  # mateixa mesura a un altre nivell base, en una altra taula
mesures:
  poblacio: { agregacio: suma }
  taxa_atur: { agregacio: ponderada, pes: poblacio, taula_pes: poblacio_municipis }
  rfdb_per_habitant: { agregacio: quocient, numerador: "rfdb_milers_eur * 1000", denominador: poblacio, taula_pes: poblacio_municipis }
  index_rfdb: { agregacio: no_agregable }
```

Valors per a les taules d'avui:

| Taula | territori | Altres dimensions | Notes |
| --- | --- | --- | --- |
| `poblacio_municipis` | base `municipi` → `comarca`, `provincia`, `catalunya` | sexe (`homes`, `dones` → `total`) | tot `suma` |
| `renda_municipis` | base `municipi` → `comarca`, `provincia`, `catalunya` | — | només municipis > 5.000 hab.: la nota del nivell ho diu; `rfdb_per_habitant` com a `quocient` |
| `atur_municipis` | base `municipi` → `comarca`, `provincia`, `catalunya` | — | `taxa_atur` `ponderada` per `poblacio` |
| `v_atur_comarques` | només `comarca` | — | la vista no porta pes, així que no s'agrega; `equivalents: [atur_municipis]` per oferir municipi, província i Catalunya (amb reescriptura) |
| `piramide_edats` | base `municipi` → `comarca`, `provincia`, `catalunya` | sexe, edat (`edat` → `grup_quinquennal`) | `suma` |
| `v_poblacio_any` | només `catalunya` | sexe | no es pregunta mai: un sol nivell |

Amb A19 (Espanya): les taules INE porten `territori.base: municipi_ine` i `disponibles: [municipi_ine, provincia_ine, ccaa, espanya]` amb `unio: dim_territori_espanya`, i s'enllacen amb les catalanes per `equivalents`.

### 5.2 Peces i responsables

| Peça | Capa | Responsable | Què fa |
| --- | --- | --- | --- |
| Bloc `nivells`/`mesures` als YAML i `CatalegPort.nivells(taula) -> NivellsCataleg` | dades + adaptador | Aimé | Llegeix el bloc; `esquema_complet()` no canvia |
| `domain/nivells.py` | domini (pur) | Aimé | `ORDRE_TERRITORI`, `nivell_columnes(columnes)`, `nivells_disponibles(taules, columnes, demanat, equivalents) -> list[DimensioNivells]`, `com_calcular(origen, desti)` (`mateix` · `agregacio` · `reescriptura`), `cal_preguntar(dimensions, files, …)`, `text_pregunta(dimensions)`, `sql_agregada(sql_base, origen, desti, columnes, mesures, taula) -> str` (genera el `WITH base AS …`; sense executar res; llança `NoAgregable` de `domain/errors.py`). Només `territori` (fase 1) |
| `domain/granularitat.py` | domini (pur) | Gerard (G11) | `nivell_demanat(pregunta)` i `nivell_resultat(columnes)`: es reutilitzen aquí |
| Fase 3b a `respondre_pregunta.py` + `passos/nivells.py` | aplicació | Aimé (G12, cedida pel Gerard) | Decideix preguntar o no; amb `consulta_origen_id`, recupera SQL i `Resultat` amb `converses`, genera i executa les SQL per nivell, assembla `per_nivell` |
| Reescriptura a un nivell més fi | `passos/nivells.py` amb `llm.generar_sql_directa()` | Aimé (G12) | Una crida `A(nr)` amb la SQL base i «la mateixa consulta, per municipis». Sense prompt nou: `reescriure_nivell.md` només si el resultat no basta |
| `ensamblar_visualitzacio` per nivell | `domain/visualitzacio.py` | Gerard | Sense canvis de lògica: es crida N vegades |
| `fets` per nivell | `domain/fets.py` | Aimé | `calcular_fets` ja serveix; afegir `fets_resum(fets)` (màxim i mínim) per als nivells secundaris |
| Guarda | `outbound/sqlguard/` | Enric | Comprovar que `WITH base AS (…) … JOIN dim_territori` passa (subconsulta + taula de la llista blanca). Ajustar només si no |
| Models del contracte | `domain/models.py` | Aimé | `DimensioNivells`, `OpcioNivell`, `VistaNivell` i els camps nous |
| Fakes | `fakes/` | responsable de cada port | El fake de l'LLM retorna els dos fixtures nous segons la petició |

### 5.3 Textos (català, als prompts o a `domain/nivells.py`)

- Pregunta: «He trobat dades per {demanat}. També n'hi ha per {altres}. Quins nivells vols veure?»
- Etiquetes: `municipi` «Municipis», `comarca` «Comarques», `provincia` «Províncies», `catalunya` «Catalunya», `ccaa` «Comunitats autònomes», `espanya` «Espanya», `total` «Total», `per_sexe` «Per sexe», `grup_quinquennal` «Grups de 5 anys».
- Nota de cobertura: «Només municipis de més de 5.000 habitants» (renda).

### 5.4 Com ha quedat la Fase 3b (G12)

- **Què s'ofereix** (`passos/nivells.nivells_oferibles`): res si el resultat té menys de 3 files. Els nivells que s'agreguen s'**executen ja** (SQL de mil·lisegons, en paral·lel) i només s'ofereixen si donen ≥ 3 files, o 1 a `catalunya`. Així no s'ofereix «Comarques» per als municipis d'una sola comarca.
- **Filtre territorial:** si la SQL base filtra per territori (`municipi = 'Lleida'`, `codi_comarca IN (…)`), `catalunya` no s'agrega (donaria només la part filtrada) i la nota de cada opció diu quantes files surten de debò.
- **Quan no es pregunta**, a més de §3.1: un seguiment (*follow-up*) en una conversa l'últim torn de la qual ja portava `per_nivell` o `nivells_disponibles` («I a Lleida?»). En aquesta fase no s'hereten els nivells: es respon al nivell normal amb els xips.
- **Resposta amb `consulta_origen_id`:** es recuperen la `Resposta` i el `Resultat` desats i se salten 2A, 2B i l'agent. Una sola reescriptura al nivell més fi que calgui (a municipi si es demana província des de comarca) i la resta s'agrega des del base o des del reescrit.
- **Gràfics dels nivells secundaris:** les propostes de la síntesi del principal amb les columnes territorials canviades (`codi_comarca` → `codi_provincia`…) i el títol adaptat; `ensamblar_visualitzacio` repara o rescata. IDs amb prefix de nivell (`provincia_c2`) perquè no es repeteixin entre pestanyes.
- **`fets`:** els del principal complets i, dels altres, només màxim, mínim o valor, amb la clau prefixada (`provincia:maxim:poblacio`).

### 5.5 Espanya (A19, `docs/21`)

L'àmbit surt del catàleg de les taules de la SQL base (`nivells.ambit_taules`): si alguna va fins a `ccaa` o `espanya`, la consulta és d'Espanya.

| Àmbit | Nivells (de fi a gruixut) | Taula d'unió | Total |
| --- | --- | --- | --- |
| `catalunya` | municipi → comarca → provincia → catalunya | `dim_territori` | «el total de Catalunya» |
| `espanya` | municipi → provincia → ccaa → espanya | `dim_territori_espanya` | «el total d'Espanya» |

- A Espanya tot salt cap amunt s'agrega (cada província és en una sola CCAA). Des d'un nivell que no és municipi, la unió es fa amb els parells diferents (`SELECT DISTINCT codi_provincia, codi_ccaa, ccaa FROM dim_territori_espanya`) per no repetir files.
- `passos/nivells.demanat()` reconeix «per comunitats autònomes» i «el total d'Espanya» abans de `granularitat.nivell_demanat`, que només coneix els nivells de Catalunya.
- Avui només `poblacio_municipis_espanya` té bloc `nivells`. La renda de l'INE (`renda_*_espanya`) són mitjanes publicades, que no s'agreguen, i no ofereix nivells.
- Verificat amb DuckDB real i la guarda: «Població per províncies d'Espanya el 2025» ofereix municipis, comunitats autònomes i el total d'Espanya, i els quatre nivells sumen 49.114.494.

## 6. Frontend

### 6.1 Targeta de pregunta de nivells (Jose, `chat/Aclariment.tsx`)

- Si `aclariment.tipus === 'nivells'`, en comptes dels 4 suggeriments (D49) pinta un grup de xips amb casella per a cada `dimensio`, en una sola fila si hi cap.
- El `demanat` surt marcat i amb la marca «demanat». Si `multiple` és `false`, es comporta com un botó d'opció (*radio*).
- Botons: **Consultar** (desactivat sense cap nivell marcat) i **Només el que he demanat**.
- Casella **«Recorda-ho en aquesta conversa»**: desa la selecció a `preferencies` i les següents preguntes de la conversa s'envien amb `nivells` i `preguntar_nivells: false`.
- Envia amb una acció nova del slice de conversa: `respondreNivells(consultaId, seleccio, recordar)` → `enviarPregunta(pregunta original, { consultaOrigenId, nivells })`. Cap component crida a l'API.

### 6.2 Pestanyes de nivell a la resposta (Jose, `answer/VizSwitcher.tsx` i `answer/` + Aimé a `answer/map/`)

- Amb `visualitzacio.per_nivell` (≥ 2), damunt del gràfic apareix un control segmentat amb les `etiqueta` («Comarques · Províncies»).
- Cada pestanya pinta el seu `principal` i el seu selector de tipus de gràfic (`alternatives`). `DataTable` ensenya les `dades` del gràfic actiu.
- El nivell actiu viu a `artefactes[consultaId].nivellActiu` (slice del Jose), perquè l'informe PDF i les ordres de veu sàpiguen què s'està veient.
- `MapaCatalunya` (Aimé): amb `per_nivell`, el selector de nivell del mapa és el mateix que el de les pestanyes i no es duplica; sense `per_nivell`, continua amb `geo.alternatiu` (A18).

### 6.3 Xips «Afegeix nivells» (Jose)

Si la resposta porta `nivells_disponibles` amb nivells no triats, sota el gràfic: «També disponible: [+ Municipis] [+ Catalunya]». Un clic envia `NovaConsulta { pregunta, consulta_origen_id, nivells: actuals + nou, preguntar_nivells: false }`, que reutilitza la SQL base i respon ràpid.

### 6.4 Veu (Enric)

- Per veu no es bloqueja. Es respon al nivell demanat i l'última frase de `frases_veu` diu: «També tinc dades per municipis i per províncies.»
- Si l'usuari contesta «i per províncies?», 2A ho tracta com un seguiment (*follow-up*): s'envia amb `consulta_origen_id` i el nivell afegit.
- Si la targeta de pregunta de nivells és en pantalla (ha arribat per text), una resposta per veu amb noms de nivells («comarques i províncies») es resol al backend amb `nivell_demanat()` sobre la transcripció.

### 6.5 Composer (Jose, extra)

Al costat de «Gràfic automàtic», un selector «Nivells»: **Pregunta'm** (per defecte, `preguntar_nivells: true`) o **Només el que demano** (`false`). Es desa a `preferencies`.

### 6.6 Mocks

`api/mocks/` serveix `resposta_aclariment_nivells.json` quan la pregunta conté «per comarques» i, després de Consultar, `resposta_per_nivell.json`. Així es prova tot sense backend.

## 7. Fora d'abast (per ara)

- Nivells d'Espanya (`ccaa`, `espanya`, municipis INE): depenen d'A19. El disseny ja els admet.
- `temps` (mes, trimestre): les dades d'avui són anuals; la dimensió existeix al contracte per quan hi hagi dades.
- Barrejar fonts diferents en un mateix nivell (Idescat + INE): només via `equivalents`, i cada nivell cita la seva font.

## 8. Pla per fases

| Fase | Què | Qui | Quan |
| --- | --- | --- | --- |
| **1 · Territori** | Contracte + fixtures; catàleg `nivells` a les 6 taules; `domain/nivells.py` amb `sql_agregada`; Fase 3b amb pregunta i `per_nivell`; targeta de nivells; pestanyes; mapa des de `per_nivell`; mocks | Aimé (contracte, catàleg, `nivells.py`, mapa) · Gerard (Fase 3b, reescriptura) · Jose (targeta, pestanyes, mocks) · Enric (comprovar la guarda) | Després de G11 (1)–(3); objectiu abans d'`i4` (h 18). Si no arriba, queda per a `i6-extres` sense tocar l'MVP |
| 2 · Altres dimensions i comoditat | `sexe` i `edat`; xips «Afegeix nivells»; «Recorda-ho»; selector del composer; veu | Jose, Enric, Gerard | Extra |
| 3 · Espanya | Nivells INE amb A19 i `equivalents` | Aimé, Gerard | Extra, després d'A19 |

## 9. Com es verifica

- **Mocks** (`VITE_USE_MOCKS=true`): «població per comarques» → targeta de nivells → marcar Comarques i Províncies → targeta amb dues pestanyes, cadascuna amb mapa i barres.
- **API real**:
  - «Població per comarques el 2024» → `aclariment` amb `tipus: nivells`, en < 15 s i sense síntesi.
  - Amb `{ territori: [comarca, provincia, catalunya] }` → `per_nivell` amb 3 vistes. Les 4 províncies i les 43 comarques sumen el mateix que Catalunya: 8.034.743 el 2024, igual que `v_poblacio_any`.
  - «Atur per comarques» + Municipis → una sola reescriptura a `atur_municipis` (al log), comarques ponderades per població.
  - «Població de Lleida» → no pregunta (1 territori).
  - «Renda per municipis» → no ofereix un nivell amb `index_rfdb` agregat (`no_agregable`).
  - Per veu, «població per comarques» → respon sense preguntar i l'última frase esmenta els altres nivells.
- La guarda continua bloquejant les 10 SQL de `docs/09`, i `/seguretat/bloquejades` no rep les SQL d'agregació.
