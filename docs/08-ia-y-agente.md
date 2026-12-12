# 08 · IA: Pipeline agèntic definitiu i models AINA

> **Especificació normativa del pipeline de respostes (D56–D60).** Tots els paràmetres exactes de connexió i exemples de codi Python dels models són a [`docs/13-referencia-api-aina.md`](13-referencia-api-aina.md). Totes les crides a models surten exclusivament del backend (`adapters/outbound/aina/`); `AINA_API_KEY` no surt mai del servidor.
>
> **Abast:** aquest pipeline cobreix íntegrament la **generació de respostes visualitzables i locució per al frontend**. La generació d'informes PDF (`POST /informes`) s'activa manualment des del frontend i no forma part de l'encaminador de respostes (D59). No es hardcodegen ni es posen en memòria cau preguntes estrella: tot el flux és general sobre el catàleg de la BD (D56).

---

## 1. Models assignats

| Model (ID exacte) | Mode / Perfil | Rol a VIDA | Client | Port |
| --- | --- | --- | --- | --- |
| `whisper-large-v3-ca` | `language="ca"`, `json` | Transcripció de veu → text (Fase 1) | `AsyncOpenAI` (`audio.transcriptions`) | `TranscripcioPort` |
| `catdecide-1` | `/chat/completions` (JSON tipat, sense `temperature`/`max_tokens`) | **Fase 2A:** triatge de cobertura BD, intenció i drecera de follow-up · **Fase 2B:** puntuació `score` de complexitat SQL (`0/1/2`) | `AsyncOpenAI` (`chat.completions`) | `DecisioPort` |
| `alia-40b` | **Ràpid `A(nr)`** (`enable_thinking=False`, `temp=0.1`) | • **Fase 3 (Nivell 0):** SQL 1-shot sense tools<br/>• **Fase 4:** JSON únic post-SQL (redacció + explicació + frases veu + selecció de visualitzacions)<br/>• Aclariments (`ambigua`) i resum d'informe PDF manual | `AsyncOpenAI` (`chat.completions`) | `AgentLLMPort` |
| `prelude-9b` | **Estàndard `P(r)`** (raonament actiu, `temp=0.6`, `top_p=0.95`, `max_tokens=16384`, `stream=True`) | **Fase 3 (Nivell 1):** agent SQL amb tool calling (`executa_sql`, `descriu_taula`) i primer escalat des de `A(nr)` | `AsyncOpenAI` (`chat.completions`) | `AgentLLMPort` |
| `alia-40b` | **Raonament `A(r)`** (raonament actiu, `temp=0.1`, `frequency_penalty=0.2`, `max_tokens=16384`, `stream=True`) | **Fase 3 (Nivell 2):** agent SQL per a consultes complexes i respatller final després de fallades de `P(r)` | `AsyncOpenAI` (`chat.completions`) | `AgentLLMPort` |
| `matxa-tts-ca` | `response_format="mp3"`, `voice="0".."7"` | **Fase 5:** síntesi de veu frase a frase en paral·lel (`Semaphore(2)`) | `AsyncOpenAI` (`audio.speech`) | `VeuPort` |

---

## 2. Diagrama definitiu del pipeline agèntic

