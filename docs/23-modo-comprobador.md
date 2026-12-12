# 23 · Modo comprobador: verificar un dato que afirma el usuario

Plan para que VIDA compruebe una afirmación con datos («Barcelona té 2 milions d'habitants», «a Madrid es cobra més que a Catalunya»). Sirve sobre todo para los datos que la gente suele decir mal. Estado: **implementado (versión 1)** (D65). Todo lo hace Aimé en la rama `p17-comprovador/implementacio` (tareas A25–A31 de `docs/12`). Sigue las reglas de siempre: el backend calcula y decide el veredicto, el LLM no inventa números, solo se añaden campos opcionales al contrato.

## 1. Qué hace

El usuario dice o escribe una afirmación con un dato. VIDA:

1. Reconoce que es una afirmación, no una pregunta.
2. Saca de la frase qué se afirma: territorio, medida, año, valor y unidad.
3. Busca el valor real con el mismo agente SQL de siempre.
4. Compara en Python y da un veredicto: **cert**, **aproximat**, **fals** o **no comprovable**.
5. Lo explica en una frase y lo pinta: valor dicho frente a valor real, la fuente y el año.

Ejemplo de respuesta: «No ben bé. Barcelona tenia 1.713.247 habitants el 2025 (Idescat), un 14 % menys dels 2 milions que dius.»

Solo se comprueba lo que está en [docs/22](22-datos-disponibles.md): población, edad, paro y renta de Catalunya, y población y renta de España. Lo demás es **no comprovable** con el motivo («no tinc dades d'atur d'Espanya»), nunca «fals».

## 2. Tipos de afirmación

| Tipo | Ejemplo | Qué se compara |
| --- | --- | --- |
| `valor` | «Catalunya té 8 milions d'habitants» | Un número contra el valor real |
| `comparacio` | «A Madrid hi ha més renda que a Catalunya» | El orden entre dos territorios (y la diferencia) |
| `ranquing` | «Barcelona és la ciutat més poblada d'Espanya» | La posición en el ranking |
| `tendencia` | «La població de Girona baixa cada any» | El signo de la evolución en el periodo |

Para la primera versión basta con `valor` y `comparacio`, que cubren casi todos los errores habituales. `ranquing` y `tendencia` van después.

## 3. Cómo encaja en el pipeline (`docs/08`)

```
Fase 2A catdecide-1 ── intencio = "afirmacio" ──┐
                                                ▼
            Extracción A(nr) → Afirmacio (JSON) ── campos que faltan → aclariment (text)
                                                ▼
            Pregunta reformulada («Quina és la població de Barcelona el 2025?»)
                                                ▼
            Fase 3 agente SQL (sin cambios) → Resultat
                                                ▼
            domain/comprovacio.py → Comprovacio (veredicto, diferencia, año usado)
                                                ▼
            Fase 4: el LLM redacta con fets + Comprovacio; gráfico con el valor dicho marcado
```

- **Detección.** Una regla en Python, `comprovacio.es_afirmacio()`: no es pregunta ni orden, nombra una medida, tiene verbo y trae una cifra o una comparación. Acierta 18 de 18 frases de prueba. A eso se suma la intención `afirmacio` de Fase 2A: basta con que lo diga una de las dos. `catdecide-1` solo acertó 5 de 11 en la prueba real (A27), con confianza baja y sin `decided`, así que no basta sola. También se puede forzar con el botón «Comprova-ho» (`mode: "comprovar"`). Por voz basta con la frase: «És cert que…?», «He llegit que…».
- **Extracción.** Una llamada `A(nr)` con un prompt nuevo, `extreure_afirmacio.md`, que devuelve:

  ```json
  {"tipus":"valor","territoris":["Barcelona"],"mesura":"poblacio","any":null,
   "valor":2000000,"unitat":"habitants","comparador":"igual"}
  ```

  `valor` sale ya normalizado por el modelo, pero Python lo vuelve a leer de la frase («2 milions», «el 20 %», «uns 17.000 euros») para no fiarse solo del modelo. Con Aina real (A27) la extracción sale bien en 9 de 9 frases, en unos 2 s. Tiene dos fallos que A28 corrige en Python: el comparador («uns» llega como `igual`) y «la de Madrid» en una frase de provincias (llega como «Comunidad de Madrid»). Si falta el territorio o la medida, se pide con un `aclariment` de tipo `text`, como ahora.
- **Consulta.** Se reformula la afirmación como pregunta y se pasa al agente de Fase 3 tal cual. Así se aprovecha todo lo que ya funciona: catálogo, guarda SQL, niveles y Catalunya/España.
  Excepción (A28): la **población** (municipio, provincia, Catalunya, España) y la **renta de España** (comunidad o provincia) van con SQL determinista (`passos/comprovacio.resultat_directe`), del último año. Con Aina real el agente fallaba justo en estos casos: agrupaba por año, devolvía solo `MAX(periode)` o mezclaba ciudad y provincia. Si falta algún territorio, la pregunta vuelve al agente. Si la frase no dice el nivel, España usa municipio para población y comunidad o provincia para la renta (`nivell_de`).
- **Veredicto.** Lo decide Python, nunca el LLM (§4).
- **Redacción.** El LLM recibe los `fets` y la `Comprovacio`. La verificación numérica de Fase 4 acepta el valor afirmado y la diferencia aunque se citen junto al territorio (`fets` `afirmat` y `diferencia`). La etiqueta del veredicto («**No és correcte.**») la pone el backend delante del texto. Con `no_comprovable` no se usa el texto del LLM: se da el motivo, para que no juzgue la afirmación sin datos.

## 4. Veredicto (`domain/comprovacio.py`, puro)

| Medida | `cert` | `aproximat` | `fals` |
| --- | --- | --- | --- |
| Conteos (población, habitantes) | diferencia ≤ 2 % | ≤ 10 % | > 10 % |
| Euros (renta) | ≤ 3 % | ≤ 10 % | > 10 % |
| Porcentajes (tasa de paro) | ≤ 0,3 puntos | ≤ 1 punto | > 1 punto |
| `comparacio` / `ranquing` / `tendencia` | el orden o el signo coinciden | — | no coinciden |

Además:

- **Redondeos que se aceptan.** «8 milions» para 8.124.126 es `cert` (1,5 %), y «47 milions» para 49.114.494, `aproximat` (4,3 %). Con «uns», «gairebé»… (`aprox`), `cert` llega hasta la tolerancia de `aproximat`. Con «més de» o «menys de», `cert` si se cumple y `aproximat` si falla por poco.
- **Año.** Sin año, se usa el último disponible y se dice. Si el año pedido no existe, se usa el más cercano y se avisa («no tinc el 2026; el 2025 era…»).
- **Fuente.** Si hay dos fuentes con cifras distintas, se usa la del ámbito y se cita: Idescat para Catalunya, INE para España. Ejemplo real: Barcelona 2025 tiene 1.713.247 habitantes según el Idescat y 1.731.649 según el INE.
- **Ciudad o provincia.** Si el territorio es ambiguo (Barcelona ciudad o provincia), se comprueban los dos niveles. El veredicto es el del que más se acerca, y se menciona el otro: muchos errores vienen de ahí.
- **No comprovable.** Si no hay datos, si la medida no está en el catálogo o si la afirmación es una opinión («es viu millor a Girona»).

## 5. Datos que suelen decirse mal (para la demo)

Todos están en la base; las cifras están comprobadas en DuckDB el 12 dic 2026.

| Afirmación típica | Dato real | Veredicto esperado |
| --- | --- | --- |
| «Barcelona té 2 milions d'habitants» | 1.713.247 (2025, Idescat); la provincia, 5.959.941 | `fals` (dice un 16,7 % más), con la provincia mencionada |
| «Catalunya té 8 milions d'habitants» | 8.124.126 (2025) | `cert` (1,5 %) |
| «Espanya té 47 milions d'habitants» | 49.114.494 (2025) | `aproximat` (cifra antigua, −4 %) |
| «Madrid té el doble d'habitants que Barcelona» | 3.506.730 frente a 1.731.649 (INE 2025): 2,02 veces | `cert` |
| «La província de Barcelona és més poblada que la de Madrid» | 5.983.325 frente a 7.137.031 | `fals` |
| «A Catalunya es cobra més que a Madrid» | Renta neta por persona: 17.282 € frente a 19.277 € (2024) | `fals` |
| «Andalusia és la comunitat amb menys renda» | 13.342 €; Extremadura, 13.177 € | `fals` por poco: Extremadura está por debajo |
| «València és la tercera ciutat d'Espanya» | 840.792, tercera después de Madrid y Barcelona | `cert` (`ranquing`, fase 2) |
| «L'atur d'Espanya és del 20 %» | No hay paro de España | `no comprovable` |

## 6. Contrato (solo campos opcionales; commit propio en `p17-comprovador/implementacio`, D65)

- `POST /consultes`: `mode?: ModeConsulta` (`preguntar` | `comprovar`, por defecto `preguntar`).
- `Resposta.comprovacio?: Comprovacio | null` (✅ A25):

  ```yaml
  Comprovacio:
    afirmacio: string             # la frase tal como se entendió
    tipus: [valor, comparacio, ranquing, tendencia]
    veredicte: [cert, aproximat, fals, no_comprovable]
    valor_afirmat: number|null
    valor_real: number|null
    unitat: string|null           # habitants, €, %, vegades
    diferencia_pct: number|null   # (afirmat − real) / real × 100
    diferencia_punts: number|null # solo en porcentajes
    any: integer|null             # año usado
    font: string|null             # id de Font
    valors: ValorComprovat[]      # {territori, nivell?, valor}: los dos de una comparación, o ciudad y provincia
    motiu: string|null            # p. ej. «no tinc el 2026; s'ha fet servir el 2025»
  ```

- Sin estados nuevos: la respuesta sigue siendo `ok`, `aclariment` o `sense_dades`. El veredicto va solo en `comprovacio`. Un cliente viejo ve una respuesta normal.
- Fixtures: `resposta_comprovacio.json` (Barcelona, `fals`) y `resposta_comprovacio_cert.json` (Madrid el doble que Barcelona, `cert`).

## 7. Interfaz y voz

- **Card.** Encima de la frase, una etiqueta con el veredicto (color e icono: verde ✓, ámbar ≈, rojo ✗, gris ?), y debajo «Dit: 2 milions · Real: 1.713.247 (2025) · +16,7 %». El texto de las etiquetas va en `theme/textos/`.
- **Gráfico.** Barras o KPI con una línea de referencia en el valor afirmado (`markLine` de ECharts). En `comparacio`, dos barras con la diferencia marcada.
- **Composer.** Interruptor o botón «Comprova-ho» que envía `mode: "comprovar"`.
- **Voz.** Primero el veredicto y después el dato: «No ben bé: Barcelona té un milió set-cents mil habitants».

## 8. Reparto (D65)

Todas las tareas del modo comprobador son de **Aimé**, que para ellas puede modificar **cualquier fichero** del repo (backend, frontend, contrato, prompts y gráficos), aunque su dueño en `docs/12` §1 sea otro. Va todo en una sola rama, `p17-comprovador/implementacio`, que sale de `fase/i4-visual` y vuelve por PR. El cambio de contrato va en su propio commit, como siempre. Si cambia un fichero de otro dueño, se le avisa en el PR.

## 9. Riesgos

- **Falsos positivos de la detección.** «Barcelona té 2 milions?» es una pregunta. Ante la duda se trata como pregunta y se responde con el dato, que ya deja ver si la afirmación era cierta.
- **Extracción del valor.** Las cantidades en catalán hablado («un milió i mig», «quatre de cada deu») necesitan un normalizador en Python. Se empieza con millones, miles, porcentajes y euros.
- **Tono.** «Fals» puede sonar brusco en la demo: en la UI se escribe «No és correcte» y, por voz, «No ben bé».
- **Tiempo.** Hay una llamada `A(nr)` más que en una pregunta normal (unos 2–3 s). Si hace falta, se puede juntar con la de Fase 2A.

## 10. Plan de implementación

Primera versión: tipos `valor` y `comparacio`, por texto y voz. `ranquing` y `tendencia` quedan para después (§10.5). Todas las tareas son de Aimé (D65), en la rama `p17-comprovador/implementacio`, una tarea por commit (`A26: …`).

### 10.1 Tareas

| ID | Qué | Ficheros | Depende de | Hecho cuando |
| --- | --- | --- | --- | --- |
| **A25** | Contrato (§6): `NovaConsulta.mode`, `Resposta.comprovacio`, `Comprovacio`. Fixtures `resposta_comprovacio.json` (Barcelona, `fals`) y `resposta_comprovacio_cert.json` (Madrid el doble, `cert`). `make contract && make types`. Modelos pydantic `Comprovacio` y `Afirmacio`. Commit propio | `openapi.yaml`, `fixtures/`, `schema.d.ts`, `domain/models.py` | — | `make contract` en verde; los dos fixtures validan |
| **A26** | `domain/comprovacio.py` puro: `llegir_quantitat()` («2 milions», «8,1 M», «el 20 %», «uns 17.000 €»), `veredicte()` con la tabla de §4, `pregunta_de(afirmacio)` y `comprovar(afirmacio, resultat, fets)` → `Comprovacio` | `domain/comprovacio.py` | A25 | Los 9 casos de §5 dan el veredicto esperado con resultados de DuckDB (script en `apps/api/scratch/`) |
| **A27** | Intención `afirmacio` en el triaje de Fase 2A (y que `dades` mencione España). Prompt `extreure_afirmacio.md` y `extreure_afirmacio(frase) → Afirmacio` en `AgentLLMPort`, con su fake. La verificación de cifras de Fase 4 acepta `valor_afirmat` | `aina/decide.py`, `aina/llm.py`, `prompts/`, `ports.py`, `fakes/llm.py` | A25 | Las 9 frases de §5 se detectan y se extraen bien con Aina real; «Barcelona té 2 milions?» sigue siendo `dades` |
| **A28** | Rama de comprobación en `RespondrePregunta`: `mode == "comprovar"` o intención `afirmacio` → extraer, `pregunta_de`, agente de Fase 3, `comprovar`. Si falta territorio o medida, `aclariment` de tipo `text`. Sin datos, `no_comprovable`. La `Comprovacio` va a la síntesis y a la `Resposta` | `respondre_pregunta.py` | A26, A27 | Con `make fakes` sale el fixture; con Aina real, los 9 casos de punta a punta ✅ (9/9, A28) |
| **A29** | Etiqueta del veredicto encima de la frase (`ComprovacioBadge.tsx`: ✓ verde, ≈ ámbar, ✗ rojo, ? gris, con «Dit · Real · diferència · any · font»). Botón «Comprova-ho» en el composer con `mode: "comprovar"`. Textos en `theme/textos/` | `chat/`, `composer/`, `theme/textos/`, `api/mocks/`, `state/` si hace falta | A25 | Con `make mocks`, los dos fixtures se ven bien en claro y en oscuro |
| **A30** | Línea de referencia (`markLine`) con el valor afirmado en barras y KPI. Por voz, el veredicto delante de la primera frase («No ben bé: …») | `answer/chartFactory/barres.ts`, `answer/KpiView.tsx`, `passos/veu.py` | A25 | Con `make mocks`, la línea aparece con la etiqueta «Dit: 2 milions» |
| **A31** | Batería de §5 con Aina real, dos pasadas, por texto y voz; resultados en §11 de este documento | `docs/23` | A28–A30 | 9/9 veredictos correctos las dos veces y menos de 30 s |

### 10.2 Orden

```
A25 contrato ─► A26 comprovacio.py ─► A27 intención + extracción ─► A28 caso de uso
            └─► A29 etiqueta + botón (mocks) ─► A30 línea + voz ──────────────┴─► A31 batería real
```

1. **A25** primero: el contrato desbloquea el resto.
2. **A26 → A27 → A28**: el backend, probando con fakes y después con Aina real.
3. **A29 y A30**: el frontend con mocks; se pueden intercalar mientras Aina responde.
4. **A31** al final, con todo junto. Después, PR a `fase/i4-visual`.

### 10.3 Detalles que conviene fijar antes de empezar

- **Afirmación → pregunta.** `pregunta_de()` usa plantillas fijas por tipo, sin LLM: `valor` → «Quina és la {mesura} de {territori} el {any|darrer any}?»; `comparacio` → «Compara la {mesura} de {t1} i {t2} el {any}». Así la SQL sale por el camino que ya funciona.
- **Elegir el valor real.** Con una fila (KPI), su única medida. Con varias filas, la fila cuyo nombre coincide con el territorio y la columna cuyo nombre contiene la medida (`poblacio`, `renda_neta_persona`, `taxa_atur`). Si no se encuentra, `no_comprovable` con el motivo «no he trobat la dada exacta», nunca un veredicto inventado.
- **Ciudad o provincia (§4).** La versión 1 solo lo detecta para Barcelona, Girona, Lleida, Tarragona, Madrid, Sevilla y València. Lanza una segunda consulta de nivel `provincia` con la SQL de agregación de D62 (`domain/nivells.py`), sin LLM.
- **Niveles D62.** En modo comprobador no se pregunta por niveles (`preguntar_nivells=false`).
- **Historial.** La respuesta se guarda como cualquier otra; un follow-up («i a Girona?») vuelve al modo normal.

### 10.4 Estimación

| Tarea | Horas |
| --- | --- |
| A25 | 1 |
| A26 | 3 |
| A27 | 3 |
| A28 | 2 |
| A29 | 2–3 |
| A30 | 1–2 |
| A31 | 2 |

Una sola persona: unas **14–16 horas**. A29 y A30 se pueden hacer mientras se espera a Aina en A27, A28 y A31.

### 10.5 Después (fuera de la versión 1)

- `ranquing` (posición en el ranking) y `tendencia` (signo de la evolución).
- Comprobar una afirmación dentro de un texto pegado (varias cifras a la vez).
- Explicar por qué el dato habitual está mal («la cifra de 2 milions és de l'àrea metropolitana»), con una tabla curada de §5 en el catálogo.

## 11. Resultados con Aina real (A31)

Batería de §5 contra la API local con Aina real, 12 dic 2026. Dos pasadas, cada una por texto (sin `mode`: la afirmación se detecta sola) y por voz (`mode: "comprovar"` + `resposta_veu: true`; el texto entra escrito, así que no prueba el STT).

| # | Frase | Esperado | Real | Texto 1 / 2 (s) | Voz 1 / 2 (s) |
| --- | --- | --- | --- | --- | --- |
| 0 | Barcelona té 2 milions d'habitants | fals | 1.713.247 (2025), +16,7 % | 13,3 / 12,9 | 15,4 / 13,3 |
| 1 | Catalunya té 8 milions d'habitants | cert | 8.124.126 (2025), −1,5 % | 15,3 / 12,2 | 13,5 / 13,3 |
| 2 | Espanya té 47 milions d'habitants | aproximat | 49.571.175 (INE 2026), −5,2 % | 13,2 / 14,1 | 13,6 / 13,8 |
| 3 | Madrid té el doble d'habitants que Barcelona | cert | 2,02 vegades (INE 2026) | 13,1 / 13,5 | 13,6 / 18,1 |
| 4 | La província de Barcelona és més poblada que la de Madrid | fals | 6.029.711 < 7.168.732 | 24,4 / 25,0 | 22,1 / 25,3 |
| 5 | És cert que a Catalunya es cobra més que a Madrid? | fals | 17.282 € < 19.277 € (2024) | 15,3 / 12,9 | 17,8 / 15,4 |
| 6 | He llegit que la renda neta per persona a Sevilla és d'uns 14.000 euros | cert | 13.827 € (2024) | 13,1 / 13,7 | 14,1 / 13,3 |
| 7 | L'atur d'Espanya és del 20 % | no_comprovable | sin datos de paro de España | 15,5 / 4,6 | 30,3 / 5,3 |
| 8 | Girona té uns 100.000 habitants | cert | 108.352 (2025), −7,7 % | 12,5 / 13,9 | 14,1 / 14,6 |

**9/9 en las cuatro tandas.** En la segunda pasada el máximo es 25,3 s y la media unos 14 s. Las primeras frases de voz empiezan por el veredicto («No ben bé: …», «Sí, és correcte: …», «Més o menys: …»).

Qué se cambió por el camino (A28 y A31):

- La población (municipio, provincia, Catalunya y España) y la renta de España (comunidad o provincia) van con SQL determinista. Con el agente, 6 de 9: agrupaba por año, devolvía solo `MAX(periode)` o tomaba Madrid como provincia.
- Si la afirmación es de España y no es de población ni de renta, el resultado es `no_comprovable` sin llamar al agente. La frase 7 bajó de 30 s a 5 s.
- Con `no_comprovable`, el texto es el motivo fijo y el LLM no lo redacta. Antes la síntesis llegó a juzgar la afirmación sin tener datos.
- La instrucción de síntesis da el sentido de la diferencia («un 16,7 % superior a la real») y, con `cert` o `aproximat`, prohíbe contradecir el veredicto.

Revisión con `make mocks` (Chrome headless, claro y oscuro): la etiqueta, la línea «Dit · Real · diferència · any · font», el motivo y el botón «Comprova-ho» activo se ven bien con los dos fixtures. Las respuestas de una sola cifra se pintaban solo como texto y el KPI con «Dit: 2 milions» no salía. Ahora, en modo comprobador, el KPI se muestra. El botón «Comprova-ho» se desactivaba al pasar de la pantalla de inicio al chat; ahora su estado vive en el store (`modeComprovar`) y se mantiene.

Pendiente:
- La línea de barras (`markLine`) solo sale en `valor` con barras, y ningún fixture tiene esa combinación, así que no se ha visto.
- Una prueba de voz con micrófono (STT).
