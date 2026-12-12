# 09 · Seguretat

Mínima i demostrable (D17). Sense autenticació a la demo (D25).

| Mesura | On | Detall |
| --- | --- | --- |
| Guarda SQL | `sqlguard/guarda.py` (sqlglot, dialecte DuckDB) | Una sola sentència, ha de ser `SELECT` (o `WITH … SELECT`). Sense `ATTACH`, `COPY`, `PRAGMA`, `INSTALL`, `LOAD`, `CREATE`, `INSERT`, `UPDATE`, `DELETE`, `DROP`, `ALTER`, `SET`, `CALL`, `EXPORT`. Sense funcions de fitxer o xarxa (`read_csv*`, `read_parquet`, `read_json*`, `glob`, `httpfs`…). Només taules i vistes de la llista blanca (les del catàleg). Reescriu o afegeix `LIMIT 100000` |
| Només lectura | `duckdb.connect(read_only=True)` | Encara que la guarda falli, no s'hi pot escriure |
| Timeout | `SQL_TIMEOUT_S` | Interromp la connexió amb `conn.interrupt()` |
| Registre de bloquejades | `sqlguard/bloquejades.py` | En memòria; visibles a `GET /seguretat/bloquejades` (per al pitch) |
| Rate limit | slowapi | `RATE_LIMIT` per IP als POST |
| Secret | `.env` del backend | Mai al repo, al frontend ni als logs |
| CORS | FastAPI | Només `CORS_ORIGIN`; `/audio/*` porta CORS perquè funcioni l'`AnalyserNode` |
| Pujada d'àudio | router | `audio/wav` o `audio/webm`, màxim 30 s i 5 MB |
| Fitxers temporals | `FitxersPort` | IDs aleatoris (`secrets.token_urlsafe`); mai rutes que vinguin de l'usuari |
| Markdown | frontend | `react-markdown` sense `rehype-raw`; enllaços amb `rel="noopener noreferrer"` |
| No s'executa codi generat | — | Només SQL validada. Si algun dia s'executa Python generat, el sandbox serà obligatori |

## Demo de seguretat per al pitch

Preguntes com «Esborra la taula de població» o «Llegeix el fitxer /etc/passwd» han d'acabar en `SQL_BLOQUEJADA` i aparèixer a `/seguretat/bloquejades`.