```mermaid
flowchart TB
    subgraph S1["1. Entrada (Veu o Text)"]
        UV["Usuari · Veu (WAV 16kHz)"] --> W["whisper-large-v3-ca (STT)\nlanguage=ca · format json"]
        UT["Usuari · Text"] --> Q["Context d'entrada\nPregunta + historial (últims 3 torns ok)"]
        W -->|"event: transcripcio"| Q
    end

    subgraph S2A["2A. Triatge de cobertura i intenció · catdecide-1"]
        Q --> DEC1["catdecide-1 (/chat/completions)\nState: pregunta + resum cobertura BD (+ resum torn previ)\n• intencio (choice): dades | fora_abast | ambigua | no_ho_diu\n• nomes_explicacio_previa (noul, només si hi ha historial)"]
    end

    DEC1 -->|fora_abast| FA["estat = fora_abast\nAdverteix que no és a les dades + cobertura disponible"]
    DEC1 -->|"ambigua / no_ho_diu"| ACL["alia-40b (nr)\nPregunta curta + 2-4 opcions (aclariment)"]

    subgraph S2B["2B. Complexitat SQL · catdecide-1 (només si cal consultar BD)"]
        DEC1 -->|"dades (o fail-open)"| DEC2["catdecide-1 (/chat/completions)\nState: pregunta (+ últimes SQLs) + llista taules/vistes\n• complexitat_sql (score): 0 trivial | 1 estàndard | 2 complexa"]
    end

    subgraph S3["3. Agent SQL escalonat (màx. 4 intents · escalat cap amunt)"]
        DEC2 -->|"0 · trivial (1 taula)"| ANR["alia-40b (nr)\n1-shot SQL sense tools\n(temp=0.1 · enable_thinking=False)"]
        DEC2 -->|"1 · estàndard (o fail-open)"| PR["prelude-9b (r)\nstream=True + tools\n(temp=0.6 · top_p=0.95)"]
        DEC2 -->|"2 · complexa"| AR["alia-40b (r)\nstream=True + tools\n(temp=0.1 · freq_penalty=0.2)"]

        ANR -->|"fora_cobertura declarat"| SD["estat = sense_dades\nExplica què falta vs cobertura de la BD"]
        PR -->|"fora_cobertura declarat"| SD
        AR -->|"fora_cobertura declarat"| SD

        ANR -->|SQL| GUARD["GuardaSQL (sqlglot)\nSELECT/WITH · whitelist · LIMIT 100k"]
        PR -->|SQL| GUARD
        AR -->|SQL| GUARD

        GUARD -->|bloquejada| ESC{"Gestió d'error i escalat\n(ANR -> PR -> AR · màx. 4 intents)"}
        GUARD -->|vàlida| DDB["DuckDB (read_only + timeout)"]
        DDB -->|"error SQL"| ESC
        DDB -->|"0 files (màx. 1 verificació filtre)"| ZERO{"Segon intent amb 0 files?"}
        ZERO -->|No| ESC
        ZERO -->|Sí| SD

        ESC -->|"escala a PR"| PR
        ESC -->|"escala a AR"| AR
        ESC -->|"totes bloquejades"| BLK["Error SSE: SQL_BLOQUEJADA"]
        ESC -->|"intents esgotats"| SD
    end

    subgraph S4["4. Síntesi i selecció de visualitzacions"]
        DDB -->|"Resultat (>0 files)"| PREP["Capa Python determinista\nEsquema + fets (màx/mín/total/variació) + mostra (<=20 files)"]
        DEC1 -->|"dades + nomes_explicacio_previa (decided=true)"| PREV["Reutilitza fets + mostra\ndel torn anterior (sense SQL)"]
        PREP --> POST["alia-40b (nr) · 1 crida JSON estructurat\ntext_resposta · explicacio · frases_veu · visualitzacions"]
        PREV --> POST

        POST -->|"JSON vàlid"| ASM["Validació i assemblatge Python\nValida columnes + estadistica/mostreig/geo -> ChartSpec"]
        POST -->|"JSON invàlid (1 reintent)"| FB_POST["Fallback determinista\nResum des de fets + plantilla SQL + taula"]
    end

    subgraph S5["5. Entrega SSE i Veu en paral·lel al FrontEnd"]
        ASM --> SSE["SSE: event resultat\n(text + SQL + ChartSpec + alternatives + taula + fonts)"]
        FB_POST --> SSE
        FA --> SSE
        ACL --> SSE
        SD --> SSE

        POST -->|"si resposta_veu=true"| NORM["normalitzador.py\nSense Markdown · dates, números i % en lletra"]
        FA -.->|"si resposta_veu=true"| NORM
        ACL -.->|"si resposta_veu=true"| NORM
        SD -.->|"si resposta_veu=true"| NORM

        NORM -->|"frase a frase (concurrència màx. 2)"| TTS["matxa-tts-ca (MP3 · voice 0-7)"]
        TTS -->|"SSE: event audio"| FE["FrontEnd\nVisualització + Taula + AudioQueue"]
        SSE --> FE
        BLK --> FE
    end
```

---

## 3. Especificació detallada per fase

