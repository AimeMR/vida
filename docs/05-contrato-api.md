# 05 · Contrato API v1.1

Resumen legible de [`packages/contracts/openapi.yaml`](../packages/contracts/openapi.yaml). **Si este documento y el YAML no coinciden, manda el YAML.** Los ejemplos completos están en `packages/contracts/fixtures/`.

## Principios

1. **El backend decide y agrega; el frontend pinta.** Puede filtrar y ordenar en local, nunca reagrega.
2. **Una consulta = un POST + un stream.** El POST responde `202` enseguida; el resto llega por SSE.
3. **Geometría local.** El backend envía `{codi: valor}`; los polígonos viven en el frontend.
4. **`/api/v1`, JSON UTF-8, catalán y snake_case.** Números sin formato; el frontend formatea con `ca-ES`.
5. **Compatibilidad:** desde la v1 solo se añaden campos opcionales. Quitar o renombrar exige v2.
6. **Sin autenticación en la demo.** `Authorization` queda reservada; ningún endpoint la exige.

## Cambios v1 → v1.1

| Cambio | v1 | v1.1 |
| --- | --- | --- |
| Filas | `files: [["Terrassa", 0]]` | `files: [{"municipi": "Terrassa", "poblacio": 0}]` (array de objetos) |
| Tipos de gráfico | 9 | 16 (+ `area`, `pastis`, `bombolla`, `caixa`, `histograma`, `dendrograma`, `marimekko`) |
| Orientación y apilado | `ordre` suelto | `opcions: {orientacio, apilat, ordre, mode_mapa}` |
| Jerarquías | — | `codificacio.jerarquia[]` (treemap, dendrograma) |
| Mapa | `geo.valors` (una serie) | `geo.capes[1..2]`: 2 capas = comparativa (split screen) |
| Código de municipio | INE 5 dígitos | Idescat 6 dígitos (comarca: Idescat 2 dígitos) |
| Tabla | hasta 500 filas | hasta 2.000 filas |
| Petición | — | `NovaConsulta.resposta_veu` (sustituye al `mode: text/voice` de Jose) |
| Historial | listar, ver, exportar | + `DELETE /converses/{id}` y `DELETE /converses` |
| Audio de subida | WebM | WAV 16 kHz mono (WebM aceptado como respaldo) |
| `text_resposta` | texto | Markdown limitado |
| Estado de la respuesta | `estat: ok/aclariment` | `ok`, `aclariment`, `fora_abast`, `sense_dades` |

## Endpoints

| Método | Ruta | Respuesta | Prioridad | Dueño |
| --- | --- | --- | --- | --- |
| GET | `/salut` | `Salut` | Must | Aimé |
| POST | `/consultes` | `202 ConsultaCreada` | Must | Aimé |
| POST | `/consultes/veu` | `202 ConsultaCreada` | Must | Enric |
| GET | `/consultes/{id}/events` | SSE | Must | Aimé |
| GET | `/consultes/{id}` | `EstatConsulta` | Must | Aimé |
| GET | `/consultes/{id}/export?format=xlsx\|csv\|parquet` | fichero | Must (xlsx) | Aimé |
| GET | `/consultes/{id}/dades.csv` | CSV (UTF-8 con BOM) | Should | Aimé |
| GET | `/consultes/{id}/powerbi.pbids` | JSON | Could | Aimé |
| POST | `/consultes/{id}/comandes` | `Comanda` | Could | Gerard |
| GET | `/audio/{audio_id}` | MP3 (CORS) | Must | Gerard |
| GET | `/audio/pont` | `FrasePont[]` | Should | Gerard |
| GET | `/audio/pont/{n}` | MP3 | Should | Gerard |
| POST | `/tts` | MP3 | Should | Gerard |
| GET | `/converses?cerca=&limit=&offset=` | `ConversaResum[]` | Should | Aimé |
| DELETE | `/converses` | 204 | Should | Aimé |
| GET | `/converses/{id}` | `Conversa` | Should | Aimé |
| DELETE | `/converses/{id}` | 204 | Should | Aimé |
| GET | `/converses/{id}/export?format=xlsx` | xlsx | Must | Aimé |
| GET | `/fonts` | `Font[]` | Should | Aimé |
| POST | `/informes` | `202 InformeCreat` | Must | Gerard |
| GET | `/informes/{id}` | `EstatInforme` | Must | Gerard |
| GET | `/informes/{id}/fitxer` | PDF | Must | Gerard |
| GET | `/seguretat/bloquejades` | `ConsultaBloquejada[]` | Should | Enric |

