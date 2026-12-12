# 22 · Datos disponibles: qué se puede preguntar a VIDA

Para preparar la demo y orientar las preguntas: qué datos hay en `data/vida.duckdb`, a qué nivel, de qué años y qué **no** hay. Todo lo que no salga aquí, VIDA lo responde como `fora_abast` o `sense_dades` (y está bien que lo haga).

Fuente de verdad: `data/catalog/*.yaml` (lo que lee el agente). Cifras comprobadas en la base el 12 dic 2026.

## 1. Resumen en una tabla

| Tema | Ámbito | Nivel más fino | Años | Tabla |
| --- | --- | --- | --- | --- |
| **Población** (total, hombres, mujeres) | Catalunya | Municipio (947) | 2009–2025, sin 2018 | `poblacio_municipis` |
| **Población** de toda Catalunya por año | Catalunya | Total | 2009–2025, sin 2018 | `v_poblacio_any` |
| **Población** (total, hombres, mujeres) | España | Municipio (8.132) | 1996–2026, sin 1997 | `poblacio_municipis_espanya` |
| **Edad** (edad simple y pirámide por grupos de 5 años) | Catalunya | Municipio | Solo 2026 | `piramide_edats`, `v_piramide_edats` |
| **Paro** (tasa de paro registral) | Catalunya | Municipio | 2023 y 2024 | `atur_municipis`, `v_atur_comarques` |
| **Renta** familiar disponible bruta (total, por habitante, índex) | Catalunya | Municipio de más de 5.000 hab. (470) | 2010–2023 | `renda_municipis` |
| **Renta** media (neta y bruta, por persona y por hogar, media y mediana por unidad de consumo) | España | Provincia (52) y comunidad (19) | 2015–2024 | `renda_provincies_espanya`, `renda_ccaa_espanya` |
| Territorio (para unir) | Catalunya / España | Municipio | Vigente | `dim_territori`, `dim_territori_espanya` |

Cuatro temas (**población, edad, paro y renta**) y dos ámbitos (**Catalunya** y **España**). Nada más.

## 2. Qué se puede preguntar, tema a tema

### Población

- **Catalunya:** por municipio, comarca, provincia o total; por sexo; evolución 2009–2025 (2018 no existe en la fuente). Mapa de comarcas y municipios.
- **España:** por municipio, provincia, comunidad autónoma o total; por sexo; evolución 1996–2026 (1997 no existe). Mapa de municipios, provincias y comunidades.
- Niveles (D62): al preguntar «per comarques» o «per províncies d'Espanya», VIDA ofrece los otros niveles con datos.
- Ejemplos: «Població per comarques el 2024», «Quins són els municipis més poblats del Vallès Occidental?», «Com ha evolucionat la població de Catalunya?», «Població per províncies d'Espanya el 2025», «Quines comunitats autònomes tenen més habitants?», «Evolució de la població de Madrid des del 2000».

### Edad (solo Catalunya)

- Población por edad simple (0–112) y por grupos de 5 años («0-4» … «85 i més»), por sexo, por municipio, comarca, provincia o total.
- **Solo el último año (2026):** no hay evolución por edad. Viene del registro del CatSalut, no del padrón: el total puede diferir un poco de la población del padrón.
- Ejemplos: «Com és la piràmide d'edats de Girona?», «Quanta gent de més de 65 anys viu a Lleida?».

### Paro (solo Catalunya)

- **Tasa de paro registral** anual por municipio, 2023 y 2024. Comarcas y provincias se calculan ponderando por población (no es una tasa oficial comarcal).
- No hay paro por sexo, edad ni sector, ni mensual, ni número de parados, ni la EPA. **No hay paro de España.**
- Ejemplos: «Compara l'atur per comarques entre 2023 i 2024», «Quins municipis del Bages tenen més atur?».

### Renta

- **Catalunya (Idescat):** renta familiar disponible bruta (RFDB) total, por habitante e índice (Catalunya = 100), 2010–2023, **solo municipios de más de 5.000 habitantes**. Comarcas y provincias se agregan desde esos municipios.
- **España (INE):** renta media neta y bruta, por persona y por hogar, y media y mediana por unidad de consumo, 2015–2024, **por provincia y por comunidad** (no por municipio). País Vasco y Navarra solo desde 2021.
- Son dos medidas distintas: no se compara la RFDB de un municipio catalán con la renta neta del INE.
- Ejemplos: «Quins municipis tenen més renda per habitant?», «Renda per habitant per comarques el 2023», «Quines comunitats autònomes tenen més renda per persona?», «Quines províncies tenen més renda per persona el 2024?».