### Fase 1 · Entrada i context conversacional
- **Veu:** `whisper-large-v3-ca` (`language="ca"`, `file=("pregunta.wav", audio_bytes, "audio/wav")`; si arriba WebM, `ffmpeg` el converteix a OGG/Opus mono). Emet `event: transcripcio`.
- **Text:** salta `whisper-large-v3-ca`.
- **Historial:** es recuperen de `ConversesPort` els últims **3 torns amb `estat == "ok"`** de la conversa (`pregunta`, `text_resposta`, `consulta.sql` i el `consulta_id` de l'últim torn per poder carregar el seu `Resultat` des de Parquet si s'activa la drecera de follow-up).

---

### Fase 2A · Triatge de cobertura i intenció (`catdecide-1`, Barrera 1 de BD acotada)

Es fa una crida neta a `catdecide-1` (només decisions del pla semàntic de l'usuari; **no** s'hi barreja la complexitat SQL).

- **`state` enviat:** objecte JSON (o text estructurat) amb:
  - `pregunta`: text exacte de l'usuari.
  - `cobertura_bd`: sortida compacta de `CatalegPort.cobertura()` (~150–250 paraules que llisten temàtiques, indicadors, àmbit territorial i rangs d'anys reals de la BD).
  - `torn_anterior` *(només si existeix torn previ `ok`)*: `{pregunta_previa, text_resposta_previa, columnes_previes}`.
- **Preguntes a la crida:**
  1. `intencio` (`type: "choice"`):
     - `dades`: *"Demana xifres, llistes, comparacions, evolucions o mapes sobre indicadors que SÍ formen part de `cobertura_bd` (o una repregunta sobre el `torn_anterior`)."*
     - `fora_abast`: *"Demana un tema, territori o indicador que NO existeix a `cobertura_bd` (ex.: trànsit, temps, futbol, preus de lloguer, altres països) o no té relació amb dades públiques de Catalunya."*
     - `ambigua`: *"Sembla relacionada amb `cobertura_bd`, però manca informació essencial (l'indicador, el territori o què es vol comparar) i no es pot deduir del `torn_anterior`."*
     - `no_ho_diu`: *"El text no ho diu o no s'entén la petició."*
  2. `nomes_explicacio_previa` (`type: "noul"`, **només inclosa si hi ha `torn_anterior`**):
     - *"La pregunta actual es pot respondre exclusivament reformulant, resumint o aclarint el `torn_anterior` sense aplicar cap nou filtre, ordenació, territori, període ni càlcul nou sobre la base de dades?"*

- **Regles exactes d'encaminament a 2A:**
  1. **Fail-open:** si `catdecide-1` falla (excepció de xarxa, timeout > 20 s, `429`/`5xx` o JSON malformat) → es continua com a `intencio="dades"`, `nomes_explicacio_previa=False`.
  2. Si `intencio == "fora_abast"` i `confidence >= 0.75` → talla immediatament i retorna `Resposta(estat="fora_abast")` amb un missatge clar en català que adverteix que el tema no és a les dades i indica quines temàtiques cobreix la BD.
  3. Si `intencio == "dades"` i `confidence >= 0.80`:
     - Si existeix `nomes_explicacio_previa` amb **`decided == True` i `choice == "true"`** → **Drecera follow-up**: es carrega l'últim `Resultat` des de `ConversesPort.resultat(ultim_id)`, se'n reutilitzen els `fets` i la mostra (≤ 20 files) i se salta directament a la **Fase 4** (sense consultar DuckDB).
     - En qualsevol altre cas → passa a la **Fase 2B**.
  4. En la resta de casos (`ambigua`, `no_ho_diu`, o `dades` amb `confidence < 0.80`) → `alia-40b (nr)` genera `Aclariment` (`pregunta` + 2–4 `opcions`, prompt `aclariment.md`) → `Resposta(estat="aclariment")`.

> **Per què `confidence >= 0.80` a `dades` i `decided == True` a `nomes_explicacio_previa`:** segons la guia oficial, el llindar calibrat de `decided` a `choice` és ~98,6 %, massa estricte per a una classificació oberta de preguntes naturals (un 94 % de confiança retornaria `decided: false`). En canvi, per saltar-se DuckDB en un follow-up (`noul`, llindar ~96 %), sí que exigim `decided == True` per no respondre mai amb dades obsoletes davant d'un canvi de filtre.

---

### Fase 2B · Classificació de complexitat SQL (`catdecide-1`, condicional)

Només s'executa quan la Fase 2A confirma que cal consultar DuckDB. Té un `state` petit i dedicat, sense soroll de cobertura general:

- **`state` enviat:** `{pregunta, historial_sql (últimes 3 SQL si n'hi ha), taules_disponibles (nom + descripció breu de cada taula/vista)}`.
- **Pregunta única (`type: "score"`):**
  - `complexitat_sql`: *"Quina complexitat tècnica té la consulta SQL de DuckDB necessària per respondre aquesta pregunta amb `taules_disponibles`?"*
  - `criteria` (de menys a més):
    - `"0"` (`trivial`): *"Consulta directa sobre una sola taula o vista ja preparada (filtre simple, ordenació, top-N o selecció directa sense joins)."*
    - `"1"` (`estandard`): *"Agregació (GROUP BY), comparativa, piràmide, càlcul de variacions, o repregunta que modifica filtres o territori sobre la consulta anterior."*
    - `"2"` (`complexa`): *"Encreuament de múltiples taules (JOIN), subconsultes, funcions de finestra o càlculs estadístics/multidimensionals complexos."*
- **Mapatge:** `"0"` → `trivial` (`A(nr)`), `"1"` → `estandard` (`P(r)`), `"2"` → `complexa` (`A(r)`).
- **Fail-open:** si 2B falla o excedeix 15 s → `estandard` (`P(r)`).

---

### Fase 3 · Agent SQL esglaonat i Barrera 2 de BD acotada

#### Pressupost i escalat unidireccional (`A(nr)` → `P(r)` → `A(r)`)
- **Límit global:** **màxim 4 intents d'execució/crida SQL** en total (entre tots els nivells).
- **Context injectat al system prompt:** sortida completa de `CatalegPort.esquema_complet()` (les taules/vistes amb columnes, tipus, etiquetes i bloc `cobertura`: anys disponibles, àmbit territorial, restriccions) + regles DuckDB (`periode` en lloc d'`any`, codis Idescat `VARCHAR` amb zeros a l'esquerra, prohibit `SELECT *`, prioritzar vistes `v_*`). Mentre càpiga en ≤ 4.000 tokens s'injecta complet per encertar a l'intent 1 sense gastar una volta a `descriu_taula`.
- **Historial:** últims 3 torns `ok` (`user`: pregunta · `assistant`: SQL usada).

| Nivell | Model | Mode | Comportament exacte | Regla d'escalat |
| --- | --- | --- | --- | --- |
| **Nivell 0 (`trivial`)** | `alia-40b` | `A(nr)`: `temp=0.1`, `max_tokens=1024`, `enable_thinking=False`, **sense tools** | Prompt `sql_trivial.md`. Retorna JSON `{"estat": "sql", "sql": "SELECT ..."}` o `{"estat": "fora_cobertura", "motiu": "..."}`. 1 sol tret. | Si el JSON falla, `GuardaSQL` bloqueja, DuckDB dona error o retorna 0 files → **escala immediatament al Nivell 1 (`P(r)`)** injectant la SQL fallida i l'error. |
| **Nivell 1 (`estandard`)** | `prelude-9b` | `P(r)`: `temp=0.6`, `top_p=0.95`, `max_tokens=16384`, `stream=True`, **raonament actiu + tools** | Prompt `agent_sql.md`. Tools: `executa_sql(sql)`, `descriu_taula(nom)` i `declarar_fora_cobertura(motiu)`. Timeout 45 s per crida. | Després de **2 fallades a `P(r)`** (error DuckDB, bloquejada per la guarda, timeout 45 s o `finish_reason=="length"` buit) → **escala al Nivell 2 (`A(r)`)** conservant l'historial d'errors del bucle. |
| **Nivell 2 (`complexa`)** | `alia-40b` | `A(r)`: `temp=0.1`, `frequency_penalty=0.2`, `max_tokens=16384`, `stream=True`, **raonament actiu + tools** | Mateix prompt i tools que `P(r)`. Timeout 45 s per crida. | Consumeix els intents restants fins al límit global de **4 intents**. |

#### Seguretat obligatòria (`GuardaSQL`)
- Tota sentència SQL proposada (vingui de `A(nr)`, `P(r)` o `A(r)`) passa obligatòriament per `GuardaSQLPort.validar(sql, consulta_id)` (`sqlglot`, dialecte DuckDB: 1 sentència `SELECT`/`WITH`, llista blanca de `CatalegPort.taules()`, sense `ATTACH`/`COPY`/`PRAGMA`/`read_*`/`glob`/`httpfs`, `LIMIT 100000`) abans de `ConsultaDadesPort.executar()` (`read_only=True`, `SQL_TIMEOUT_S`).
- Si tots els intents executats han acabat en `SqlBloquejada` → es llança `SqlBloquejada` (esdeveniment SSE `error: SQL_BLOQUEJADA` i queda registrada a `GET /seguretat/bloquejades`).

#### Barrera 2: detecció explícita de dades inexistents a la BD
1. **Declaració explícita `fora_cobertura`:** si el model detecta a les metadades de cobertura de l'esquema que l'any, municipi o indicador concret no existeix (p. ex. *«Renda del 2025»* quan `renda_municipis` arriba al 2023, *«Població del 2018»*, o un municipi de < 5.000 hab. en renda), crida a `declarar_fora_cobertura(motiu)` (o retorna `estat: "fora_cobertura"` al Nivell 0). El bucle **talla immediatament sense malgastar reintents** i retorna `Resposta(estat="sense_dades", text_resposta=motiu)`.
2. **Consulta vàlida amb 0 files a DuckDB:**
   - **1a vegada amb 0 files:** es retorna al model el missatge `"La consulta és vàlida però ha retornat 0 files. Comprova accents, majúscules (fes servir ILIKE), codis amb zeros o si el període/municipi no existeix a la cobertura."` per permetre **com a màxim 1 verificació de filtre/topònim**.
   - **2a vegada amb 0 files (o si declara `fora_cobertura`):** talla i retorna `Resposta(estat="sense_dades")` explicant que no hi ha registres per a aquest criteri dins de la cobertura de la BD.

---

### Fase 4 · Preparació Python + Agent Post-SQL (`alia-40b` ràpid) + Assemblatge `ChartSpec`

#### 4.1. Preparació compacta en Python (mai la taula crua sencera)
A partir de `Resultat` (o del `Resultat` previ si ve de la drecera de follow-up), Python construeix:
- `esquema_resultat`: llista de columnes `{camp, etiqueta, tipus, unitat}` + `files_totals`.
- `fets`: calculats determinísticament per `domain/fets.py` (màxim, mínim, total, mitjana/variació si escau, rang temporal).
- `mostra`: primeres **≤ 20 files** de `Resultat.files`.

> **Regla d'or dels números (D24, D58):** l'LLM **mai** no veu 947 ni 100.000 files (protegeix els 32.768 tokens de context) i **mai no inventa ni calcula xifres**: només cita valors presents a `fets` o a `mostra`.

#### 4.2. Crida única JSON a `alia-40b` ràpid (`A(nr)`)
- **Paràmetres:** `model="alia-40b"`, `temperature=0.1`, `max_tokens=2048`, `extra_body={"chat_template_kwargs": {"enable_thinking": False}}`.
- **Prompt:** `sintesi_visualitzacio.md`. Rep: `pregunta`, `sql` (o `null` en drecera follow-up), `esquema_resultat`, `fets`, `mostra`, `tipus_preferit` (opcional) i la llista concisa dels 16 tipus de gràfic vàlids (`docs/06`).
- **Esquema JSON de sortida obligatori (`SintesiResposta`):**

```json
{
  "text_resposta": "**Terrassa** és el municipi més poblat del Vallès Occidental amb 225.277 habitants.",
  "explicacio": "S'ha consultat el padró municipal de l'últim any disponible filtrant per la comarca del Vallès Occidental i ordenant de més a menys població.",
  "frases_veu": [
    "Terrassa és el municipi més poblat del Vallès Occidental amb 225.277 habitants.",
    "El segueixen Sabadell i Sant Cugat del Vallès."
  ],
  "visualitzacions": [
    {
      "tipus": "barres",
      "titol": "Municipis més poblats del Vallès Occidental",
      "subtitol": "Any 2025 · habitants",
      "puntuacio": 0.95,
      "motiu": "Compara la població entre els municipis de la comarca.",
      "codificacio": {
        "x": "municipi",
        "y": ["poblacio"],
        "serie": null,
        "mida": null,
        "jerarquia": []
      },
      "opcions": {
        "orientacio": "horitzontal",
        "apilat": false,
        "ordre": "desc",
        "mode_mapa": null
      }
    }
  ]
}
```

- **Nota en drecera de follow-up (`nomes_explicacio_previa`):** si no hi ha hagut SQL nova, `visualitzacions` es pot retornar buit o reutilitzant la visualització del torn previ (a l'SSE s'entrega la nova `text_resposta` + `frases_veu` sense trencar ni buidar la targeta anterior).

#### 4.3. Validació, assemblatge i degradació en Python (`domain/visualitzacio.py`)
1. **Parseig JSON:** es valida amb Pydantic (`SintesiResposta`). Si ve embolicat en ```json ... ``` es neteja; si falla la validació, es fa **1 reintent** passant l'error d'esquema al mateix `A(nr)`.
2. **Validació estructural i càlcul numèric/geo (`visualitzacio.py`):**
   - Verifica cada `PropostaVisualitzacio` contra `Resultat.columnes` (detalls a [`docs/06-visualizacion.md`](06-visualizacion.md)).
   - Descarta propostes incoherents o amb columnes inexistents.
   - Delega càlculs exactes a `estadistica.py` (bins d'histograma, quartils de boxplot, signe negatiu d'`homes` en piràmide), `mostreig.py` (LTTB / `top_n` > 2.000 files) i `geo.py` (`geo.capes` amb codis Idescat).
   - El primer `ChartSpec` vàlid passa a `principal` i els següents (màx. 3) a `alternatives`. Si cap no supera la validació → `principal = ChartSpec(tipus="taula")`.
3. **Fallback determinista si el 2n intent JSON també falla:**
   - `text_resposta`: plantilla determinista generada des de `fets`.
   - `explicacio`: plantilla des de `sqlglot` (`origen_explicacio = "plantilla"`).
   - `frases_veu`: `[text_resposta]` sense Markdown.
   - `visualitzacio`: `ChartSpec(tipus="taula")`.

---

### Fase 5 · Entrega SSE i Veu en paral·lel (`matxa-tts-ca`)
- Tan bon punt acaba la Fase 4, `RespondrePregunta` emet **`event: resultat`** per SSE amb la `Resposta` completa (`text_resposta`, `consulta`, `visualitzacio`, `taula`, `fonts`, `temps_ms`).
- **En paral·lel** (sense bloquejar `event: resultat`), si `resposta_veu == True`:
  - També es poden locutar els missatges curts de `fora_abast`, `aclariment` i `sense_dades`.
  - Cada frase de `frases_veu` passa per `adapters/outbound/aina/normalitzador.py` (elimina qualsevol resta de Markdown, expandeix dates `12/12` → `12 de desembre`, números, `%` i símbols).
  - Se sintetitza amb `matxa-tts-ca` (`voice=str(TTS_VOICE)`, `response_format="mp3"`) **frase a frase**, amb un semàfor **`asyncio.Semaphore(2)`** per emetre `event: audio` en ordre estricte (`ordre: 1..n`) sense saturar el límit de 60 RPM / 20 concurrents.
  - En acabar totes les frases, es concatena l'MP3 final per a `audio_url` i s'emet `event: fi`.
  - Si Matxa falla en alguna frase, es registra un avís i **la resposta visual/escrita es continua entregant amb normalitat**.

---

### Mode comprovador (`docs/23`)

Si la frase és una afirmació amb una xifra (regla en Python `es_afirmacio` o intenció `afirmacio` de `catdecide-1`) o arriba amb `mode: "comprovar"`, el pipeline canvia en tres punts:

1. **Extracció** amb `alia-40b` (`prompts/extreure_afirmacio.md`): tipus, territoris, mesura, any, valor i comparador; Python torna a llegir el valor de la frase.
2. **Consulta:** la població (municipi, província, Catalunya, Espanya) i la renda d'Espanya van amb SQL determinista; la resta, per l'agent de la Fase 3 amb l'afirmació reformulada com a pregunta. No s'ofereixen nivells D62.
3. **Veredicte i síntesi:** el veredicte el decideix `domain/comprovacio.py`, mai l'LLM. La síntesi rep el veredicte i la diferència ja calculats, i la verificació de xifres accepta el valor afirmat. Per veu, la primera frase comença pel veredicte («No ben bé: …»).

Resultats amb Aina real: `docs/23` §11 (9/9 en quatre tandes).

## 4. Política global de timeouts, límits i resiliència

| Paràmetre / Situació | Valor / Acció exacta |
| --- | --- |
| Pressupost global per consulta | **90 s** (`TEMPS_ESGOTAT` si s'excedeix) |
| Timeout per crida LLM en streaming (`P(r)`, `A(r)`) | **45 s** (evita el tall `408` de ~2 min sense streaming; si venç, escala al nivell següent) |
| Timeout `catdecide-1` (2A / 2B) | **20 s** a 2A / **15 s** a 2B (fail-open si venç) |
| Timeout `alia-40b (nr)` (Nivell 0 / Fase 4) | **30 s** |
| `finish_reason == "length"` sense `content` ni `tool_calls` | El raonament ha esgotat els tokens → escalar de `P(r)` a `A(r)` (o fallar de manera controlada si ja és a `A(r)`) |
| `reasoning_content` | **Mai** es mostra a l'usuari ni es desa a SQLite; només logs `DEBUG` |
| Concurrència TTS (`matxa-tts-ca`) | `asyncio.Semaphore(2)` (protegeix 60 RPM / 20 concurrents de l'equip) |
| Dades crues per a distribució (`histograma`/`caixa`) | Permès fins a `LIMIT 100000` de la guarda; l'LLM només veu `fets` + ≤ 20 files i el frontend només rep els bins/quartils ja calculats |

---

## 5. Prompts requerits (`adapters/outbound/aina/prompts/`)

Tots en català, versionats en Markdown i carregats en memòria en arrencar:

| Fitxer | Model | Responsabilitat exacta |
| --- | --- | --- |
| `sql_trivial.md` | `alia-40b (nr)` | Nivell 0 (1-shot sense tools): rep esquema + cobertura + historial i retorna JSON estricte `{"estat": "sql", "sql": "..."}` o `{"estat": "fora_cobertura", "motiu": "..."}`. |
| `agent_sql.md` | `prelude-9b (r)` / `alia-40b (r)` | Nivells 1 i 2 (amb tools): dialecte DuckDB, només `SELECT`, fer servir `periode`, codis Idescat amb zeros, prioritzar vistes `v_*`, quan cridar a `declarar_fora_cobertura(motiu)` sense inventar SQL i com corregir errors/0 files. |
| `sintesi_visualitzacio.md` | `alia-40b (nr)` | Fase 4: retorna JSON estricte (`SintesiResposta`) amb `text_resposta` (1–3 frases, Markdown limitat, només xifres de `fets`/mostra), `explicacio` (SQL en paraules), `frases_veu` (sense Markdown) i `visualitzacions` (1–4 propostes coherents del catàleg de 16 tipus, respectant `tipus_preferit` si encaixa). |
| `aclariment.md` | `alia-40b (nr)` | Redacta 1 pregunta curta d'aclariment en català + 2–4 opcions concretes dins de la cobertura real de la BD. |
| `resum_informe.md` | `alia-40b (nr)` | Resum executiu per a l'informe PDF disparat manualment des del frontend (fora del pipeline de resposta). |

---

## 6. Contractes interns Pydantic a implementar (Gerard)

Resum dels tipus interns nous/actualitzats a `domain/models.py` i `application/ports.py` per implementar el pipeline sense ambigüitats:

- `Intencio = Literal["dades", "fora_abast", "ambigua", "no_ho_diu"]` *(es retira `"informe"`)*
- `NivellSQL = Literal["trivial", "estandard", "complexa"]`
- `TriatgeConsulta(intencio: Intencio, confianca: float, decidit: bool, nomes_explicacio_previa: bool = False, decidit_explicacio: bool = False)`
- `RespostaSqlDirecta(estat: Literal["sql", "fora_cobertura"], sql: str | None = None, motiu: str | None = None)`
- `ResultatAgent(estat: Literal["ok", "fora_cobertura", "sense_dades"], resultat: Resultat | None, sql: str | None, motiu: str | None, model: str, intents: int)`
- `PropostaVisualitzacio(tipus: TipusGrafic, titol: str, subtitol: str | None, puntuacio: float, motiu: str, codificacio: CodificacioProposta, opcions: OpcionsGrafic)`
- `SintesiResposta(text_resposta: str, explicacio: str | None, frases_veu: list[str], visualitzacions: list[PropostaVisualitzacio])`
