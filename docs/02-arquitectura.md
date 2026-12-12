# 02 · Arquitectura

Visió de conjunt. El detall de cada banda és a [03-backend](03-backend.md) i [04-frontend](04-frontend.md); el format de les dades, a [05-contrato-api](05-contrato-api.md).

## 1. Context

```mermaid
flowchart LR
    U([Usuari<br/>veu o text]) --> WEB

    subgraph Navegador
      WEB["apps/web<br/>React 19 SPA"]
      GEO[("TopoJSON local<br/>comarques · municipis")]
      WEB --- GEO
    end

    WEB -- "REST /api/v1<br/>(TanStack Query)" --> API
    API -- "SSE /consultes/{id}/events" --> WEB
    WEB -- "GET /audio/{id} (MP3)" --> API

    subgraph Servidor["apps/api · FastAPI"]
      API["API hexagonal"]
      DUCK[("DuckDB read_only<br/>data/vida.duckdb")]
      SQLITE[("SQLite<br/>converses")]
      TMP[("Carpeta temporal<br/>Parquet · MP3 · PDF")]
      API --- DUCK
      API --- SQLITE
      API --- TMP
    end

    API -- "HTTPS (clau només aquí)" --> AINA["API Aina · BSC<br/>hackathon-api.applied-intelligence.bsc.es/v1<br/>prelude-9b · alia-40b · whisper-ca · matxa-tts · catdecide-1"]

    OPEN["Dades obertes<br/>Idescat · Dades Obertes Cat · INE"] -. "make ingest (abans de la demo)" .-> DUCK
    API -. "xlsx · csv · pbids" .-> PBI["Power BI Desktop"]
```