## 3. Qué NO hay (y VIDA dirá que no lo tiene)

| Se pregunta por… | Qué pasa |
| --- | --- |
| Vivienda, sanidad, educación, turismo, empresas, medio ambiente, transporte, seguridad | Fuera de alcance |
| Paro de España o de cualquier sitio fuera de Catalunya | Fuera de cobertura |
| Paro por sexo, edad o sector; paro mensual; EPA | Fuera de cobertura |
| Edad o pirámide fuera de Catalunya, o de años anteriores a 2026 | Fuera de cobertura |
| Renta de municipios catalanes de menos de 5.000 habitantes | Sin datos (salen solo los grandes) |
| Renta de municipios de fuera de Catalunya | Fuera de cobertura (solo provincia y comunidad) |
| Barrios, distritos o secciones censales | Fuera de cobertura |
| Comarcas fuera de Catalunya | No existen en los datos (fuera de Catalunya, provincia y comunidad) |
| Nacionalidad, origen, migraciones | Fuera de cobertura |
| Población de 2018 (Catalunya) o de 1997 (España); renta de 2024–2025 en Catalunya | Sin datos de ese año |
| Previsiones o proyecciones | Fuera de alcance |

## 4. Reglas para escoger preguntas de demo

1. **Una pregunta, un tema de la §1.** Las que cruzan temas («renta y paro por comarca») son más frágiles.
2. **Nombra el nivel** («per comarques», «per províncies d'Espanya», «per comunitats autònomes»): así sale el mapa y la pregunta de niveles.
3. **Nombra el año** cuando haya muchos (población, renta). Si no, VIDA escoge el último.
4. **Catalunya con comarcas, España con provincias o comunidades.** «Atur per províncies d'Espanya» no existe; «Població per províncies d'Espanya» sí.
5. **Para enseñar la cobertura**, una pregunta fuera de alcance a propósito («Quants hospitals hi ha a Girona?») muestra que VIDA no se inventa nada.

## 5. Preguntas probadas con Aina real (12 dic, A19)

Los ejemplos de la §2 salen del catálogo. Estas preguntas se han pasado de verdad contra Aina, con las cifras comprobadas en DuckDB:

| Pregunta | Resultado | Tiempo |
| --- | --- | --- |
| «Població per províncies d'Espanya el 2025» | Pregunta de niveles («…i el total d'Espanya»); con «Consultar», Madrid 7.137.031, Barcelona 5.983.325; vistas Províncies, Comunitats y Espanya | 9 s + 16 s |
| «Població per comunitats autònomes el 2025» | Pregunta de niveles; Andalusia 8.666.412, Catalunya 8.146.265 | 10 s + 17 s |
| «Evolució de la població de Madrid des del 2000» | Línea: de 2.882.860 a 3.506.730 (+20,9 %) | 32 s + 15 s |
| «Quants habitants té Espanya el 2025?» | KPI: 49.114.494 | 13 s |
| «Quines comunitats autònomes tenen més renda per persona?» | Barras: País Vasco/Euskadi 19.995 € | 28 s |
| «Quina és la renda neta per persona a la província de Sevilla el 2024?» | KPI: 13.827 € | 15 s |
| «Població per comarques el 2024» (Catalunya) | Pregunta de niveles; mapa de 43 comarcas; Barcelonès 2.369.316 | 9 s + 15 s |
| «Quin és l'atur registrat per províncies d'Espanya?» | `sense_dades` (correcto: no hay paro de España) | 47 s |

**Lo que aún falla** (peticiones abiertas, ver `docs/12`):

- El nivel **Municipis** de la pregunta de niveles no sale casi nunca: la reescritura `A(nr)` devuelve SQL suelta en vez de JSON y `llm.generar_sql_directa` la rechaza. Desde este cambio se descarta solo ese nivel (antes caía toda la respuesta con «error intern»). En Catalunya se pierde también **Províncies**, que sale de municipios.
- Con provincias o comunidades de España el gráfico principal es **barras**, no el mapa: `visualitzacio.py` solo pone el mapa delante si la pregunta pide comarcas o municipios.
- Una vez (renta de Sevilla, con la SQL sin filtrar) el texto dio una cifra que no estaba en los datos (16.500 € en vez de 13.827 €) y la verificación de cifras no la paró. Con la SQL bien filtrada, correcta.
- El mensaje de «fora de cobertura» del agente aún dice «…renda municipal de Catalunya» y no menciona España.
