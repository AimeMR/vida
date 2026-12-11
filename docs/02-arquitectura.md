# 02 · Arquitectura

Visión de conjunto. El detalle de cada lado está en [03-backend](03-backend.md) y [04-frontend](04-frontend.md); el formato de los datos, en [05-contrato-api](05-contrato-api.md).

## 1. Contexto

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

    API -- "HTTPS (clave solo aquí)" --> AINA["API Aina · BSC<br/>hackathon-api.applied-intelligence.bsc.es/v1<br/>prelude-9b · alia-40b · whisper-ca · matxa-tts · catdecide-1"]

    OPEN["Dades obertes<br/>Idescat · Dades Obertes Cat"] -. "make ingest (antes de la demo)" .-> DUCK
    API -. "xlsx · csv · pbids" .-> PBI["Power BI Desktop"]
```

**Qué está fuera del dibujo a propósito:** autenticación, PostgreSQL, Redis, S3, WebRTC, deck.gl, Arrow. Están en el roadmap de producción ([01-vision-y-alcance](01-vision-y-alcance.md#roadmap-posterior)).

## 2. Las tres reglas que sostienen todo

1. **Contrato primero.** `packages/contracts/openapi.yaml` es la fuente de verdad. Los tipos del frontend se generan (`make types`) y los modelos pydantic del backend se escriben a partir de él. Cualquier cambio de forma empieza ahí.
2. **Las dependencias apuntan hacia dentro.** En el backend: adaptadores → aplicación → dominio. En el frontend: presentación → estado → servicios. Nunca al revés.
3. **El backend decide y agrega; el frontend pinta (D26, D58).** El agente post-SQL (`alia-40b` rápido) selecciona las visualizaciones coherentes (principal + 0–3 alternativas) a partir de la pregunta, el esquema, los `fets` y una muestra ≤20 filas; Python valida columnas y calcula todos los números exactos (`fets`, bins de histograma, cuartiles de boxplot, pirámide, LTTB y capas geo Idescat) y envía los `ChartSpec` listos. El frontend traduce el `ChartSpec` a ECharts o MapLibre. Puede filtrar, ordenar y recolocar en local, pero nunca recalcula un valor. Así la tabla, el gráfico, el Excel y el PDF siempre cuadran.

## 3. Backend: hexagonal

```mermaid
flowchart TB
    subgraph IN["Adaptadores de entrada"]
      HTTP["http/ · routers FastAPI<br/>REST + SSE"]
      CLI["cli/ · typer<br/>make ingest"]
    end

    subgraph CORE["Núcleo (no conoce tecnologías)"]
      direction TB
      subgraph APP["application/"]
        UC["Casos de uso<br/>RespondrePregunta · ExportarDades<br/>GenerarInforme · IngerirDataset<br/>GestionarConverses"]
        CE["canal_events<br/>registro + asyncio.Queue"]
        PORTS{{"ports.py · 11 Protocol"}}
      end
      subgraph DOM["domain/"]
        MOD["models.py"]
        VIS["visualitzacio.py<br/>valida propuestas del agente → ChartSpec + alternativas"]
        EST["estadistica.py<br/>bins · cuartiles · pirámide"]
        MOS["mostreig.py · LTTB · top_n"]
        FETS["fets.py · máximo, mínimo, variación"]
        GEO["geo.py · códigos Idescat · geo.capes"]
      end
    end

    subgraph OUT["Adaptadores de salida"]
      AINA["aina/<br/>llm · stt · tts · decide · normalitzador"]
      DDB["duckdb/<br/>consulta_dades · cataleg"]
      GUARD["sqlguard/"]
      EXP["export/<br/>xlsx · csv · parquet · pbids"]
      INF["informe/<br/>Jinja2 · WeasyPrint · matplotlib"]
      FIT["fitxers/"]
      CONV["converses/ · SQLite"]
      FAKE["fakes/ · uno por puerto"]
    end

    BOOT["bootstrap.py<br/>elige real o fake"]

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

## 4. Frontend: capas

```mermaid
flowchart TB
    subgraph P["Presentación · app/ chat/ answer/ composer/ history/ export/ components/ui"]
      LAY["LayoutInici · LayoutConversa"]
      CARD["RespostaCard"]
      CF["chartFactory<br/>ChartSpec → opción ECharts"]
      MAP["MapaCatalunya<br/>MapLibre: coropleta · extrusió · calor · comparativa"]
    end
    subgraph S3D["Escena 3D · orb/"]
      ORB["OrbScene · three.js + GLSL"]
    end
    subgraph ST["Estado · state/"]
      Z["Zustand<br/>orbMachine · conversa en curs · artefactes · preferències"]
      Q["TanStack Query<br/>converses · fonts · informes · salut · frases pont"]
    end
    subgraph SV["Servicios · api/ voice/"]
      CL["client.ts · openapi-fetch<br/>(real o mocks)"]
      SSE["sse.ts · EventSource"]
      VAD["useRecorder · vad-web → WAV 16 kHz"]
      PL["AudioQueue + AnalyserNode"]
    end

    P --> ST
    S3D -- "lee estatOrbe y nivellAudio · emite tocarOrbe / alliberarOrbe" --> Z
    Z --> SV
    Q --> CL
    SSE -- "cada evento = una acción" --> Z
    VAD -- "nivellAudio" --> Z
    PL -- "nivellAudio" --> Z
```

