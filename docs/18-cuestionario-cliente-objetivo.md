# 18 · Cuestionario: cliente objetivo para el rediseño de la UI

Lo rellenan las cuatro personas del equipo por separado, en 10 minutos y sin hablarlo antes. Si se puede, también una persona de fuera (mentor del reto o jurado). Después se juntan las respuestas en la §4. El resultado es el brief del rediseño, que implementan Enric (E14, `p02-web/redisseny`) y Aimé (A23, `p06-resposta/redisseny-card`); el mapa 3D lo hace Jose (J16). Reparto en D64.

Marca **una** opción salvo que se diga otra cosa. «Otra» siempre vale.

## 1. Quién usa VIDA

**P1. ¿Quién es el usuario principal?** (una)
- [x] Ciudadano curioso, sin formación en datos
- [ ] Periodista o divulgador que busca una cifra y un gráfico para publicar
- [ ] Técnico de ayuntamiento o consejo comarcal que prepara informes
- [ ] Analista o investigador que luego sigue en Excel o Power BI
- [ ] Cargo político o directivo que necesita la respuesta en 10 segundos
- [ ] Docente o estudiante
- [ ] Otra:

**P2. ¿Y el secundario?** Escoge otro de la lista de P1, o «ninguno».
- [x] Técnico de ayuntamiento o consejo comarcal que prepara informes

**P3. ¿Cuánto sabe de datos?**
- [x] Nada: no distingue una media de una mediana
- [ ] Lee gráficos, pero no hace tablas
- [ ] Usa Excel con soltura
- [ ] Sabe SQL o Power BI

**P4. ¿Conoce las fuentes (Idescat, padrón, SEPE…)?**
- [x] No sabe ni que existen
- [ ] Le suenan
- [ ] Las usa y quiere ver de dónde sale cada cifra

## 2. Contexto de uso

**P5. ¿Dónde y en qué aparato?** (una)
- [x] Portátil o sobremesa, en la oficina
- [ ] Móvil, por la calle
- [ ] Tableta o pantalla táctil (kiosco, sala de reuniones)
- [ ] Pantalla grande proyectada, delante de otras personas

**P6. ¿Voz o texto?**
- [ ] Sobre todo voz (manos ocupadas, accesibilidad, rapidez)
- [x] Mitad y mitad
- [ ] Sobre todo texto (oficina, ruido, privacidad)

**P7. ¿Cada cuánto lo usa?**
- [ ] Una vez, por curiosidad
- [ ] De vez en cuando, cuando le surge una pregunta
- [x] Cada semana, como herramienta de trabajo

**P8. ¿Cuánto dura una sesión típica?**
- [ ] 1 pregunta y se va
- [x] 2–4 preguntas encadenadas (follow-ups)
- [x] Una exploración larga que acaba en un informe

## 3. Qué espera de la respuesta

**P9. ¿Qué tiene que ver primero?** (ordena del 1 al 5)
- [1] La frase con la respuesta
- [3] El gráfico
- [4] El mapa
- [2] La tabla
- [5] La fuente y la consulta (confianza)

**P10. ¿Qué se lleva al acabar?** (varias)
- [x] Nada, le basta con saberlo
- [x] Una imagen del gráfico (PNG/SVG)
- [x] Un Excel o CSV
- [x] Un informe PDF
- [ ] Una conexión a Power BI
- [ ] Un enlace para compartir

**P11. ¿Cuánto detalle técnico quiere ver sin pedirlo?**
- [x] Ninguno: SQL y alternativas, escondidas
- [ ] Un «com ho he calculat» plegado
- [ ] Todo a la vista: SQL, alternativas, niveles

**P12. ¿Qué es lo que más le haría desconfiar?** (una)
- [ ] Una cifra sin fuente
- [x] Un gráfico que no encaja con la pregunta
- [ ] Que tarde mucho sin decir qué hace
- [ ] Que no entienda bien el catalán hablado

## 4. Tono e identidad

**P13. ¿Qué tres palabras tiene que transmitir la interfaz?** (escoge tres)
- [x] Institucional / oficial
- [x] Cercana / amable
- [ ] Tecnológica / futurista
- [ ] Sobria / profesional
- [ ] Juguetona / sorprendente
- [ ] Rápida / directa
- [x] Transparente / fiable
- [ ] Catalana / de aquí

**P14. ¿Qué papel tiene el orbe?**
- [x] Protagonista: es la cara de VIDA y está siempre visible
- [ ] Solo en el inicio y mientras habla
- [ ] Decorativo: puede ser pequeño o desaparecer

**P15. Tema de color.**
- [ ] Claro
- [ ] Oscuro
- [x] Los dos, con interruptor

**P16. Una referencia visual que te guste** (web, app o producto) **y por qué.** Respuesta corta.

## 5. Demo y jurado

**P17. En el pitch, ¿para quién diseñamos?**
- [x] Para el jurado: impacto visual en 3 minutos
- [ ] Para el usuario real de P1: que el jurado se crea que lo usaría
- [ ] Para los dos, pero manda el usuario real

**P18. ¿Qué momento de la demo tiene que ser el «wow»?** (una)
- [x] Preguntar por voz y que el orbe responda
- [ ] El mapa de Catalunya con niveles
- [ ] El follow-up encadenado («I a Lleida?»)
- [x] Descargar el informe o el Excel
- [ ] La guarda bloqueando un ataque

