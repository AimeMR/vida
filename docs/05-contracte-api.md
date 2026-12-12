# 05 · Contracte API v1.1

Resum llegible de [`packages/contracts/openapi.yaml`](../packages/contracts/openapi.yaml). **Si aquest document i el YAML no coincideixen, mana el YAML.** Els exemples complets són a `packages/contracts/fixtures/`.

## Principis

1. **El backend decideix i agrega; el frontend pinta.** Pot filtrar i ordenar en local, mai reagrega.
2. **Una consulta = un POST + un stream.** El POST respon `202` de seguida; la resta arriba per SSE.
3. **Geometria local.** El backend envia `{codi: valor}`; els polígons viuen al frontend.
4. **`/api/v1`, JSON UTF-8, català i snake_case.** Números sense format; el frontend formata amb `ca-ES`.
5. **Compatibilitat:** des de la v1 només s'afegeixen camps opcionals. Treure o reanomenar exigeix v2.
6. **Sense autenticació a la demo.** `Authorization` queda reservada; cap endpoint l'exigeix.

## Canvis v1 → v1.1

| Canvi | v1 | v1.1 |
| --- | --- | --- |
| Files | `files: [["Terrassa", 0]]` | `files: [{"municipi": "Terrassa", "poblacio": 0}]` (array d'objectes) |
| Tipus de gràfic | 9 | 16 (+ `area`, `pastis`, `bombolla`, `caixa`, `histograma`, `dendrograma`, `marimekko`) |
| Orientació i apilat | `ordre` solt | `opcions: {orientacio, apilat, ordre, mode_mapa}` |
| Jerarquies | — | `codificacio.jerarquia[]` (treemap, dendrograma) |
| Mapa | `geo.valors` (una sèrie) | `geo.capes[1..2]`: 2 capes = comparativa (split screen) |
| Codi de municipi | INE 5 dígits | Idescat 6 dígits (comarca: Idescat 2 dígits) |
| Taula | fins a 500 files | fins a 2.000 files |
| Petició | — | `NovaConsulta.resposta_veu` (substitueix el `mode: text/voice` d'en Jose) |
| Historial | llistar, veure, exportar | + `DELETE /converses/{id}` i `DELETE /converses` |
| Àudio de pujada | WebM | WAV 16 kHz mono (WebM acceptat com a suport) |
| `text_resposta` | text | Markdown limitat |
| Estat de la resposta | `estat: ok/aclariment` | `ok`, `aclariment`, `fora_abast`, `sense_dades` |

## Endpoints

| Mètode | Ruta | Resposta | Prioritat | Propietari |
| --- | --- | --- | --- | --- |
| GET | `/salut` | `Salut` | Must | Aimé |
| POST | `/consultes` | `202 ConsultaCreada` | Must | Aimé |
| POST | `/consultes/veu` | `202 ConsultaCreada` | Must | Enric |
| GET | `/consultes/{id}/events` | SSE | Must | Aimé |
| GET | `/consultes/{id}` | `EstatConsulta` | Must | Aimé |
| GET | `/consultes/{id}/export?format=xlsx\|csv\|parquet` | fitxer | Must (xlsx) | Aimé |
| GET | `/consultes/{id}/dades.csv` | CSV (UTF-8 amb BOM) | Should | Aimé |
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

**Estats especials (D49):** a `fora_abast`, `aclariment` i `sense_dades` la UI mostra 4 preguntes genèriques fixes del frontend. `aclariment.opcions` continua al contracte (opcional): si arriba, substitueix les genèriques. El backend no envia suggeriments del catàleg.

**Conversa nova:** no hi ha endpoint propi. S'envia `conversa_id: null` i la resposta porta el `conversa_id` creat. El títol de la conversa és la primera pregunta (truncada a 60 caràcters).

## SSE

```
event: transcripcio   data: {"text": "…"}                                  # només per veu
event: estat          data: {"estat": "pensant", "missatge": "Cuinant…"}    # transcrivint|pensant|consultant|dibuixant|parlant
event: audio          data: {"ordre": 1, "text": "…", "audio_url": "/api/v1/audio/au_0042_1"}
event: resultat       data: { …Resposta }
event: fi             data: {"consulta_id": "cq_0042"}
event: error          data: {"error": {"codi": "SQL_BLOQUEJADA", "missatge": "…"}}
```

- Ordre: `transcripcio`? → `estat`+ → `resultat` → `audio`* → `fi`. **La primera frase d'àudio pot arribar abans que `resultat`.**
- Es tanca amb `fi` o amb `error`. Keep-alive cada 15 s (comentari `: ping`).
- Si es talla: el client reintenta 2 vegades i després sondeja `GET /consultes/{id}` cada segon.
- Sense `resposta_veu`, no hi ha esdeveniments `audio` ni `estat: parlant`.

## `Resposta` (resum)

```jsonc
{
  "consulta_id": "cq_0042",
  "conversa_id": "cv_01",
  "estat": "ok",                       // ok | aclariment | fora_abast | sense_dades
  "pregunta": "…",
  "text_resposta": "**Terrassa** i …",   // Markdown limitat
  "audio_url": "/api/v1/audio/au_0042",  // null sense veu
  "consulta": { "sql": "…", "explicacio": "…", "origen_explicacio": "llm" },
  "visualitzacio": { "principal": ChartSpec, "alternatives": [ChartSpec],   // 0–3
                     "per_nivell": [VistaNivell] },  // D62: buit = un nivell; si no, ≥ 2
  "taula": { "columnes": [Camp], "files": [{…}], "files_totals": 6, "truncada": false },
  "fonts": [Font],
  "aclariment": null,                  // {pregunta, opcions[], tipus: text|nivells, dimensions[]} si estat = aclariment
  "guio": null,                        // fase 2
  "informe_id": null,                  // sempre null en respostes de consulta; els informes es creen manualment a POST /informes (D59)
  "temps_ms": { "stt": 0, "llm": 0, "sql": 0, "grafic": 0, "tts": 0 },
  "creada": "2026-12-11T10:15:00Z",
  "nivells_disponibles": [DimensioNivells]  // D62: xips «Afegeix nivells»
}
```

### Nivells i granularitat (D62, `docs/16`)

Tot són camps opcionals afegits sobre la v1.1.

| On | Camp | Què és |
| --- | --- | --- |
| `NovaConsulta` | `nivells` | Selecció per dimensió: `{ "territori": ["comarca", "provincia"] }` |
| `NovaConsulta` | `consulta_origen_id` | Consulta l'aclariment de nivells de la qual es respon; reutilitza la seva SQL base |
| `NovaConsulta` | `preguntar_nivells` | `true` per defecte; `false` = respondre sense preguntar |
| `Aclariment` | `tipus` | `text` (D49, per defecte) o `nivells` |
| `Aclariment` | `dimensions` | `[DimensioNivells]` amb `tipus: nivells` |
| `DimensioNivells` | `id`, `etiqueta`, `multiple`, `nivells` | Una dimensió (`territori`, `sexe`, `edat`, `temps`) i els seus nivells amb dades |
| `OpcioNivell` | `id`, `etiqueta`, `demanat`, `nota` | Un nivell; `demanat` = l'anomena la pregunta, va preseleccionat |
| `Visualitzacio` | `per_nivell` | `[VistaNivell]`: una vista per nivell; la primera és el principal i coincideix amb `principal`/`alternatives` |
| `VistaNivell` | `dimensio`, `nivell`, `etiqueta`, `principal`, `alternatives` | El gràfic d'un nivell amb el seu selector de tipus |
| `Resposta` | `nivells_disponibles` | Nivells amb dades de la pregunta, per oferir els no triats |

Fixtures: `resposta_aclariment_nivells.json` (pregunta de nivells) i `resposta_per_nivell.json` (Comarques amb mapa i barres, Províncies amb barres i taula). `Geo.nivell` continua essent `comarca | municipi` a Catalunya: la vista de províncies catalanes no porta mapa.

### Mapes d'Espanya (A19, `docs/21`)

Camps opcionals afegits sobre la v1.1, a `Geo` i `GeoNivell`:

| Camp | Què és |
| --- | --- |
| `ambit` | `catalunya` o `espanya`. Si no ve, `catalunya` |
| `nivell` | Afegeix `provincia` i `ccaa` a `comarca` i `municipi` |

Amb `ambit: espanya` els codis són de l'INE: municipi de 5 dígits (`"08019"`), província i CCAA de 2. El backend només escriu `ambit` als mapes d'Espanya. Fixture: `resposta_mapa_espanya.json` (províncies amb `alternatiu` per CCAA).

`ChartSpec`, `Geo` i les regles de cada tipus: [06-visualitzacio](06-visualitzacio.md).

### Mode comprovador (D65, `docs/23`)

- `NovaConsulta.mode?`: `preguntar` (per defecte) o `comprovar` (botó «Comprova-ho»).
- `Resposta.comprovacio?`: veredicte (`cert`, `aproximat`, `fals`, `no_comprovable`), valor afirmat i real, diferència, any, font i `valors` per territori. Ho decideix el backend; l'`estat` no canvia.
- Fixtures: `resposta_comprovacio.json` i `resposta_comprovacio_cert.json`.

## Errors

Sempre `{"error": {"codi", "missatge", "consulta_id?"}}`, amb `missatge` en català i llest per ensenyar-lo.

| Codi | HTTP | Quan |
| --- | --- | --- |
| `PETICIO_INVALIDA` | 400 | Validació de pydantic |
| `AUDIO_INVALID` | 400 | Format no suportat o buit |
| `AUDIO_MASSA_LLARG` | 413 | Més de 30 s o 5 MB |
| `NO_TROBAT` | 404 | Id inexistent o caducat |
| `SQL_BLOQUEJADA` | SSE | La guarda ha rebutjat totes les propostes de l'agent |
| `FORA_ABAST` | SSE | `catdecide-1` Fase 2A: fora de la cobertura de la BD acotada (normalment arriba com a `estat: fora_abast` a `resultat` amb explicació de les dades disponibles) |
| `SENSE_DADES` | SSE | La dada no existeix a la BD (`fora_cobertura`), 0 files després de verificació o 4 intents esgotats (normalment arriba com a `estat: sense_dades` a `resultat` amb motiu de cobertura) |
| `MODEL_NO_DISPONIBLE` | SSE / 503 | Aina no respon i no hi ha suport |
| `TEMPS_ESGOTAT` | SSE | Timeout global de 90 s (45 s per crida LLM en streaming, D57) |
| `LIMIT_PETICIONS` | 429 | slowapi |
| `ERROR_INTERN` | 500 / SSE | Qualsevol altre error |

## Com es canvia el contracte

1. Editar `openapi.yaml` (només afegir camps opcionals).
2. Actualitzar o afegir fixtures a `fixtures/` i executar `make contract` (valida els fixtures contra el YAML).
3. `make types` regenera `apps/web/src/api/schema.d.ts`.
4. Actualitzar els models pydantic de `domain/models.py` i els fakes.
5. Avisar l'altra parella. Commit amb prefix `contract:`.

Només l'Aimé canvia el contracte (D55); els altres el demanen.