Los datos suben: los eventos SSE y el nivel de audio cambian el store, y la interfaz y el orbe reaccionan solos. Ningún componente llama a `fetch`.

## 5. Recorrido de una pregunta por voz

```mermaid
sequenceDiagram
    autonumber
    actor U as Usuari
    participant W as Web (store)
    participant A as API (router)
    participant R as RespondrePregunta
    participant M as Aina
    participant D as DuckDB

    U->>W: toca el orbe
    W->>W: orbe = escoltant · vad-web graba
    W->>A: POST /consultes/veu (WAV)
    A-->>W: 202 {consulta_id, events_url}
    W->>A: GET /consultes/{id}/events (SSE)
    W->>W: orbe = processant · reproduce frase puente
    A->>R: lanza en segundo plano
    R->>M: whisper-large-v3-ca (STT)
    R-->>W: event transcripcio
    R-->>W: event estat: pensant
    R->>M: catdecide-1 Fase 2A (cobertura BD + intencio + nomes_explicacio_previa)
    alt dades que requereixen BD (no atajo follow-up)
      R->>M: catdecide-1 Fase 2B (score complexitat_sql: 0 trivial | 1 estàndard | 2 complexa)
      R-->>W: event estat: consultant
      loop agent SQL escalonat (màx. 4 intents: A(nr) 1-shot -> P(r) -> A(r))
        R->>M: A(nr) 1-shot o P(r)/A(r) amb stream + tools (executa_sql, descriu_taula)
        R->>R: GuardaSQL valida (sqlglot)
        R->>D: SELECT (read_only, timeout)
      end
      R->>R: Python: esquema + fets + mostra (<=20 files)
    else atajo follow-up (nomes_explicacio_previa decided=true)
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
    W->>W: orbe = parlant fins buidar la cua → repos
```

## 6. Máquina de estados del orbe (D47)

```mermaid
stateDiagram-v2
    [*] --> repos
    repos --> pressionat_deformat: pointerdown sobre el orbe
    pressionat_deformat --> escoltant: pointerup (voz activa)
    pressionat_deformat --> repos: pointerup (voz desactivada) / retorno elástico
    escoltant --> processant: vad-web detecta 1,2 s de silencio o segundo toque
    escoltant --> repos: cancelar (Esc)
    repos --> processant: pregunta por texto
    processant --> pensant: event estat = pensant
    pensant --> transicio_al_xat: resultat de la primera pregunta (LayoutInici → LayoutConversa)
    pensant --> parlant: resultat + primer event audio (no es la primera)
    pensant --> repos: resultat sin voz (no es la primera)
    transicio_al_xat --> parlant: fin de la animación + audio pendiente
    transicio_al_xat --> repos: fin de la animación sin voz
    parlant --> repos: cola de audio vacía y evento fi
    processant --> error: evento error
    pensant --> error: evento error
    error --> repos: 3 s o toque
```

| Estado | Lo provoca | Qué hace el orbe |
| --- | --- | --- |
| `repos` | arranque, fin de respuesta, fin de error | respira despacio, amarillo pastel |
| `pressionat_deformat` | `pointerdown` sobre el orbe (raycasting) | se hunde en el punto tocado (gaussiana angular, conserva volumen) y vuelve con un rebote amortiguado |
| `escoltant` | `pointerup` con la voz activa | se deforma con `nivellAudio` del micro |
| `processant` | audio o texto enviado, POST aceptado | gira; texto de carga según `event estat` (`transcrivint`) |
| `pensant` | `event estat: pensant` (y `consultant`, `dibuixant`) | pulso lento, cambia de tono según la fase |
| `transicio_al_xat` | primer `resultat` de la conversación | Motion lo lleva del centro a la izquierda (< 600 ms) |
| `parlant` | primer `event audio` | late con el `AnalyserNode` de la cola de audio |
| `error` | `event error` | tono rojizo suave + mensaje; vuelve a `repos` tras 3 s o un toque |

- La deformación táctil (D46) es un efecto del shader: el estado `pressionat_deformat` lo dispara, pero el retorno elástico se sigue animando aunque el orbe ya haya pasado a `escoltant`.
- `orb/` emite acciones al store (`tocarOrbe(punt)`, `alliberarOrbe()`); ya no es solo lectura.
- Antes de las 8:00 (MVP) basta con los estados sin la deformación: `pressionat_deformat` dura lo que el toque y no deforma (D51).

## 7. Persistencia

| Qué | Dónde | Vida |
| --- | --- | --- |
| Datos abiertos | `data/vida.duckdb` (solo lectura en runtime) | Se regenera con `make ingest` |
| Conversaciones y respuestas | SQLite `data/vida_converses.sqlite` | Hasta `DELETE /converses` |
| `Resultat` de cada consulta | Parquet en la carpeta temporal | Sesión del servidor; lo reutilizan export, informe y repreguntas |
| MP3 y PDF | Carpeta temporal, IDs aleatorios | Sesión del servidor |
| Preferencias de UI | `localStorage` (voz activada, tamaño de fuente) | Navegador |
