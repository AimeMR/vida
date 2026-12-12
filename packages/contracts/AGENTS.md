# packages/contracts · Contracte API

Regles per a persones i IA en aquesta carpeta. Les generals són a `/AGENTS.md`. Abans de tocar un fitxer, comprova a `docs/12-tasques-per-persona.md` que és de la persona que et fa servir.

`openapi.yaml` (OpenAPI 3.1, v1.1) és la **font de veritat** entre `apps/api` i `apps/web`. Resum llegible: `docs/05-contracte-api.md`. Gràfics: `docs/06-visualitzacio.md`.

## Regles

- Des de la v1 **només s'afegeixen camps opcionals**. Treure, reanomenar o fer obligatori un camp exigeix v2: no ho facis sense que ho demani l'equip.
- Camps en català i snake_case. Números sense format. Textos per a l'usuari en català.
- Cada esquema de resposta té com a mínim un fixture a `fixtures/`. Si canvies un esquema, actualitza o afegeix el fixture.
- `fixtures/` el fan servir els mocks del frontend i els fakes del backend: han de ser realistes (en català, amb codis Idescat vàlids) i marcar els números com a «Dades de mostra».
- Els esdeveniments SSE d'exemple van a `fixtures/*.sse` amb el format `event: X\ndata: {json}\n\n`.

## Passos per a un canvi

1. Edita `openapi.yaml`.
2. Actualitza `fixtures/`.
3. `make contract` (valida els fixtures contra el YAML amb `scripts/validar_fixtures.py`).
4. `make types` (regenera `apps/web/src/api/schema.d.ts`).
5. Ajusta `apps/api/src/vida/domain/models.py` i els fakes.
6. Commit a part amb el prefix `contract:`.
