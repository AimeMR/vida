# 18 · Cuestionario: cliente objetivo para el rediseño de la UI

Lo rellenan las cuatro personas del equipo por separado, en 10 minutos y sin hablarlo antes. Si se puede, también una persona de fuera (mentor del reto o jurado). Después se juntan las respuestas en la §4. El resultado es el brief del rediseño, que Jose implementa en `p02-web/redisseny` (tarea R2 de `docs/12`).

Marca **una** opción salvo que se diga otra cosa. «Otra» siempre vale.

## 1. Quién usa VIDA

**P1. ¿Quién es el usuario principal?** (una)
- [ ] Ciudadano curioso, sin formación en datos
- [ ] Periodista o divulgador que busca una cifra y un gráfico para publicar
- [ ] Técnico de ayuntamiento o consejo comarcal que prepara informes
- [ ] Analista o investigador que luego sigue en Excel o Power BI
- [ ] Cargo político o directivo que necesita la respuesta en 10 segundos
- [ ] Docente o estudiante
- [ ] Otra:

**P2. ¿Y el secundario?** Escoge otro de la lista de P1, o «ninguno».

**P3. ¿Cuánto sabe de datos?**
- [ ] Nada: no distingue una media de una mediana
- [ ] Lee gráficos, pero no hace tablas
- [ ] Usa Excel con soltura
- [ ] Sabe SQL o Power BI

**P4. ¿Conoce las fuentes (Idescat, padrón, SEPE…)?**
- [ ] No sabe ni que existen
- [ ] Le suenan
- [ ] Las usa y quiere ver de dónde sale cada cifra

## 2. Contexto de uso

**P5. ¿Dónde y en qué aparato?** (una)
- [ ] Portátil o sobremesa, en la oficina
- [ ] Móvil, por la calle
- [ ] Tableta o pantalla táctil (kiosco, sala de reuniones)
- [ ] Pantalla grande proyectada, delante de otras personas

**P6. ¿Voz o texto?**
- [ ] Sobre todo voz (manos ocupadas, accesibilidad, rapidez)
- [ ] Mitad y mitad
- [ ] Sobre todo texto (oficina, ruido, privacidad)

**P7. ¿Cada cuánto lo usa?**
- [ ] Una vez, por curiosidad
- [ ] De vez en cuando, cuando le surge una pregunta
- [ ] Cada semana, como herramienta de trabajo

**P8. ¿Cuánto dura una sesión típica?**
- [ ] 1 pregunta y se va
- [ ] 2–4 preguntas encadenadas (follow-ups)
- [ ] Una exploración larga que acaba en un informe

## 3. Qué espera de la respuesta

**P9. ¿Qué tiene que ver primero?** (ordena del 1 al 5)
- [ ] La frase con la respuesta
- [ ] El gráfico
- [ ] El mapa
- [ ] La tabla
- [ ] La fuente y la consulta (confianza)

**P10. ¿Qué se lleva al acabar?** (varias)
- [ ] Nada, le basta con saberlo
- [ ] Una imagen del gráfico (PNG/SVG)
- [ ] Un Excel o CSV
- [ ] Un informe PDF
- [ ] Una conexión a Power BI
- [ ] Un enlace para compartir

**P11. ¿Cuánto detalle técnico quiere ver sin pedirlo?**
- [ ] Ninguno: SQL y alternativas, escondidas
- [ ] Un «com ho he calculat» plegado
- [ ] Todo a la vista: SQL, alternativas, niveles

**P12. ¿Qué es lo que más le haría desconfiar?** (una)
- [ ] Una cifra sin fuente
- [ ] Un gráfico que no encaja con la pregunta
- [ ] Que tarde mucho sin decir qué hace
- [ ] Que no entienda bien el catalán hablado

## 4. Tono e identidad

**P13. ¿Qué tres palabras tiene que transmitir la interfaz?** (escoge tres)
- [ ] Institucional / oficial
- [ ] Cercana / amable
- [ ] Tecnológica / futurista
- [ ] Sobria / profesional
- [ ] Juguetona / sorprendente
- [ ] Rápida / directa
- [ ] Transparente / fiable
- [ ] Catalana / de aquí

**P14. ¿Qué papel tiene el orbe?**
- [ ] Protagonista: es la cara de VIDA y está siempre visible
- [ ] Solo en el inicio y mientras habla
- [ ] Decorativo: puede ser pequeño o desaparecer

**P15. Tema de color.**
- [ ] Claro
- [ ] Oscuro
- [ ] Los dos, con interruptor

**P16. Una referencia visual que te guste** (web, app o producto) **y por qué.** Respuesta corta.

## 5. Demo y jurado

**P17. En el pitch, ¿para quién diseñamos?**
- [ ] Para el jurado: impacto visual en 3 minutos
- [ ] Para el usuario real de P1: que el jurado se crea que lo usaría
- [ ] Para los dos, pero manda el usuario real

**P18. ¿Qué momento de la demo tiene que ser el «wow»?** (una)
- [ ] Preguntar por voz y que el orbe responda
- [ ] El mapa de Catalunya con niveles
- [ ] El follow-up encadenado («I a Lleida?»)
- [ ] Descargar el informe o el Excel
- [ ] La guarda bloqueando un ataque

**P19. ¿Qué quitarías de la pantalla actual?** Respuesta corta.

**P20. ¿Qué falta?** Respuesta corta.

## 6. Cómo se convierte en brief

Aimé junta las respuestas en esta tabla y la pasa a Jose. Si hay empate en P1 o P17, se decide en 5 minutos en el chat del equipo.

| Bloque | Respuesta del equipo | Qué cambia en la UI |
| --- | --- | --- |
| Usuario principal y secundario (P1–P4) | | Vocabulario, cuánto se explica, si el SQL se ve |
| Aparato y modo (P5–P6) | | Layout (escritorio, móvil, kiosco o proyector), tamaño de letra y de botones, peso del micrófono frente al composer |
| Uso (P7–P8) | | Historial a la vista o no, follow-ups sugeridos, informe destacado |
| Jerarquía de la respuesta (P9, P11) | | Orden dentro de la card: frase → gráfico → tabla → fuente; qué va plegado |
| Salidas (P10) | | Qué botones van en primer plano en la card y cuáles en el menú |
| Confianza (P12) | | Fuente siempre visible, estados de carga con texto, frases puente |
| Tono y orbe (P13–P15) | | Tokens de color y tipografía (`theme/tokens.css`), tamaño y sitio del orbe |
| Demo (P17–P18) | | Qué pantalla se pule primero |

**Ficha del cliente objetivo** (una por usuario, máximo dos):

```
Nombre ficticio · rol · aparato · voz/texto
Quiere: …
Sabe: …
Se lleva: …
Desconfía si: …
Pregunta típica: «…»
```

Las preguntas típicas de la ficha se cruzan con las preguntas seguras del informe E2E de Gerard (`docs/19`, G13): la demo usa las que salen en los dos.
