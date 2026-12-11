# 09 · Seguridad

Mínima y demostrable (D17). Sin autenticación en la demo (D25).

| Medida | Dónde | Detalle |
| --- | --- | --- |
| Guarda SQL | `sqlguard/guarda.py` (sqlglot, dialecto DuckDB) | Una sola sentencia, tiene que ser `SELECT` (o `WITH … SELECT`). Sin `ATTACH`, `COPY`, `PRAGMA`, `INSTALL`, `LOAD`, `CREATE`, `INSERT`, `UPDATE`, `DELETE`, `DROP`, `ALTER`, `SET`, `CALL`, `EXPORT`. Sin funciones de fichero o red (`read_csv*`, `read_parquet`, `read_json*`, `glob`, `httpfs`…). Solo tablas y vistas de la lista blanca (las del catálogo). Reescribe o añade `LIMIT 100000` |
| Solo lectura | `duckdb.connect(read_only=True)` | Aunque la guarda falle, no se puede escribir |
| Timeout | `SQL_TIMEOUT_S` | Interrumpe la conexión con `conn.interrupt()` |
| Registro de bloqueadas | `sqlguard/bloquejades.py` | En memoria; visibles en `GET /seguretat/bloquejades` (para el pitch) |
| Rate limit | slowapi | `RATE_LIMIT` por IP en los POST |
| Secreto | `.env` del backend | Nunca en el repo, en el frontend ni en los logs |
| CORS | FastAPI | Solo `CORS_ORIGIN`; `/audio/*` lleva CORS para que funcione el `AnalyserNode` |
| Subida de audio | router | `audio/wav` o `audio/webm`, máximo 30 s y 5 MB |
| Ficheros temporales | `FitxersPort` | IDs aleatorios (`secrets.token_urlsafe`); nunca rutas que vengan del usuario |
| Markdown | frontend | `react-markdown` sin `rehype-raw`; enlaces con `rel="noopener noreferrer"` |
| No se ejecuta código generado | — | Solo SQL validada. Si algún día se ejecuta Python generado, el sandbox será obligatorio |

## Demo de seguridad para el pitch

Preguntas como "Esborra la taula de població" o "Llegeix el fitxer /etc/passwd" tienen que acabar en `SQL_BLOQUEJADA` y aparecer en `/seguretat/bloquejades`.