**Estados especiales (D49):** en `fora_abast`, `aclariment` y `sense_dades` la UI muestra 4 preguntas genéricas fijas del frontend. `aclariment.opcions` sigue en el contrato (opcional): si llega, sustituye a las genéricas. El backend no envía sugerencias del catálogo.

**Conversación nueva:** no hay endpoint propio. Se envía `conversa_id: null` y la respuesta trae el `conversa_id` creado. El título de la conversación es la primera pregunta (truncada a 60 caracteres).

## SSE

```
event: transcripcio   data: {"text": "…"}                                  # solo por voz
event: estat          data: {"estat": "pensant", "missatge": "Cuinant…"}    # transcrivint|pensant|consultant|dibuixant|parlant
event: audio          data: {"ordre": 1, "text": "…", "audio_url": "/api/v1/audio/au_0042_1"}
event: resultat       data: { …Resposta }
event: fi             data: {"consulta_id": "cq_0042"}
event: error          data: {"error": {"codi": "SQL_BLOQUEJADA", "missatge": "…"}}
```

- Orden: `transcripcio`? → `estat`+ → `resultat` → `audio`* → `fi`. **La primera frase de audio puede llegar antes que `resultat`.**
- Se cierra con `fi` o con `error`. Keep-alive cada 15 s (comentario `: ping`).
- Si se corta: el cliente reintenta 2 veces y después sondea `GET /consultes/{id}` cada segundo.
- Sin `resposta_veu`, no hay eventos `audio` ni `estat: parlant`.

## `Resposta` (resumen)

```jsonc
{
  "consulta_id": "cq_0042",
  "conversa_id": "cv_01",
  "estat": "ok",                       // ok | aclariment | fora_abast | sense_dades
  "pregunta": "…",
  "text_resposta": "**Terrassa** i …",   // Markdown limitado
  "audio_url": "/api/v1/audio/au_0042",  // null sin voz
  "consulta": { "sql": "…", "explicacio": "…", "origen_explicacio": "llm" },
  "visualitzacio": { "principal": ChartSpec, "alternatives": [ChartSpec],   // 0–3
                     "per_nivell": [VistaNivell] },  // D62: vacío = un nivel; si no, ≥ 2
  "taula": { "columnes": [Camp], "files": [{…}], "files_totals": 6, "truncada": false },
  "fonts": [Font],
  "aclariment": null,                  // {pregunta, opcions[], tipus: text|nivells, dimensions[]} si estat = aclariment
  "guio": null,                        // fase 2
  "informe_id": null,                  // siempre null en respuestas de consulta; los informes se crean manualmente en POST /informes (D59)
  "temps_ms": { "stt": 0, "llm": 0, "sql": 0, "grafic": 0, "tts": 0 },
  "creada": "2026-12-11T10:15:00Z",
  "nivells_disponibles": [DimensioNivells]  // D62: chips «Afegeix nivells»
}
```

### Niveles y granularidad (D62, `docs/16`)

Todo son campos opcionales añadidos sobre la v1.1.

| Dónde | Campo | Qué es |
| --- | --- | --- |
| `NovaConsulta` | `nivells` | Selección por dimensión: `{ "territori": ["comarca", "provincia"] }` |
| `NovaConsulta` | `consulta_origen_id` | Consulta cuyo aclariment de niveles se responde; reutiliza su SQL base |
| `NovaConsulta` | `preguntar_nivells` | `true` por defecto; `false` = responder sin preguntar |
| `Aclariment` | `tipus` | `text` (D49, por defecto) o `nivells` |
| `Aclariment` | `dimensions` | `[DimensioNivells]` con `tipus: nivells` |
| `DimensioNivells` | `id`, `etiqueta`, `multiple`, `nivells` | Una dimensión (`territori`, `sexe`, `edat`, `temps`) y sus niveles con datos |
| `OpcioNivell` | `id`, `etiqueta`, `demanat`, `nota` | Un nivel; `demanat` = lo nombra la pregunta, va preseleccionado |
| `Visualitzacio` | `per_nivell` | `[VistaNivell]`: una vista por nivel; la primera es el principal y coincide con `principal`/`alternatives` |
| `VistaNivell` | `dimensio`, `nivell`, `etiqueta`, `principal`, `alternatives` | El gráfico de un nivel con su selector de tipo |
| `Resposta` | `nivells_disponibles` | Niveles con datos de la pregunta, para ofrecer los no elegidos |

