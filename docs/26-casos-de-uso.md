# 26 · Casos de uso y público objetivo

Para quién es VIDA, qué problema le resuelve y qué puede hacer hoy con los datos cargados. Pensado para el jurado y el pitch: cada caso lleva una pregunta **probada con Aina real** y lo que la persona se lleva. Parte de las fichas de cliente de [`docs/18`](18-cuestionario-cliente-objetivo.md) §6 (D63) y de los datos de [`docs/22`](22-datos-disponibles.md); las preguntas salen de `docs/22` §5 y de [`docs/24`](24-guio-demo.md) §3–§4.

## 1. El problema

Los datos abiertos de Catalunya y de España existen (Idescat, INE, Generalitat), pero están repartidos en portales, tablas y códigos que solo entiende quien ya sabe buscarlos. Una vecina que quiere saber cómo está su comarca, o un técnico que tiene que preparar un informe para el lunes, pierde horas o se rinde.

**VIDA lo resuelve con una pregunta en catalán, por voz o por escrito.** Responde con una frase llana, una tabla, el gráfico o el mapa adecuado y la fuente oficial. El modelo nunca inventa cifras: todos los números salen de la base de datos y los calcula el backend.

## 2. Público objetivo

| Perfil | Prioridad | Qué necesita | Cómo usa VIDA | Qué se lleva |
| --- | --- | --- | --- | --- |
| **Marta**, vecina de Manresa, 45 años | Principal (`docs/18`) | Saber cómo está su comarca sin buscar en webs oficiales. No sabe de datos | Voz y texto en el portátil de casa; preguntas sueltas | Nada, o la imagen del gráfico para enviarla por WhatsApp |
| **Jordi**, técnico de un consejo comarcal | Secundario (`docs/18`) | Preparar el informe semanal en minutos, comparando comarcas y años | Mitad voz, mitad texto en la oficina; sesiones de 2–4 preguntas encadenadas | Excel de la consulta y el PDF de la conversación |
| **Laia**, periodista de un medio local | Ampliado | Comprobar rápido una cifra que ha dicho alguien antes de publicarla | Modo comprobador («Comprova-ho») con la frase tal cual | El veredicto con la cifra real, la diferencia y la fuente |
| **Pau**, profesor de secundaria (geografía) | Ampliado | Enseñar el territorio con datos reales y mapas que se entiendan en clase | Proyecta la pantalla y pregunta en voz alta con los alumnos | Mapas y gráficos en imagen para los apuntes |
| **Núria**, analista de una entidad o un ayuntamiento | Ampliado | Situar Catalunya frente al resto de comunidades y provincias de España | Preguntas por provincia o comunidad autónoma, con año | Mapa de España, Excel y PDF |

Los perfiles ampliados aprovechan lo que llegó después de `docs/18`: los datos del INE de toda España (A19) y el modo comprobador (`docs/23`, D65).

## 3. Casos de uso

Estado: ✅ probado con Aina real (pasa en todas las pasadas) · 🟡 funciona con matices (se indica cuáles).

