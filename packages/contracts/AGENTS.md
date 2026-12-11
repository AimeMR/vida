# packages/contracts · Contrato API

Reglas para personas e IA en esta carpeta. Las generales están en `/AGENTS.md`. Antes de tocar un fichero, comprueba en `docs/12-tareas-por-persona.md` que es de la persona que te usa.

`openapi.yaml` (OpenAPI 3.1, v1.1) es la **fuente de verdad** entre `apps/api` y `apps/web`. Resumen legible: `docs/05-contrato-api.md`. Gráficos: `docs/06-visualizacion.md`.

## Reglas

- Desde la v1 **solo se añaden campos opcionales**. Quitar, renombrar o hacer obligatorio un campo exige v2: no lo hagas sin que lo pida el equipo.
- Campos en catalán y snake_case. Números sin formato. Textos para el usuario en catalán.
- Cada esquema de respuesta tiene al menos un fixture en `fixtures/`. Si cambias un esquema, actualiza o añade el fixture.
- `fixtures/` lo usan los mocks del frontend y los fakes del backend: tienen que ser realistas (en catalán, con códigos Idescat válidos) y marcar los números como "Dades de mostra".
- Los eventos SSE de ejemplo van en `fixtures/*.sse` con el formato `event: X\ndata: {json}\n\n`.

## Pasos para un cambio

1. Edita `openapi.yaml`.
2. Actualiza `fixtures/`.
3. `make contract` (valida los fixtures contra el YAML con `scripts/validar_fixtures.py`).
4. `make types` (regenera `apps/web/src/api/schema.d.ts`).
5. Ajusta `apps/api/src/vida/domain/models.py` y los fakes.
6. Commit aparte con el prefijo `contract:`.
