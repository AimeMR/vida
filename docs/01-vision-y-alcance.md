# 01 · Visión y alcance

## Qué es VIDA (Visualització Intel·ligent de Dades Analítiques)

Un asistente que se usa sobre todo con la voz, en catalán, para preguntar a datos abiertos de Cataluña (reto 4 de AinaHack 2026). El usuario pregunta y VIDA responde con:

- texto (Markdown limitado) y voz,
- un gráfico recomendado y 0–3 alternativas,
- la tabla de resultados,
- la consulta en palabras y en SQL,
- la fuente,
- descarga en Excel, CSV o Parquet, conexión con Power BI e informe en PDF.

Pantalla de inicio: un orbe 3D. Con la primera respuesta, el orbe se va a la izquierda y el centro pasa a ser la conversación.

## Alcance de la v1 (hackathon)

La demo de 24 h tiene que ser lo más bonita y funcional posible. **El MVP tiene que estar en `main` a las 8:00 del 12 de diciembre como muy tarde (D51).** Lo que no es MVP solo se empieza cuando el MVP de esa persona está integrado.

| Bloque | MVP (antes de las 8:00) | Después del MVP |
| --- | --- | --- |
| Preguntas | Texto y voz (push-to-talk + vad-web), respuesta por SSE | — |
| Voz | whisper, matxa por frases, cola de audio | Frases puente, «Torna-ho a dir» |
| Orbe | three.js con los 8 estados (D47) y la transición a la izquierda | Deformación táctil gaussiana (D46) |
| Respuesta | Texto, tabla (hasta 2.000 filas), consulta en palabras y SQL, fuente | — |
| Estados especiales | Mensaje + 4 preguntas genéricas (D49) | — |
| Gráficos | Selección coherente por el agente (`alia-40b` rápido) + validación/ensamblado `ChartSpec` en Python (D58); plantillas MVP (`barres`, `linia`, `kpi`, `taula`, `piramide`, `histograma`, `mapa`) | Los 9 tipos restantes del catálogo de 16 |
| Mapas | Coropleta y extrusión 3D | Calor y comparativa |
| Salidas | Excel de una respuesta (D52) | Power BI (URL CSV, `.pbids`), Excel de la conversación, Parquet, PNG/SVG |
| Informe | **PDF activado manualmente desde la card (requisito mínimo, D52, D59)** | — (fuera del router de voz/respuestas, D59) |
| Historial | Guardar conversaciones | Listar, buscar, borrar |
| Seguridad | Guarda SQL, solo lectura, rate limit | Página de consultas bloqueadas para el pitch |
| Modo comprobador | — | **Hecho en i4** (`docs/23`, D65): comprueba con datos una afirmación del usuario («Barcelona té 2 milions d'habitants») y da un veredicto decidido en Python |
| Ámbito | Catalunya (municipio, comarca, provincia) | **España en i4** (`docs/21`, `docs/22`): población por municipio y renta por provincia y comunidad, del INE |
| Accesibilidad | Sin requisitos formales (D50) | — |

**Fuera de la v1:** usuarios y login, subida de ficheros, WebRTC. (El tema oscuro entra con el rediseño, D63.)

## Roadmap posterior

Lo que se queda fuera de la v1, y por qué: autenticación (Auth.js o Keycloak) · PostgreSQL con pg_trgm + unaccent · Redis · S3/MinIO · Arrow IPC o DuckDB-Wasm · LiveKit/WebRTC para conversación continua · deck.gl para millones de puntos · sandbox si algún día se ejecuta Python generado.

## Restricciones

- 24 h, 4 personas en parejas (frontend: Jose y Enric; backend: Gerard y Aimé; Aimé integra).
- La wifi de la sala no es fiable: la demo funciona sin red salvo las llamadas a Aina (TopoJSON local, fuentes locales, el mapa base del ICGC es opcional).
- Base 15.5: nada de marcas de terceros en la UI.
- Licencia Apache-2.0.
- Sin tests (decisión del equipo). La verificación es `make check` + recorrido manual con fakes y mocks.