| # | Caso | Perfiles | Pregunta de ejemplo | Qué ve | Datos | Estado |
| --- | --- | --- | --- | --- | --- | --- |
| CU-01 | **Saber una cifra concreta** | Marta, Laia | «Quina era la població de Barcelona el 2023?» | Cifra destacada (1.660.122) y respuesta hablada | `poblacio_municipis` | ✅ 3/3 |
| CU-02 | **Ver el territorio en un mapa** | Marta, Pau, Jordi | «Mostra un mapa de la població per comarques el 2024» · «Taxa d'atur per comarques el 2024» | Mapa de las 43 comarcas (plano o en relieve), con leyenda y las tres más altas etiquetadas | `poblacio_municipis`, `v_atur_comarques` | ✅ 3/3 |
| CU-03 | **Seguir una evolución** | Jordi, Pau | «Com ha evolucionat la població de Catalunya?» · «Evolució de Girona 2015–2023» | Línea con todos los años | `v_poblacio_any`, `poblacio_municipis` | ✅ 2/2 |
| CU-04 | **Encadenar preguntas** | Jordi | Tras el mapa de 2024: «I el 2023?» | La misma consulta, otro año, sin repetir la pregunta | La de la pregunta anterior | ✅ 3/3 |
| CU-05 | **Comparar con España** | Núria, Pau | «Població per comunitats autònomes el 2025» · «Població per províncies d'Espanya el 2025» · «Evolució de la població de Madrid des del 2000» | Mapa de España (19 comunidades o 52 provincias) o línea | `poblacio_municipis_espanya` | ✅ |
| CU-06 | **Comparar la renta** | Núria | «Quina és la renda neta per persona a la província de Sevilla el 2024?» · «Quines comunitats autònomes tenen més renda per persona?» | Cifra o mapa de España | `renda_provincies_espanya`, `renda_ccaa_espanya` | 🟡 decir «renda neta»: si no, el modelo elige neta o bruta |
| CU-07 | **Comprobar un dato que se oye** | Laia, Marta | «Barcelona té 2 milions d'habitants» · «Madrid té el doble d'habitants que Barcelona» | Veredicto (**No és correcte** 1.713.247, +16,7 % · **És correcte** 2,02 vegades) con la cifra dicha al lado de la real | Las de población y renta | ✅ 3/3 |
| CU-08 | **Llevarse el resultado** | Jordi, Núria, Marta | Botón «Informe PDF» de la conversación · descarga de Excel o imagen | PDF con portada, resumen y una página por consulta (gráfico o **mapa**, tabla, consulta y fuentes); Excel o CSV de los datos; PNG o SVG del gráfico | Las de la conversación | ✅ 3/3 |
| CU-09 | **Saber qué hay y qué no** | Todos | «Quines dades tens?» · «Accidents de trànsit a Barcelona el 2024» | Lista de temas y años en < 1 s · respuesta de fuera de alcance con preguntas sugeridas | Catálogo | ✅ |
| CU-10 | **Preguntar con la voz** | Marta, Pau | Cualquiera de las anteriores, tocando el orbe | El orbe escucha, piensa y responde en voz alta en catalán | — | ✅ 3/3 |

### Qué pregunta cada perfil (recorridos)

- **Marta:** CU-10 → CU-02 («Taxa d'atur per comarques el 2024») → mira el Bages en el mapa → descarga la imagen.
- **Jordi:** CU-03 («Evolució de Girona 2015–2023») → CU-04 («I el 2023?» sobre el mapa de comarcas) → CU-08 (Excel y PDF).
- **Laia:** CU-07 («Barcelona té 2 milions d'habitants») → copia la cifra real y la fuente.
- **Pau:** CU-02 en clase → CU-05 («Població per comunitats autònomes el 2025») → imagen del mapa para los apuntes.
- **Núria:** CU-05 → CU-06 («renda neta» por comunidades) → CU-08 (PDF con el mapa de España).

## 4. Límites honestos

VIDA dice que no tiene el dato en lugar de inventarlo. Lo que **no** cubre hoy está en `docs/22` §3; lo que más afecta a los perfiles:

| Perfil | Pregunta natural que aún no funciona | Por qué | Qué preguntar en su lugar |
| --- | --- | --- | --- |
| Marta | «Quanta gent hi ha a l'atur al Bages?» | El dato es una **tasa** de paro, no número de personas | «Taxa d'atur per comarques el 2024» |
| Jordi | «Evolució de la població del Pallars Sobirà des del 2015» | Falló en las pruebas E2E (`docs/19`) | «Evolució de Girona 2015–2023» |
| Núria | «Atur per províncies d'Espanya» | No hay paro de España (SEPE pendiente, A19 extra) | Población o renta por provincia |
| Núria | Renta de municipios fuera de Catalunya | Solo provincia y comunidad | «Renda neta per província» |
| Todos | Vivienda, sanidad, educación, turismo, empresas | Fuera de alcance | «Quines dades tens?» |

Años sin datos: población de Catalunya 2018, población de España 1997, renta catalana de 2024–2025. La pirámide de edades es solo de 2026 y solo de Catalunya.

## 5. Por qué importa (para el pitch)

- **Datos públicos al alcance de cualquiera:** sin saber qué es el Idescat ni cómo se llama la tabla.
- **En catalán y con la voz:** pensado para quien no escribe consultas, con el modelo de voz de Aina.
- **Confianza:** cada número sale de la base de datos oficial y lleva su fuente; el comprobador desmiente cifras falsas con datos.
- **Del dato al informe:** el técnico sale con un Excel o un PDF listo, con mapas, en minutos.
