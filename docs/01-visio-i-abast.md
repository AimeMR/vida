# 01 · Visió i abast

## Què és VIDA (Visualització Intel·ligent de Dades Analítiques)

Un assistent que s'utilitza sobretot amb la veu, en català, per preguntar a dades obertes de Catalunya (repte 4 d'AinaHack 2026). L'usuari pregunta i VIDA respon amb:

- text (Markdown limitat) i veu,
- un gràfic recomanat i 0–3 alternatives,
- la taula de resultats,
- la consulta en paraules i en SQL,
- la font,
- descàrrega en Excel, CSV o Parquet, connexió amb Power BI i informe en PDF.

Pantalla d'inici: un orbe 3D. Amb la primera resposta, l'orbe se'n va a l'esquerra i el centre passa a ser la conversa.

## Abast de la v1 (hackató)

La demo de 24 h ha de ser tan bonica i funcional com sigui possible. **L'MVP ha de ser a `main` a les 8:00 del 12 de desembre com a molt tard (D51).** El que no és MVP només es comença quan l'MVP d'aquella persona està integrat.

| Bloc | MVP (abans de les 8:00) | Després de l'MVP |
| --- | --- | --- |
| Preguntes | Text i veu (push-to-talk + vad-web), resposta per SSE | — |
| Veu | whisper, matxa per frases, cua d'àudio | Frases pont, «Torna-ho a dir» |
| Orbe | three.js amb els 8 estats (D47) i la transició a l'esquerra | Deformació tàctil gaussiana (D46) |
| Resposta | Text, taula (fins a 2.000 files), consulta en paraules i SQL, font | — |
| Estats especials | Missatge + 4 preguntes genèriques (D49) | — |
| Gràfics | Selecció coherent per l'agent (`alia-40b` ràpid) + validació/assemblatge `ChartSpec` en Python (D58); plantilles MVP (`barres`, `linia`, `kpi`, `taula`, `piramide`, `histograma`, `mapa`) | Els 9 tipus restants del catàleg de 16 |
| Mapes | Coropleta i extrusió 3D | Calor i comparativa |
| Sortides | Excel d'una resposta (D52) | Power BI (URL CSV, `.pbids`), Excel de la conversa, Parquet, PNG/SVG |
| Informe | **PDF activat manualment des de la card (requisit mínim, D52, D59)** | — (fora del router de veu/respostes, D59) |
| Historial | Desar converses | Llistar, cercar, esborrar |
| Seguretat | Guarda SQL, només lectura, rate limit | Pàgina de consultes bloquejades per al pitch |
| Mode comprovador | — | **Fet a i4** (`docs/23`, D65): comprova amb dades una afirmació de l'usuari («Barcelona té 2 milions d'habitants») i dona un veredicte decidit en Python |
| Àmbit | Catalunya (municipi, comarca, província) | **Espanya a i4** (`docs/21`, `docs/22`): població per municipi i renda per província i comunitat, de l'INE |
| Accessibilitat | Sense requisits formals (D50) | — |

**Fora de la v1:** usuaris i login, pujada de fitxers, WebRTC. (El tema fosc entra amb el redisseny, D63.)

## Roadmap posterior

El que queda fora de la v1, i per què: autenticació (Auth.js o Keycloak) · PostgreSQL amb pg_trgm + unaccent · Redis · S3/MinIO · Arrow IPC o DuckDB-Wasm · LiveKit/WebRTC per a conversa contínua · deck.gl per a milions de punts · sandbox si algun dia s'executa Python generat.

## Restriccions

- 24 h, 4 persones en parelles (frontend: Jose i Enric; backend: Gerard i Aimé; l'Aimé integra).
- La wifi de la sala no és fiable: la demo funciona sense xarxa excepte les crides a Aina (TopoJSON local, fonts locals, el mapa base de l'ICGC és opcional).
- Base 15.5: res de marques de tercers a la UI.
- Llicència Apache-2.0.
- Sense tests (decisió de l'equip). La verificació és `make check` + recorregut manual amb fakes i mocks.