**Què queda fora del dibuix expressament:** autenticació, PostgreSQL, Redis, S3, WebRTC, deck.gl, Arrow. Són al full de ruta de producció ([01-vision-y-alcance](01-vision-y-alcance.md#roadmap-posterior)).

## 2. Les tres regles que ho sostenen tot

1. **Contracte primer.** `packages/contracts/openapi.yaml` és la font de veritat. Els tipus del frontend es generen (`make types`) i els models pydantic del backend s'escriuen a partir d'ell. Qualsevol canvi de forma comença aquí.
2. **Les dependències apunten cap endins.** Al backend: adaptadors → aplicació → domini. Al frontend: presentació → estat → serveis. Mai a l'inrevés.
3. **El backend decideix i agrega; el frontend pinta (D26, D58).** L'agent post-SQL (`alia-40b` ràpid) selecciona les visualitzacions coherents (principal + 0–3 alternatives) a partir de la pregunta, l'esquema, els `fets` i una mostra ≤20 files; Python valida columnes i calcula tots els números exactes (`fets`, bins d'histograma, quartils de boxplot, piràmide, LTTB i capes geo Idescat) i envia els `ChartSpec` llestos. El frontend tradueix el `ChartSpec` a ECharts o MapLibre. Pot filtrar, ordenar i recol·locar en local, però mai recalcula un valor. Així la taula, el gràfic, l'Excel i el PDF sempre quadren.

## 3. Backend: hexagonal

```mermaid
flowchart TB
    subgraph IN["Adaptadors d'entrada"]
      HTTP["http/ · routers FastAPI<br/>REST + SSE"]
      CLI["cli/ · typer<br/>make ingest"]
    end

    subgraph CORE["Nucli (no coneix tecnologies)"]
      direction TB
      subgraph APP["application/"]
        UC["Casos d'ús<br/>RespondrePregunta · ExportarDades<br/>GenerarInforme · IngerirDataset<br/>GestionarConverses"]
        CE["canal_events<br/>registre + asyncio.Queue"]
        PORTS{{"ports.py · 11 Protocol"}}
      end
      subgraph DOM["domain/"]
        MOD["models.py"]
        VIS["visualitzacio.py<br/>valida propostes de l'agent → ChartSpec + alternatives"]
        EST["estadistica.py<br/>bins · quartils · piràmide"]
        MOS["mostreig.py · LTTB · top_n"]
        FETS["fets.py · màxim, mínim, variació"]
        GEO["geo.py · codis Idescat · geo.capes"]
      end
    end

    subgraph OUT["Adaptadors de sortida"]
      AINA["aina/<br/>llm · stt · tts · decide · normalitzador"]
      DDB["duckdb/<br/>consulta_dades · cataleg"]
      GUARD["sqlguard/"]
      EXP["export/<br/>xlsx · csv · parquet · pbids"]
      INF["informe/<br/>matplotlib (D61)"]
      FIT["fitxers/"]
      CONV["converses/ · SQLite"]
      FAKE["fakes/ · un per port"]
    end

    BOOT["bootstrap.py<br/>tria real o fake"]

    HTTP --> UC
    CLI --> UC
    UC --> DOM
    UC --> PORTS
    UC --> CE
    AINA -. implementa .-> PORTS
    DDB -. implementa .-> PORTS
    GUARD -. implementa .-> PORTS
    EXP -. implementa .-> PORTS
    INF -. implementa .-> PORTS
    FIT -. implementa .-> PORTS
    CONV -. implementa .-> PORTS
    FAKE -. implementa .-> PORTS
    BOOT --> UC
    BOOT --> OUT
```

## 4. Frontend: capes

```mermaid
flowchart TB
    subgraph P["Presentació · app/ chat/ answer/ composer/ history/ export/ components/ui"]
      LAY["LayoutInici · LayoutConversa"]
      CARD["RespostaCard"]
      CF["chartFactory<br/>ChartSpec → opció ECharts"]
      MAP["MapaCatalunya<br/>MapLibre: coropleta · extrusió · calor · comparativa"]
    end
    subgraph S3D["Escena 3D · orb/"]
      ORB["OrbScene · three.js + GLSL"]
    end
    subgraph ST["Estat · state/"]
      Z["Zustand<br/>orbMachine · conversa en curs · artefactes · preferències"]
      Q["TanStack Query<br/>converses · fonts · informes · salut · frases pont"]
    end
    subgraph SV["Serveis · api/ voice/"]
      CL["client.ts · openapi-fetch<br/>(real o mocks)"]
      SSE["sse.ts · EventSource"]
      VAD["useRecorder · vad-web → WAV 16 kHz"]
      PL["AudioQueue + AnalyserNode"]
    end

    P --> ST
    S3D -- "llegeix estatOrbe i nivellAudio · emet tocarOrbe / alliberarOrbe" --> Z
    Z --> SV
    Q --> CL
    SSE -- "cada esdeveniment = una acció" --> Z
    VAD -- "nivellAudio" --> Z
    PL -- "nivellAudio" --> Z
```

Les dades pugen: els esdeveniments SSE i el nivell d'àudio canvien el store, i la interfície i l'orbe reaccionen sols. Cap component crida `fetch`.

## 5. Recorregut d'una pregunta per veu

```mermaid
sequenceDiagram
    autonumber
    actor U as Usuari
    participant W as Web (store)
    participant A as API (router)
    participant R as RespondrePregunta
    participant M as Aina
    participant D as DuckDB

    U->>W: toca l'orbe
    W->>W: orbe = escoltant · vad-web grava
    W->>A: POST /consultes/veu (WAV)
    A-->>W: 202 {consulta_id, events_url}
    W->>A: GET /consultes/{id}/events (SSE)
    W->>W: orbe = processant · reprodueix frase pont
    A->>R: llança en segon pla
    R->>M: whisper-large-v3-ca (STT)
    R-->>W: event transcripcio
    R-->>W: event estat: pensant
    R->>M: catdecide-1 Fase 2A (cobertura BD + intencio + nomes_explicacio_previa)
    alt dades que requereixen BD (no drecera follow-up)
      R->>M: catdecide-1 Fase 2B (score complexitat_sql: 0 trivial | 1 estàndard | 2 complexa)
      R-->>W: event estat: consultant
      loop agent SQL escalonat (màx. 4 intents: A(nr) 1-shot -> P(r) -> A(r))
        R->>M: A(nr) 1-shot o P(r)/A(r) amb stream + tools (executa_sql, descriu_taula)
        R->>R: GuardaSQL valida (sqlglot)
        R->>D: SELECT (read_only, timeout)
      end
      R->>R: Python: esquema + fets + mostra (<=20 files)
    else drecera follow-up (nomes_explicacio_previa decided=true)
      R->>R: reutilitza fets + mostra del torn anterior
    end
    R-->>W: event estat: dibuixant
    R->>M: alia-40b (nr) 1 crida JSON (text_resposta + explicacio + frases_veu + visualitzacions)
    R->>R: Python: valida columnes + estadistica/mostreig/geo -> ChartSpec
    par entrega visual i veu en paral·lel
      R-->>W: event resultat (Resposta completa)
      W->>W: layout = conversa · orbe a l'esquerra · pinta la card
    and si resposta_veu=true (Semaphore(2))
      R->>R: normalitzador (sense Markdown, dates/números/%)
      R->>M: matxa-tts-ca frase a frase (MP3)
      R-->>W: event audio (ordre 1..n)
    end
    R-->>W: event fi
    W->>W: orbe = parlant fins a buidar la cua → repos
```

## 6. Màquina d'estats de l'orbe (D47)

```mermaid
stateDiagram-v2
    [*] --> repos
    repos --> pressionat_deformat: pointerdown sobre l'orbe
    pressionat_deformat --> escoltant: pointerup (veu activa)
    pressionat_deformat --> repos: pointerup (veu desactivada) / retorn elàstic
    escoltant --> processant: vad-web detecta 1,2 s de silenci o segon toc
    escoltant --> repos: cancel·lar (Esc)
    repos --> processant: pregunta per text
    processant --> pensant: event estat = pensant
    pensant --> transicio_al_xat: resultat de la primera pregunta (LayoutInici → LayoutConversa)
    pensant --> parlant: resultat + primer event audio (no és la primera)
    pensant --> repos: resultat sense veu (no és la primera)
    transicio_al_xat --> parlant: fi de l'animació + àudio pendent
    transicio_al_xat --> repos: fi de l'animació sense veu
    parlant --> repos: cua d'àudio buida i esdeveniment fi
    processant --> error: esdeveniment error
    pensant --> error: esdeveniment error
    error --> repos: 3 s o toc
```

| Estat | Ho provoca | Què fa l'orbe |
| --- | --- | --- |
| `repos` | arrencada, fi de resposta, fi d'error | respira a poc a poc, groc pastel |
| `pressionat_deformat` | `pointerdown` sobre l'orbe (raycasting) | s'enfonsa al punt tocat (gaussiana angular, conserva el volum) i torna amb un rebot esmorteït |
| `escoltant` | `pointerup` amb la veu activa | es deforma amb `nivellAudio` del micro |
| `processant` | àudio o text enviat, POST acceptat | gira; text de càrrega segons `event estat` (`transcrivint`) |
| `pensant` | `event estat: pensant` (i `consultant`, `dibuixant`) | pols lent, canvia de to segons la fase |
| `transicio_al_xat` | primer `resultat` de la conversa | Motion el porta del centre a l'esquerra (< 600 ms) |
| `parlant` | primer `event audio` | batega amb l'`AnalyserNode` de la cua d'àudio |
| `error` | `event error` | to rogenc suau + missatge; torna a `repos` al cap de 3 s o amb un toc |

- La deformació tàctil (D46) és un efecte del shader: l'estat `pressionat_deformat` el dispara, però el retorn elàstic es continua animant encara que l'orbe ja hagi passat a `escoltant`.
- `orb/` emet accions al store (`tocarOrbe(punt)`, `alliberarOrbe()`); ja no és només lectura.
- Abans de les 8:00 (MVP) n'hi ha prou amb els estats sense la deformació: `pressionat_deformat` dura el que dura el toc i no deforma (D51).

## 7. Persistència

| Què | On | Vida |
| --- | --- | --- |
| Dades obertes | `data/vida.duckdb` (només lectura en temps d'execució) | Es regenera amb `make ingest` |
| Converses i respostes | SQLite `data/vida_converses.sqlite` | Fins a `DELETE /converses` |
| `Resultat` de cada consulta | Parquet a la carpeta temporal | Sessió del servidor; el reutilitzen export, informe i repreguntes |
| MP3 i PDF | Carpeta temporal, IDs aleatoris | Sessió del servidor |
| Preferències de UI | `localStorage` (veu activada, mida de font) | Navegador |