**P19. ¿Qué quitarías de la pantalla actual?** Respuesta corta.
por ahora nada

**P20. ¿Qué falta?** Respuesta corta.
mejor calidad de graficos (mas impresionantes) y mapas 3D más faciles de entender

## 6. Brief del rediseño (contestado por Aimé y Jose, 12 dic)

**Lectura en una frase:** diseñamos para que el jurado vea en 3 minutos a un **ciudadano sin formación en datos** que pregunta por voz y entiende la respuesta, y para que el **técnico municipal** que prepara informes cada semana tenga el Excel y el PDF a un clic.

| Bloque | Respuesta del equipo | Qué cambia en la UI |
| --- | --- | --- |
| Usuario (P1–P4) | Principal: ciudadano curioso, no sabe de datos ni conoce las fuentes. Secundario: técnico de ayuntamiento o consejo comarcal que prepara informes | Vocabulario llano en catalán, sin jerga («mitjana», no «media aritmètica ponderada»). El SQL y la consulta técnica, plegados. La fuente se nombra en lenguaje llano («Dades de l'Idescat, 2024») |
| Aparato y modo (P5–P6) | Portátil u ordenador de oficina; mitad voz, mitad texto | Layout de escritorio (no hace falta optimizar para móvil). El micrófono (orbe) y el composer pesan lo mismo: los dos visibles siempre |
| Uso (P7–P8) | Semanal (el técnico); sesiones de 2–4 follow-ups o exploraciones largas que acaban en informe | Follow-ups sugeridos bajo la card. El informe de la conversación se ve sin buscarlo (botón en la cabecera de la conversación, no solo en la card) |
| Jerarquía (P9, P11) | Orden: **1 frase · 2 tabla · 3 gráfico · 4 mapa · 5 fuente**. Nada técnico a la vista: SQL y alternativas, escondidos | La card empieza por la frase. La tabla es compacta (primeras filas, «veure-ho tot» para el resto) y va antes que el gráfico. Mapa después. `QueryExplainer` y `VizSwitcher` plegados por defecto (las alternativas, tras un «Altres gràfics») |
| Salidas (P10) | Puede no llevarse nada, o PNG/SVG, Excel/CSV o PDF. Power BI no | En primer plano en la card: imagen, Excel y PDF. CSV y Parquet en el menú. Power BI, fuera del primer plano |
| Confianza (P12) | Lo que más desconfía: un gráfico que no encaja con la pregunta | El título del gráfico repite la pregunta en palabras llanas. El `motiu` del agente, visible en una línea bajo el gráfico (no solo en tooltip) |
| Tono y orbe (P13–P15) | Institucional, cercana y transparente. Orbe protagonista, siempre visible. Claro y oscuro con interruptor | (E14) Tokens nuevos en `theme/tokens.css` con una paleta sobria e institucional (no pastel juguetón), con esquinas y textos amables. El orbe nunca desaparece; en el chat sigue a la izquierda (D04) con un tamaño digno. Tema oscuro activo con interruptor (**D63**, sustituye la parte de D39 que lo dejaba fuera) |
| Demo (P17–P18) | Para el jurado: impacto visual. Momentos «wow»: preguntar por voz y que el orbe responda, y descargar el informe o el Excel | Se pule primero: (1) inicio con orbe → pregunta por voz → transición → card; (2) la descarga del PDF/Excel al final de la demo |
| Quitar / falta (P19–P20) | No se quita nada. Faltan gráficos más impresionantes y mapas 3D más fáciles de entender | Gráficos: animación de entrada, paleta nueva, etiquetas de valor, títulos claros (A23). Mapa 3D: leyenda de altura y color, cámara inicial que se entienda, etiquetas de las comarcas más altas y tooltip con el nombre y la cifra (J16) |

P16 (referencia visual) quedó sin contestar. Si alguien tiene una, la apunta en la descripción del PR de E14.

### Fichas del cliente objetivo

```
Marta · vecina de Manresa, 45 años · portátil de casa · voz y texto
Quiere: saber cómo está su comarca (paro, población) sin buscar en webs oficiales
Sabe: nada de datos; no conoce el Idescat
Se lleva: nada, o una imagen del gráfico para enviarla por WhatsApp
Desconfía si: el gráfico no tiene que ver con lo que ha preguntado
Pregunta típica: «Quanta gent hi ha a l'atur al Bages?»
```

```
Jordi · técnico del consejo comarcal del Pallars · ordenador de la oficina · mitad voz, mitad texto
Quiere: preparar el informe semanal en minutos, comparando comarcas y años
Sabe: Excel con soltura; no quiere ver SQL
Se lleva: Excel de la consulta y el PDF de la conversación
Desconfía si: el gráfico no encaja con la pregunta o falta la fuente en el PDF
Pregunta típica: «Evolució de la població del Pallars Sobirà des del 2015» → «I comparat amb el Pallars Jussà?»
```

Las preguntas típicas de las fichas se cruzan con las preguntas seguras del informe E2E de Gerard (`docs/19`, G13): la demo usa las que salen en los dos.
