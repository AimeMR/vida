# VIDA · Regles per a persones i IA

Aquest fitxer serveix per a qualsevol assistent d'IA (Claude, OpenAI/Codex, Gemini o un altre) i per a les persones. No fa servir funcions pròpies de cap eina. Si la teva IA no el carrega sola, enganxa-li'l en començar.

VIDA (Visualització Intel·ligent de Dades Analítiques) és un assistent de dades obertes de Catalunya que s'utilitza sobretot amb la veu, en català (AinaHack 2026, repte 4, Equip 6). És un monorepo amb backend hexagonal en Python i una SPA en React, units per un contracte OpenAPI.

## 0. Abans d'escriure codi

1. **Pregunta qui et fa servir** (Aimé, Jose, Gerard o Enric) i **quina tasca** (`A6`, `P9-2`…), si no t'ho han dit.
2. Obre `docs/12-tareas-por-persona.md`. Cerca la tasca: allà hi ha la branca, **els fitxers que pots tocar** i de què depèn.
3. Llegeix l'`AGENTS.md` de la carpeta on treballaràs (`apps/api/`, `apps/web/`, `packages/contracts/`).
4. Si la tasca demana tocar un fitxer que no és d'aquesta persona, **no l'editis**: redacta la petició per al propietari (format a `docs/12`, §3) i continua amb un fake o un mock.

## 1. Mapa del repo

```
apps/api/            Backend · Python 3.12 + FastAPI, hexagonal        → apps/api/AGENTS.md
apps/web/            Frontend · React 19 + TS + Vite                   → apps/web/AGENTS.md
packages/contracts/  openapi.yaml (FONT DE VERITAT) + fixtures         → packages/contracts/AGENTS.md
data/                catalog/*.yaml · scripts/ · (raw/, *.duckdb, *.sqlite: ignorats per git)
docs/                Documentació (comença per docs/00-indice.md)
```

Documents clau: `docs/11-plan-de-implementacion.md` (parts, MVP, fases), `docs/12-tareas-por-persona.md` (tasques i propietat de fitxers), `docs/08-ia-y-agente.md` (pipeline agèntic definitiu), `docs/13-referencia-api-aina.md` (com cridar els models d'Aina al BSC), `docs/decisiones.md` (D01–D60).

**Ordre d'autoritat si alguna cosa no quadra:** `packages/contracts/openapi.yaml` > `docs/decisiones.md` > `docs/12` > la resta de `docs/`.

## 2. Regles que no es trenquen

1. **Propietat de fitxers.** Només edites fitxers de la persona que et fa servir (`docs/12`, §1). No reformatis, no reanomenis i no «arreglis de passada» fitxers aliens.
2. **Contracte primer.** Cap canvi de forma de l'API sense canviar abans `packages/contracts/openapi.yaml` i els fixtures, i executar `make contract && make types`. Només s'afegeixen camps opcionals. El contracte només el canvia l'Aimé (branca `contract/…`).
3. **Dependències cap endins.**
   - Backend: `adapters → application → domain`. `domain/` només importa la biblioteca estàndard i pydantic. `application/` no importa adaptadors ni biblioteques externes. Només `bootstrap.py` coneix alhora el nucli i els adaptadors.
   - Frontend: `presentació → state → api/voice`. Cap component fa servir `fetch` ni importa `api/client.ts`. three.js només a `orb/`; MapLibre només a `answer/map/`.
4. **El backend decideix i agrega; el frontend pinta (D26, D58).** L'agent post-SQL selecciona les visualitzacions coherents; Python valida columnes i calcula tot nombre exacte (agregats, `fets`, bins, quartils, piràmide, LTTB, capes geo) a `apps/api/src/vida/domain/`. El frontend filtra, ordena i recol·loca, mai recalcula. L'LLM mai inventa números: redacta a partir de `fets` i mostra ≤ 20 files.
5. **Català** per a l'usuari i el domini (`Resposta`, `consulta_id`, textos de la UI, prompts, missatges d'error). **Anglès** per a peces tècniques (`XlsxExporter`, `AudioQueue`). **Documentació en català.**
6. **Sense dependències noves** fora de les llistes de `docs/03-backend.md` i `docs/04-frontend.md`. Si en cal una, atura't i pregunta.
7. **Secrets:** `AINA_API_KEY` (àlies compatible `HELMCODE_API_KEY`) només a `apps/api/.env`. Mai al codi, al frontend, als logs ni als commits. No llegeixis ni mostris fitxers `.env`.
8. **Sense tests** (decisió de l'equip). Verifica amb `make check` i un recorregut amb `make fakes` / `make mocks`. No creïs fitxers de test.
9. **Sense autenticació** a la demo. No afegeixis login ni JWT.
10. **MVP primer** (tall: 8:00 del 12 des). No comencis una tasca marcada com a *Extra* si la persona té tasques MVP pendents.

## 3. Git (branques per fase)

```
main  ←  fase/<integració>  ←  pNN-<part>/<tasca>
```

- **Mai un commit directe a `main`.**
- Cada tasca té la seva branca de pas, amb el nom que dona `docs/12` (`p09-veu/stt`). Surt de la fase oberta en aquell moment (`fase/i2-text`…) i hi torna per PR.
- **PR a la fase:** es mergeja sense demanar permís si `make check` passa. Per a aquest flux tampoc no cal demanar permís per a commit, push ni obrir el PR.
- **PR a `main`:** l'obre l'Aimé en cada integració i **necessita permís**.
- Commits amb l'ID de la tasca al davant: `P9-2: TTS per frases`. Un canvi de contracte va sol al seu commit.
- No pugis `.env`, `data/raw/`, `*.duckdb`, `*.sqlite`, `apps/api/scratch/`.

Detall a `docs/10-flujo-de-trabajo.md`.

## 4. Ordres

```bash
make setup      # uv sync (api) + pnpm i (web)
make dev        # api :8000 + web :5173
make fakes      # api amb USE_FAKES=true
make mocks      # web amb VITE_USE_MOCKS=true (sense backend)
make ingest     # dades obertes → data/vida.duckdb
make types      # openapi.yaml → apps/web/src/api/schema.d.ts
make contract   # valida els fixtures contra openapi.yaml
make check      # ruff + mypy · tsc + eslint · contract
```

## 5. En acabar una tasca

- `make check` en verd.
- Funciona amb fakes/mocks i, si existeix, amb el real.
- Només has tocat fitxers de la persona que et fa servir.
- Textos visibles en català, a `theme/textos/` o als prompts.
- Resumeix en 3 línies: què has fet, quins fitxers, i si queda alguna petició pendent per a un altre propietari.

## 6. Decisions

Són a `docs/decisiones.md`. Si la tasca contradiu una decisió, digues-ho abans d'implementar.