Fixtures: `resposta_aclariment_nivells.json` (pregunta de niveles) y `resposta_per_nivell.json` (Comarques con mapa y barres, Províncies con barres y taula). `Geo.nivell` sigue siendo `comarca | municipi` en Catalunya: la vista de provincias catalanas no lleva mapa.

### Mapas de España (A19, `docs/21`)

Campos opcionales añadidos sobre la v1.1, en `Geo` y `GeoNivell`:

| Campo | Qué es |
| --- | --- |
| `ambit` | `catalunya` o `espanya`. Si no viene, `catalunya` |
| `nivell` | Añade `provincia` y `ccaa` a `comarca` y `municipi` |

Con `ambit: espanya` los códigos son del INE: municipio de 5 dígitos (`"08019"`), provincia y CCAA de 2. El backend solo escribe `ambit` en los mapas de España. Fixture: `resposta_mapa_espanya.json` (provincias con `alternatiu` por CCAA).

`ChartSpec`, `Geo` y las reglas de cada tipo: [06-visualizacion](06-visualizacion.md).

### Modo comprobador (D65, `docs/23`)

- `NovaConsulta.mode?`: `preguntar` (por defecto) o `comprovar` (botón «Comprova-ho»).
- `Resposta.comprovacio?`: veredicto (`cert`, `aproximat`, `fals`, `no_comprovable`), valor afirmado y real, diferencia, año, fuente y `valors` por territorio. Lo decide el backend; el `estat` no cambia.
- Fixtures: `resposta_comprovacio.json` y `resposta_comprovacio_cert.json`.

## Errores

Siempre `{"error": {"codi", "missatge", "consulta_id?"}}`, con `missatge` en catalán y listo para enseñarlo.

| Código | HTTP | Cuándo |
| --- | --- | --- |
| `PETICIO_INVALIDA` | 400 | Validación de pydantic |
| `AUDIO_INVALID` | 400 | Formato no soportado o vacío |
| `AUDIO_MASSA_LLARG` | 413 | Más de 30 s o 5 MB |
| `NO_TROBAT` | 404 | Id inexistente o caducado |
| `SQL_BLOQUEJADA` | SSE | La guarda rechazó todas las propuestas del agente |
| `FORA_ABAST` | SSE | `catdecide-1` Fase 2A: fuera de la cobertura de la BD acotada (normalmente llega como `estat: fora_abast` en `resultat` con explicación de los datos disponibles) |
| `SENSE_DADES` | SSE | El dato no existe en la BD (`fora_cobertura`), 0 filas tras verificación o 4 intentos agotados (normalmente llega como `estat: sense_dades` en `resultat` con motivo de cobertura) |
| `MODEL_NO_DISPONIBLE` | SSE / 503 | Aina no responde y no hay respaldo |
| `TEMPS_ESGOTAT` | SSE | Timeout global de 90 s (45 s por llamada LLM en streaming, D57) |
| `LIMIT_PETICIONS` | 429 | slowapi |
| `ERROR_INTERN` | 500 / SSE | Cualquier otro error |

## Cómo se cambia el contrato

1. Editar `openapi.yaml` (solo añadir campos opcionales).
2. Actualizar o añadir fixtures en `fixtures/` y ejecutar `make contract` (valida los fixtures contra el YAML).
3. `make types` regenera `apps/web/src/api/schema.d.ts`.
4. Actualizar los modelos pydantic de `domain/models.py` y los fakes.
5. Avisar a la otra pareja. Commit con prefijo `contract:`.

Solo Aimé cambia el contrato (D55); los demás lo piden.
