# 23 · Modo comprobador: verificar un dato que afirma el usuario

Plan para que VIDA compruebe una afirmación con datos («Barcelona té 2 milions d'habitants», «a Madrid es cobra més que a Catalunya»). Sirve sobre todo para los datos que la gente suele decir mal. Estado: **propuesta**, sin tareas asignadas. Sigue las reglas de siempre: el backend calcula y decide el veredicto, el LLM no inventa números, solo se añaden campos opcionales al contrato.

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

- **Detección.** Una intención nueva, `afirmacio`, en el triaje de Fase 2A. También se puede forzar con un botón «Comprova-ho» en el composer (campo opcional `mode: "comprovar"` en `POST /consultes`). Por voz basta con la frase: «És cert que…?», «He llegit que…».
- **Extracción.** Una llamada `A(nr)` con un prompt nuevo, `extreure_afirmacio.md`, que devuelve:

  ```json
  {"tipus":"valor","territoris":["Barcelona"],"mesura":"poblacio","any":null,
   "valor":2000000,"unitat":"habitants","comparador":"igual"}
  ```

  `valor` sale ya normalizado por el modelo, pero Python lo vuelve a leer de la frase («2 milions», «el 20 %», «uns 17.000 euros») para no fiarse solo del modelo. Si falta el territorio o la medida, se pide con un `aclariment` de tipo `text`, como ahora.
- **Consulta.** Se reformula la afirmación como pregunta y se pasa al agente de Fase 3 tal cual. Así se aprovecha todo lo que ya funciona: catálogo, guarda SQL, niveles y Catalunya/España.
- **Veredicto.** Lo decide Python, nunca el LLM (§4).
- **Redacción.** El LLM recibe los `fets` y la `Comprovacio`. La verificación numérica de Fase 4 tiene que aceptar también el valor afirmado, porque el texto lo cita.

## 4. Veredicto (`domain/comprovacio.py`, puro)

| Medida | `cert` | `aproximat` | `fals` |
| --- | --- | --- | --- |
| Conteos (población, habitantes) | diferencia ≤ 2 % | ≤ 10 % | > 10 % |
| Euros (renta) | ≤ 3 % | ≤ 10 % | > 10 % |
| Porcentajes (tasa de paro) | ≤ 0,3 puntos | ≤ 1 punto | > 1 punto |
| `comparacio` / `ranquing` / `tendencia` | el orden o el signo coinciden | — | no coinciden |

Además:

- **Redondeos que se aceptan.** «8 milions» para 8.124.126 es `aproximat`, no `fals`. Si el usuario dice «uns», «gairebé» o «més de», se aplica el comparador (`mes_de`, `menys_de`, `aprox`) antes que la tabla.
- **Año.** Sin año, se usa el último disponible y se dice. Si el año pedido no existe, se usa el más cercano y se avisa («no tinc el 2026; el 2025 era…»).
- **Fuente.** Si hay dos fuentes con cifras distintas, se usa la del ámbito y se cita: Idescat para Catalunya, INE para España. Ejemplo real: Barcelona 2025 tiene 1.713.247 habitantes según el Idescat y 1.731.649 según el INE.
- **Ciudad o provincia.** Si el territorio es ambiguo (Barcelona ciudad o provincia), se comprueban los dos niveles. El veredicto es el del que más se acerca, y se menciona el otro: muchos errores vienen de ahí.
- **No comprovable.** Si no hay datos, si la medida no está en el catálogo o si la afirmación es una opinión («es viu millor a Girona»).

## 5. Datos que suelen decirse mal (para la demo)

Todos están en la base; las cifras están comprobadas en DuckDB el 12 dic 2026.

| Afirmación típica | Dato real | Veredicto esperado |
| --- | --- | --- |
| «Barcelona té 2 milions d'habitants» | 1.713.247 (2025, Idescat); la provincia, 5.983.325 | `fals` (−14 %), con la provincia mencionada |
| «Catalunya té 8 milions d'habitants» | 8.124.126 (2025) | `aproximat` |
| «Espanya té 47 milions d'habitants» | 49.114.494 (2025) | `aproximat` (cifra antigua, −4 %) |
| «Madrid té el doble d'habitants que Barcelona» | 3.506.730 frente a 1.731.649 (INE 2025): 2,02 veces | `cert` |
| «La província de Barcelona és més poblada que la de Madrid» | 5.983.325 frente a 7.137.031 | `fals` |
| «A Catalunya es cobra més que a Madrid» | Renta neta por persona: 17.282 € frente a 19.277 € (2024) | `fals` |
| «Andalusia és la comunitat amb menys renda» | 13.342 €; Extremadura, 13.177 € | `fals` por poco: Extremadura está por debajo |
| «València és la tercera ciutat d'Espanya» | 840.792, tercera después de Madrid y Barcelona | `cert` (`ranquing`, fase 2) |
| «L'atur d'Espanya és del 20 %» | No hay paro de España | `no comprovable` |

## 6. Contrato (solo campos opcionales, rama `contract/…`, Aimé)

- `POST /consultes`: `mode?: "preguntar" | "comprovar"` (por defecto `preguntar`).
- `Resposta.comprovacio?`:

  ```yaml
  Comprovacio:
    afirmacio: string            # la frase tal como se entendió
    tipus: [valor, comparacio, ranquing, tendencia]
    veredicte: [cert, aproximat, fals, no_comprovable]
    valor_afirmat: number|null
    valor_real: number|null
    unitat: string|null
    diferencia_pct: number|null  # (afirmat − real) / real
    any: integer|null            # año usado
    motiu: string|null           # p. ej. «no tinc el 2026; s'ha fet servir el 2025»
  ```

- Sin estados nuevos: la respuesta sigue siendo `ok`, `aclariment` o `sense_dades`. El veredicto va solo en `comprovacio`. Un cliente viejo ve una respuesta normal.
- Fixture nuevo: `resposta_comprovacio.json` (el caso de Barcelona).

## 7. Interfaz y voz

- **Card.** Encima de la frase, una etiqueta con el veredicto (color e icono: verde ✓, ámbar ≈, rojo ✗, gris ?), y debajo «Dit: 2 milions · Real: 1.713.247 (2025) · −14 %». El texto de las etiquetas va en `theme/textos/`.
- **Gráfico.** Barras o KPI con una línea de referencia en el valor afirmado (`markLine` de ECharts). En `comparacio`, dos barras con la diferencia marcada.
- **Composer.** Interruptor o botón «Comprova-ho» que envía `mode: "comprovar"`.
- **Voz.** Primero el veredicto y después el dato: «No ben bé: Barcelona té un milió set-cents mil habitants».

## 8. Reparto propuesto

| Parte | Quién | Ficheros |
| --- | --- | --- |
| Contrato, fixture, `domain/comprovacio.py`, tabla de errores típicos (§5) en el catálogo o en `docs/22` | Aimé | `openapi.yaml`, `fixtures/`, `domain/comprovacio.py`, `domain/models.py` |
| Intención `afirmacio`, prompt `extreure_afirmacio.md`, rama de comprobación en el caso de uso, verificación numérica que acepte el valor afirmado | Gerard | `aina/`, `prompts/`, `passos/agent.py`, `respondre_pregunta.py` (lo que toque) |
| Etiqueta de veredicto en la card y botón «Comprova-ho» | Jose | `answer/`, `composer/`, `theme/textos/` |
| Línea de referencia en el gráfico y frase de voz con el veredicto primero | Enric | `answer/chartFactory/`, `passos/veu.py` |

**Orden:** contrato y fixture → `comprovacio.py` y la UI con mocks a la vez → intención y extracción → batería de §5 con Aina real.

## 9. Riesgos

- **Falsos positivos de la detección.** «Barcelona té 2 milions?» es una pregunta. Ante la duda se trata como pregunta y se responde con el dato, que ya deja ver si la afirmación era cierta.
- **Extracción del valor.** Las cantidades en catalán hablado («un milió i mig», «quatre de cada deu») necesitan un normalizador en Python. Se empieza con millones, miles, porcentajes y euros.
- **Tono.** «Fals» puede sonar brusco en la demo: en la UI se escribe «No és correcte» y, por voz, «No ben bé».
- **Tiempo.** Hay una llamada `A(nr)` más que en una pregunta normal (unos 2–3 s). Si hace falta, se puede juntar con la de Fase 2A.
