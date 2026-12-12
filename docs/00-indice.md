# VIDA · Documentación

Documentación única del proyecto. Las reglas para personas e IA están en `/AGENTS.md`.

**Orden de autoridad si algo no cuadra:** `packages/contracts/openapi.yaml` > `docs/decisiones.md` > el resto de `docs/`.

| Doc | Para qué | Quién lo lee sí o sí |
| --- | --- | --- |
| [01 · Visión y alcance](01-vision-y-alcance.md) | Qué hace la v1 (Must/Should/Could/Won't) y qué queda fuera | Todos |
| [02 · Arquitectura](02-arquitectura.md) | Diagramas: contexto, hexagonal, capas del frontend, secuencia, orbe, persistencia | Todos |
| [03 · Backend](03-backend.md) | Capas, 11 puertos, casos de uso, dominio, carpetas, dependencias, `.env` | Gerard, Aimé, Enric (guarda y ficheros) |
| [04 · Frontend](04-frontend.md) | Capas, Zustand vs TanStack Query, stack, carpetas, recorrido, `.env` | Jose, Enric |
| [05 · Contrato API](05-contrato-api.md) | Endpoints, SSE, `Resposta`, errores, cómo cambiar el contrato | Todos |
| [06 · Visualización](06-visualizacion.md) | Selección visual por agente + validación/ensamblado Python, catálogo de 16 tipos, mapas y modos | Gerard, Aimé, Jose |
| [07 · Datos e ingesta](07-datos-e-ingesta.md) | Fuentes, pipeline, catálogo YAML con cobertura, batería de pruebas | Aimé, Gerard |
| [08 · IA y agente](08-ia-y-agente.md) | Pipeline agéntico definitivo (2A/2B, escalado SQL, post-SQL JSON, voz) y prompts | Gerard, Aimé, Enric |
| [09 · Seguridad](09-seguridad.md) | Guarda SQL y resto de medidas; demo para el pitch | Enric, Aimé |
| [10 · Flujo de trabajo](10-flujo-de-trabajo.md) | IA y editores, ramas por fase, make | Todos |
| [11 · Plan de implementación](11-plan-de-implementacion.md) | 16 partes, corte del MVP, fases e integraciones | Todos |
| [12 · Tareas por persona](12-tareas-por-persona.md) | **Propiedad de ficheros** y tareas de cada uno, en orden | Todos |
| [13 · Referencia de la API de Aina](13-referencia-api-aina.md) | Endpoints, parámetros y ejemplos de los 6 modelos | Gerard, Enric |
| [16 · Niveles y granularidad](16-niveles-y-granularidad.md) | Preguntar qué niveles (territorio, sexo, edad) quiere ver el usuario y responder con una vista por nivel (D62) | Todos |
| [17 · Validación del pipeline](17-validacion-pipeline.md) | Sistema de validación no determinista (6 técnicas, 3 niveles, banco `E01`–`E30`, metamórficos `M01`–`M05`, oráculos `INV-01`–`INV-10` y trazas JSONL) | Gerard, Aimé |
| [18 · Cuestionario de cliente objetivo](18-cuestionario-cliente-objetivo.md) | Definir para quién es VIDA antes del rediseño de la UI (A21 → J15, E14) | Todos |
| [19 · Pruebas de punta a punta](19-proves-e2e.md) | Informe de G13: puntos fuertes y flojos, velocidad, calidad y preguntas de la demo (lo escribe Gerard) | Todos |
| [20 · Pruebas E2E experimentales](20-proves-e2e-experimentals.md) | Mejoras experimentales de Gerard sobre G13: comparativa A/B, latencias y regresiones R1–R6 | Todos |
| [21 · Datos del INE](21-datos-ine.md) | Investigación de A19: qué datos del INE y del SEPE sirven para el ámbito Espanya y cómo ingerirlos | Aimé |
| [22 · Datos disponibles](22-datos-disponibles.md) | Qué datos hay (temas, ámbitos, niveles, años), qué no hay y preguntas probadas con Aina: para acotar las preguntas de la demo | Todos |
| [23 · Modo comprobador](23-modo-comprobador.md) | Modo comprobador: comprobar con datos una afirmación del usuario; diseño, plan y resultados (A25–A31 ✅, Aimé, D65) | Todos |
| [24 · Guion de la demo](24-guio-demo.md) | Pitch de 3 minutos paso a paso: quién habla, frases exactas, plan B, preguntas de reserva y qué no preguntar (A12) | Todos |
| [24 · Validación del comprobador](24-validacion-comprobador.md) | Sistema de validación no determinista del modo comprobador (6 técnicas, 3 niveles, banco `C01`–`C30`, metamórficos `MC01`–`MC06`, oráculos `INV-C01`–`INV-C12`, Nivel 0 `N0-C01`–`N0-C12` y trazas JSONL) | Aimé, Gerard |
| [25 · Informe de validación del comprobador](25-proves-comprovador.md) | Resultados reales (Nivel 0 + Nivel 2: 39 subcasos, `pass^3`, `MC01`–`MC06`, voz E2E, juez `JC1`–`JC4`), fallos `FC01`–`FC10` con `[PETICIÓ]` y comparativa A/B | Aimé, Gerard |
| [Decisiones](decisiones.md) | D01–D62 y pendientes | Todos |

## Esquema en una imagen

```mermaid
flowchart LR
    subgraph WEB["apps/web · React 19"]
      direction TB
      PRES["Presentación<br/>shadcn · ECharts · MapLibre · TanStack Table"]
      ORB["Orbe three.js"]
      STATE["Estado<br/>Zustand · TanStack Query"]
      SERV["Servicios<br/>openapi-fetch · EventSource · vad-web"]
      PRES --> STATE
      ORB --> STATE
      STATE --> SERV
    end

    CONTRACT[["packages/contracts<br/>openapi.yaml + fixtures"]]

    subgraph API["apps/api · FastAPI hexagonal"]
      direction TB
      IN["Entrada<br/>REST + SSE · CLI"]
      APP["Aplicación<br/>casos de uso · 11 puertos"]
      DOM["Dominio<br/>ChartSpec (validador/ensamblador) · estadística · LTTB · fets"]
      OUT["Salida<br/>Aina · DuckDB · sqlglot · export · PDF · SQLite · ficheros"]
      IN --> APP --> DOM
      OUT -. implementa .-> APP
    end

    SERV <-->|"POST 202 + SSE"| IN
    CONTRACT -. tipos generados .-> SERV
    CONTRACT -. modelos pydantic .-> IN
```
