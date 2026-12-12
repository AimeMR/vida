# VIDA · Visualització Intel·ligent de Dades Analítiques

**Assistent de veu en català per consultar, verificar i exportar dades obertes de Catalunya (i d'Espanya) a l'instant.**

AinaHack 2026 · Repte 4 · Equip 6: Aimé, Gerard, Jose i Enric.

---

## Què és VIDA

VIDA permet que qualsevol persona, sense saber res de dades, faci una pregunta en veu alta o per escrit, en català, i rebi una resposta clara, verificable i descarregable:

> «Quina era la població de Barcelona el 2023?»
> → *Barcelona tenia 1.660.122 habitants el 2023.* (en veu, amb la xifra, el gràfic i la font oficial)

També serveix per contrastar la desinformació. Si algú afirma una dada, VIDA la comprova amb dades oficials:

> «Barcelona té 2 milions d'habitants»
> → **No és correcte.** Barcelona té 1.713.247 habitants (2025), un 16,7 % menys del que s'afirma.

Funciona amb els models d'[Aina](https://projecteaina.cat/) del BSC: entendre la veu, detectar la intenció, generar la consulta SQL, triar el gràfic i respondre en veu. **El model de llenguatge mai no inventa números:** les xifres les calcula el backend amb SQL sobre les dades oficials, i el model només les redacta.

## Funcionalitats

| | |
| --- | --- |
| 🎙️ **Veu i text** | Preguntes per veu (prem per parlar) o per escrit. Resposta escrita i parlada, frase a frase, amb un orbe animat que mostra si escolta, pensa o parla |
| 📊 **Gràfics i mapes** | El sistema proposa el gràfic més adequat i fins a 3 alternatives (barres, línia, KPI, piràmide, histograma, mapa…). Mapa 3D de Catalunya per comarques i municipis, i d'Espanya per províncies i comunitats |
| 🔎 **Verificable** | Cada resposta mostra la taula de resultats, la consulta explicada en paraules i en SQL, i les fonts oficials amb la data |
| ✅ **Mode comprovador** | Comprova una afirmació («Madrid té el doble d'habitants que Barcelona») i dona un veredicte: *És correcte*, *És aproximat*, *No és correcte* o *No ho puc comprovar*. El veredicte el decideix el codi, no el model |
| 🧭 **Nivells territorials** | La mateixa dada per municipi, comarca, província, Catalunya o Espanya, amb pestanyes per canviar de nivell |
| 💬 **Conversa** | Preguntes encadenades («I el 2023?»), aclariments quan la pregunta és ambigua i historial de converses |
| 📥 **Exportació** | Excel, CSV i Parquet de cada resposta, imatge PNG/SVG del gràfic, connexió amb Power BI i **informe PDF** de tota la conversa |
| 🛡️ **Seguretat** | Només consultes de lectura validades; els intents d'atac («fes DROP TABLE…») es bloquegen i es registren |
| 🌗 **Interfície** | Tema clar i fosc, disseny d'escriptori, textos en català planer |

## Com funciona

```mermaid
flowchart LR
    U([Pregunta<br/>veu o text]) --> STT["whisper-large-v3-ca<br/>veu → text"]
    STT --> T["catdecide-1<br/>intenció i abast"]
    T -->|dades| SQL["prelude-9b / alia-40b<br/>agent SQL escalonat"]
    T -->|afirmació| C["Mode comprovador<br/>extracció + SQL + veredicte"]
    T -->|fora d'abast · ambigua| A["Resposta guiada<br/>i suggeriments"]
    SQL --> G["Guarda SQL<br/>DuckDB només lectura"]
    C --> G
    G --> P["Python<br/>fets, gràfics, mapes"]
    P --> S["alia-40b<br/>redacció a partir dels fets"]
    S --> R([Resposta<br/>text · gràfic · taula · fonts])
    S --> TTS["matxa-tts-ca<br/>text → veu"]
```

1. **Entrada:** la veu es transcriu amb `whisper-large-v3-ca`.
2. **Triatge:** `catdecide-1` decideix si la pregunta demana dades, si és una afirmació per comprovar, si està fora de l'abast o si és ambigua.
3. **Consulta:** un agent SQL escalonat (`prelude-9b` per a les fàcils, `alia-40b` per a les complexes) escriu la consulta. Una guarda la valida (només `SELECT`) abans d'executar-la sobre DuckDB en mode de només lectura.
4. **Càlcul i visualització:** Python calcula els fets (màxims, mínims, totals, variacions), valida els gràfics proposats i construeix els mapes.
5. **Redacció i veu:** `alia-40b` redacta la resposta només a partir dels fets calculats. Una verificació numèrica rebutja qualsevol xifra que no surti de les dades. `matxa-tts-ca` la llegeix en veu alta.

| Model d'Aina | Per a què |
| --- | --- |
| `whisper-large-v3-ca` | Veu → text |
| `catdecide-1` | Intenció de la pregunta i complexitat de la consulta |
| `prelude-9b` | SQL de les preguntes senzilles |
| `alia-40b` | SQL complexa, extracció d'afirmacions, proposta de gràfics i redacció |
| `matxa-tts-ca` | Text → veu, frase a frase |

Detall del pipeline: [`docs/08-ia-y-agente.md`](docs/08-ia-y-agente.md) · Diagrama: [`Diagrama de modelos.png`](Diagrama%20de%20modelos.png).

## Dades

Totes les dades són obertes i oficials. Es descarreguen i es carreguen a DuckDB abans de la demo (`make ingest`); les respostes no surten mai d'una memòria cau fixa.

| Tema | Àmbit | Font |
| --- | --- | --- |
| Població per municipi, any i sexe | Catalunya | Dades Obertes de Catalunya · Padró municipal |
| Piràmide d'edats | Catalunya | CatSalut · Registre central de població |
| Taxa d'atur registral | Catalunya, per municipi i comarca | Observatori del Territori |
| Renda familiar disponible bruta | Catalunya, per municipi | Idescat |
| Municipis, comarques i províncies | Catalunya | Dades Obertes de Catalunya |
| Població per municipi | Espanya | INE · Xifres oficials del padró |
| Renda de les llars | Espanya, per província i comunitat | INE · Atles de distribució de renda |

Catàleg i cobertura: [`docs/07-datos-e-ingesta.md`](docs/07-datos-e-ingesta.md) i [`docs/22-datos-disponibles.md`](docs/22-datos-disponibles.md).

## Arquitectura

Monorepo amb un backend hexagonal en Python i una SPA en React, units per un contracte OpenAPI que és la font de veritat.

```
apps/api/            Backend · Python 3.12 + FastAPI, arquitectura hexagonal
apps/web/            Frontend · React 19 + TypeScript + Vite
packages/contracts/  openapi.yaml (font de veritat) + fixtures
data/                catalog/*.yaml (catàleg de dades) · scripts d'ingesta
docs/                Documentació tècnica (comença per docs/00-indice.md)
```

- **Backend** (`apps/api`): dependències sempre cap a dins (`adapters → application → domain`). El domini és pur i calcula tots els números. Els adaptadors parlen amb Aina, DuckDB (dades, només lectura), SQLite (converses) i el disc (Parquet, MP3, PDF). Les respostes arriben al navegador per SSE.
- **Frontend** (`apps/web`): React 19, Zustand, TanStack Query, ECharts per als gràfics, MapLibre per als mapes i three.js per a l'orbe. El frontend pinta; no recalcula cap xifra.
- **Contracte** (`packages/contracts/openapi.yaml`): els tipus del frontend es generen a partir d'aquí i els models del backend el reflecteixen camp a camp.

Més detall: [`docs/02-arquitectura.md`](docs/02-arquitectura.md), [`docs/03-backend.md`](docs/03-backend.md), [`docs/04-frontend.md`](docs/04-frontend.md).

## Posada en marxa

**Requisits:** Python 3.12 amb [uv](https://docs.astral.sh/uv/), Node 20 o superior amb pnpm, i ffmpeg. L'informe PDF només fa servir matplotlib, sense dependències de sistema.

```bash
cp apps/api/.env.example apps/api/.env          # hi poses la clau d'Aina
cp apps/web/.env.example apps/web/.env.local
make setup                                      # dependències de l'API i de la web
make ingest                                     # dades obertes → data/vida.duckdb
make dev                                        # API a :8000 i web a http://localhost:5173
```

La clau va **només** a `apps/api/.env`, com a `AINA_API_KEY=sk-…`. Mai al codi, al frontend ni als registres.

Per comprovar que tot funciona en real, obre http://localhost:8000/api/v1/salut: ha de dir `"fakes": []` i els models en `ok`.

<details>
<summary><strong>Windows sense <code>make</code> (PowerShell)</strong></summary>

Terminal 1, API:

```powershell
cd apps\api
uv sync --system-certs
uv run vida-ingest todo                          # només si falta data\vida.duckdb
Remove-Item Env:USE_FAKES, Env:FAKE_PORTS -ErrorAction SilentlyContinue
uv run uvicorn vida.main:app --reload --port 8000
```

Terminal 2, web:

```powershell
cd apps\web
pnpm install
Remove-Item Env:VITE_USE_MOCKS -ErrorAction SilentlyContinue
pnpm dev                                          # http://localhost:5173
```

Les variables d'entorn de PowerShell es mantenen fins que tanques la terminal; per això s'esborren abans d'arrencar.

</details>

### Desenvolupar sense clau o sense backend

Les respostes surten dels fixtures del contracte: serveixen per programar, no per a la demo.

| Mode | Ordre | Què fa |
| --- | --- | --- |
| API amb fakes | `make fakes` | L'API respon sense cridar Aina ni DuckDB |
| Web amb mocks | `make mocks` | La web funciona sense backend (etiqueta «Mode mostra») |

### Ordres

| Ordre | Què fa |
| --- | --- |
| `make setup` | Instal·la les dependències (`uv sync` i `pnpm i`) |
| `make dev` | Arrenca l'API (:8000) i la web (:5173) |
| `make ingest` | Descarrega les dades obertes i les carrega a DuckDB |
| `make types` | Genera els tipus TypeScript a partir de l'`openapi.yaml` |
| `make contract` | Valida els fixtures contra el contracte |
| `make check` | ruff + mypy · tsc + eslint · contracte |

## Seguretat

- **Guarda SQL** amb sqlglot: una sola sentència i només `SELECT`; sense `DROP`, `ATTACH`, `COPY` ni lectura de fitxers.
- **Només lectura:** DuckDB s'obre en mode `read_only`; encara que la guarda fallés, no es podria escriure.
- **Límits:** temps màxim per consulta i límit de peticions per IP.
- **Registre:** els intents bloquejats es poden veure a `GET /api/v1/seguretat/bloquejades`.
- **Secrets:** la clau d'Aina només al `.env` del backend.

Detall: [`docs/09-seguridad.md`](docs/09-seguridad.md).

## Estat del projecte

| Bloc | Estat |
| --- | --- |
| Preguntes per veu i text, gràfics, mapes, taula i fonts | ✅ |
| Converses, follow-ups, nivells territorials | ✅ |
| Exportació (Excel, CSV, Parquet, PNG/SVG, Power BI) i informe PDF | ✅ |
| Dades d'Espanya (població i renda de l'INE) | ✅ · pendent: renda municipal i atur del SEPE |
| Mode comprovador | ✅ · 9/9 afirmacions de prova amb Aina real |
| Redisseny visual (tema fosc, mapa nocturn amb relleu) | ✅ · detalls pendents a la llegenda del mapa 3D |
| Guió de la demo | ✅ · [`docs/24-guio-demo.md`](docs/24-guio-demo.md) |

Rendiment mesurat amb Aina real ([`docs/20`](docs/20-proves-e2e-experimentals.md)): resposta típica en uns 8 s i primera frase de veu en 7–8 s.

### Full de ruta

- Que les empreses puguin analitzar les seves pròpies dades de manera privada.
- Actualització periòdica de les dades obertes.
- Més fonts: renda municipal i atur de l'INE i del SEPE.
- Comprovar afirmacions de rànquing i de tendència, i textos sencers amb diverses xifres.

## Documentació

La documentació tècnica és en castellà i comença a [`docs/00-indice.md`](docs/00-indice.md). Els documents més útils:

| Document | Contingut |
| --- | --- |
| [`docs/01`](docs/01-vision-y-alcance.md) | Visió i abast |
| [`docs/02`](docs/02-arquitectura.md) | Arquitectura |
| [`docs/05`](docs/05-contrato-api.md) | Contracte de l'API |
| [`docs/08`](docs/08-ia-y-agente.md) | Pipeline d'IA i agent SQL |
| [`docs/12`](docs/12-tareas-por-persona.md) | Tasques i propietat dels fitxers |
| [`docs/23`](docs/23-modo-comprobador.md) | Mode comprovador |
| [`docs/24`](docs/24-guio-demo.md) | Guió de la demo |
| [`docs/decisiones.md`](docs/decisiones.md) | Registre de decisions |

**Abans de programar:** llegeix [`AGENTS.md`](AGENTS.md) (normes per a persones i per a qualsevol IA) i busca la teva tasca a `docs/12`. El treball va per branques de tasca que s'integren en fases (`main ← fase/… ← pNN-…/…`); detall a [`docs/10-flujo-de-trabajo.md`](docs/10-flujo-de-trabajo.md).

## Equip

| Persona | Àrea |
| --- | --- |
| Aimé | Contracte de l'API, dades i ingesta, integració, informe PDF, mode comprovador i demo |
| Gerard | Pipeline d'IA, agent SQL i proves de punta a punta |
| Jose | Interfície, estat de l'aplicació i targeta de resposta |
| Enric | Veu, orbe, gràfics i mapes |

## Llicència

[Apache 2.0](LICENSE). Avisos i atribucions a [`NOTICE`](NOTICE).
