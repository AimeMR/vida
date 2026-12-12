# VIDA · Documentació

Documentació única del projecte. Les regles per a persones i IA són a `/AGENTS.md`.

**Ordre d'autoritat si alguna cosa no quadra:** `packages/contracts/openapi.yaml` > `docs/decisions.md` > la resta de `docs/`.

| Doc | Per a què | Qui el llegeix sí o sí |
| --- | --- | --- |
| [01 · Visió i abast](01-visio-i-abast.md) | Què fa la v1 (Must/Should/Could/Won't) i què queda fora | Tots |
| [02 · Arquitectura](02-arquitectura.md) | Diagrames: context, hexagonal, capes del frontend, seqüència, orbe, persistència | Tots |
| [03 · Backend](03-backend.md) | Capes, 11 ports, casos d'ús, domini, carpetes, dependències, `.env` | Gerard, Aimé, Enric (guarda i fitxers) |
| [04 · Frontend](04-frontend.md) | Capes, Zustand vs TanStack Query, stack, carpetes, recorregut, `.env` | Jose, Enric |
| [05 · Contracte API](05-contracte-api.md) | Endpoints, SSE, `Resposta`, errors, com canviar el contracte | Tots |
| [06 · Visualització](06-visualitzacio.md) | Selecció visual per agent + validació/assemblatge Python, catàleg de 16 tipus, mapes i modes | Gerard, Aimé, Jose |
| [07 · Dades i ingesta](07-dades-i-ingesta.md) | Fonts, pipeline, catàleg YAML amb cobertura, bateria de proves | Aimé, Gerard |
| [08 · IA i agent](08-ia-i-agent.md) | Pipeline agèntic definitiu (2A/2B, escalat SQL, post-SQL JSON, veu) i prompts | Gerard, Aimé, Enric |
| [09 · Seguretat](09-seguretat.md) | Guarda SQL i resta de mesures; demo per al pitch | Enric, Aimé |
| [10 · Flux de treball](10-flux-de-treball.md) | IA i editors, branques per fase, make | Tots |
| [11 · Pla d'implementació](11-pla-implementacio.md) | 16 parts, tall de l'MVP, fases i integracions | Tots |
| [12 · Tasques per persona](12-tasques-per-persona.md) | **Propietat de fitxers** i tasques de cadascú, en ordre | Tots |
| [13 · Referència de l'API d'Aina](13-referencia-api-aina.md) | Endpoints, paràmetres i exemples dels 6 models | Gerard, Enric |
| [16 · Nivells i granularitat](16-nivells-i-granularitat.md) | Preguntar quins nivells (territori, sexe, edat) vol veure l'usuari i respondre amb una vista per nivell (D62) | Tots |
| [17 · Validació del pipeline](17-validacio-pipeline.md) | Sistema de validació no determinista (6 tècniques, 3 nivells, banc `E01`–`E30`, metamòrfics `M01`–`M05`, oracles `INV-01`–`INV-10` i traces JSONL) | Gerard, Aimé |
| [18 · Qüestionari de client objectiu](18-questionari-client-objectiu.md) | Definir per a qui és VIDA abans del redisseny de la UI (A21 → J15, E14) | Tots |
| [19 · Proves de punta a punta](19-proves-e2e.md) | Informe de G13: punts forts i febles, velocitat, qualitat i preguntes de la demo (l'escriu en Gerard) | Tots |
| [20 · Proves E2E experimentals](20-proves-e2e-experimentals.md) | Millores experimentals d'en Gerard sobre G13: comparativa A/B, latències i regressions R1–R6 | Tots |
| [21 · Dades de l'INE](21-dades-ine.md) | Recerca d'A19: quines dades de l'INE i del SEPE serveixen per a l'àmbit Espanya i com ingerir-les | Aimé |
| [22 · Dades disponibles](22-dades-disponibles.md) | Quines dades hi ha (temes, àmbits, nivells, anys), què no hi ha i preguntes provades amb Aina: per acotar les preguntes de la demo | Tots |
| [23 · Mode comprovador](23-mode-comprovador.md) | Mode comprovador: comprovar amb dades una afirmació de l'usuari; disseny, pla i resultats (A25–A31 ✅, Aimé, D65) | Tots |
| [24 · Guió de la demo](24-guio-demo.md) | Pitch de 3 minuts pas a pas: qui parla, frases exactes, pla B, preguntes de reserva i què no preguntar (A12) | Tots |
| [24 · Validació del comprovador](24-validacio-comprovador.md) | Sistema de validació no determinista del mode comprovador (6 tècniques, 3 nivells, banc `C01`–`C30`, metamòrfics `MC01`–`MC06`, oracles `INV-C01`–`INV-C12`, Nivell 0 `N0-C01`–`N0-C12` i traces JSONL) | Aimé, Gerard |
| [25 · Informe de validació del comprovador](25-proves-comprovador.md) | Resultats reals (Nivell 0 + Nivell 2: 39 subcasos, `pass^3`, `MC01`–`MC06`, veu E2E, jutge `JC1`–`JC4`), fallades `FC01`–`FC10` amb `[PETICIÓ]` i comparativa A/B | Aimé, Gerard |
| [26 · Casos d'ús i públic objectiu](26-casos-us.md) | Públic objectiu, problemes resolts, casos provats amb Aina real i extensions futures | Tots |
| [Decisions](decisions.md) | D01–D65 i pendents | Tots |

## Esquema en una imatge

```mermaid
flowchart LR
    subgraph WEB["apps/web · React 19"]
      direction TB
      PRES["Presentació<br/>shadcn · ECharts · MapLibre · TanStack Table"]
      ORB["Orbe three.js"]
      STATE["Estat<br/>Zustand · TanStack Query"]
      SERV["Serveis<br/>openapi-fetch · EventSource · vad-web"]
      PRES --> STATE
      ORB --> STATE
      STATE --> SERV
    end

    CONTRACT[["packages/contracts<br/>openapi.yaml + fixtures"]]

    subgraph API["apps/api · FastAPI hexagonal"]
      direction TB
      IN["Entrada<br/>REST + SSE · CLI"]
      APP["Aplicació<br/>casos d'ús · 11 ports"]
      DOM["Domini<br/>ChartSpec (validador/assemblador) · estadística · LTTB · fets"]
      OUT["Sortida<br/>Aina · DuckDB · sqlglot · export · PDF · SQLite · fitxers"]
      IN --> APP --> DOM
      OUT -. implementa .-> APP
    end

    SERV <-->|"POST 202 + SSE"| IN
    CONTRACT -. tipus generats .-> SERV
    CONTRACT -. models pydantic .-> IN
```
