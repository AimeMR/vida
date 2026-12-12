# 26 · Casos d'ús i públic objectiu

Per a qui és VIDA, quin problema li resol i què pot fer avui amb les dades carregades. Pensat per al jurat i el pitch: cada cas porta una pregunta **provada amb Aina real** i el que la persona s'emporta. Parteix de les fitxes de client de [`docs/18`](18-cuestionario-cliente-objetivo.md) §6 (D63) i de les dades de [`docs/22`](22-datos-disponibles.md); les preguntes surten de `docs/22` §5 i de [`docs/24`](24-guio-demo.md) §3–§4. La §6 recull cap on es podria fer créixer VIDA.

> Aquest document és en català (excepció a la regla de documentació en castellà) perquè va dirigit al jurat i al pitch.

## 1. El problema

Les dades obertes de Catalunya i d'Espanya existeixen (Idescat, INE, Generalitat), però estan repartides en portals, taules i codis que només entén qui ja sap buscar-les. Una veïna que vol saber com està la seva comarca, o un tècnic que ha de preparar un informe per dilluns, hi perd hores o s'hi rendeix.

**VIDA ho resol amb una pregunta en català, per veu o per escrit.** Respon amb una frase planera, una taula, el gràfic o el mapa adequat i la font oficial. El model mai no s'inventa xifres: tots els números surten de la base de dades i els calcula el backend.

## 2. Públic objectiu

| Perfil | Prioritat | Què necessita | Com fa servir VIDA | Què s'emporta |
| --- | --- | --- | --- | --- |
| **Marta**, veïna de Manresa, 45 anys | Principal (`docs/18`) | Saber com està la seva comarca sense buscar en webs oficials. No en sap, de dades | Veu i text al portàtil de casa; preguntes soltes | Res, o la imatge del gràfic per enviar-la per WhatsApp |
| **Jordi**, tècnic d'un consell comarcal | Secundari (`docs/18`) | Preparar l'informe setmanal en minuts, comparant comarques i anys | Meitat veu, meitat text a l'oficina; sessions de 2–4 preguntes encadenades | L'Excel de la consulta i el PDF de la conversa |
| **Laia**, periodista d'un mitjà local | Ampliat | Comprovar ràpid una xifra que ha dit algú abans de publicar-la | Mode comprovador («Comprova-ho») amb la frase tal qual | El veredicte amb la xifra real, la diferència i la font |
| **Pau**, professor de secundària (geografia) | Ampliat | Ensenyar el territori amb dades reals i mapes que s'entenguin a classe | Projecta la pantalla i pregunta en veu alta amb l'alumnat | Mapes i gràfics en imatge per als apunts |
| **Núria**, analista d'una entitat o d'un ajuntament | Ampliat | Situar Catalunya davant la resta de comunitats i províncies d'Espanya | Preguntes per província o comunitat autònoma, amb any | Mapa d'Espanya, Excel i PDF |

Els perfils ampliats aprofiten el que va arribar després de `docs/18`: les dades de l'INE de tot Espanya (A19) i el mode comprovador (`docs/23`, D65).

## 3. Casos d'ús

Estat: ✅ provat amb Aina real (passa en totes les passades) · 🟡 funciona amb matisos (s'indiquen).

| # | Cas | Perfils | Pregunta d'exemple | Què veu | Dades | Estat |
| --- | --- | --- | --- | --- | --- | --- |
| CU-01 | **Saber una xifra concreta** | Marta, Laia | «Quina era la població de Barcelona el 2023?» | Xifra destacada (1.660.122) i resposta parlada | `poblacio_municipis` | ✅ 3/3 |
| CU-02 | **Veure el territori en un mapa** | Marta, Pau, Jordi | «Mostra un mapa de la població per comarques el 2024» · «Taxa d'atur per comarques el 2024» | Mapa de les 43 comarques (pla o en relleu), amb llegenda i les tres més altes etiquetades | `poblacio_municipis`, `v_atur_comarques` | ✅ 3/3 |
| CU-03 | **Seguir una evolució** | Jordi, Pau | «Com ha evolucionat la població de Catalunya?» · «Evolució de Girona 2015–2023» | Línia amb tots els anys | `v_poblacio_any`, `poblacio_municipis` | ✅ 2/2 |
| CU-04 | **Encadenar preguntes** | Jordi | Després del mapa del 2024: «I el 2023?» | La mateixa consulta, un altre any, sense repetir la pregunta | La de la pregunta anterior | ✅ 3/3 |
| CU-05 | **Comparar amb Espanya** | Núria, Pau | «Població per comunitats autònomes el 2025» · «Població per províncies d'Espanya el 2025» · «Evolució de la població de Madrid des del 2000» | Mapa d'Espanya (19 comunitats o 52 províncies) o línia | `poblacio_municipis_espanya` | ✅ |
| CU-06 | **Comparar la renda** | Núria | «Quina és la renda neta per persona a la província de Sevilla el 2024?» · «Quines comunitats autònomes tenen més renda per persona?» | Xifra o mapa d'Espanya | `renda_provincies_espanya`, `renda_ccaa_espanya` | 🟡 cal dir «renda neta»: si no, el model tria neta o bruta |
| CU-07 | **Comprovar una dada que se sent** | Laia, Marta | «Barcelona té 2 milions d'habitants» · «Madrid té el doble d'habitants que Barcelona» | Veredicte (**No és correcte**: 1.713.247, +16,7 % · **És correcte**: 2,02 vegades) amb la xifra dita al costat de la real | Les de població i renda | ✅ 3/3 |
| CU-08 | **Endur-se el resultat** | Jordi, Núria, Marta | Botó «Informe PDF» de la conversa · descàrrega d'Excel o d'imatge | PDF amb portada, resum i una pàgina per consulta (gràfic o **mapa**, taula, consulta i fonts); Excel o CSV de les dades; PNG o SVG del gràfic | Les de la conversa | ✅ 3/3 |
| CU-09 | **Saber què hi ha i què no** | Tothom | «Quines dades tens?» · «Accidents de trànsit a Barcelona el 2024» | Llista de temes i anys en < 1 s · resposta de fora d'abast amb preguntes suggerides | Catàleg | ✅ |
| CU-10 | **Preguntar amb la veu** | Marta, Pau | Qualsevol de les anteriors, tocant l'orbe | L'orbe escolta, pensa i respon en veu alta en català | — | ✅ 3/3 |

### Què pregunta cada perfil (recorreguts)

- **Marta:** CU-10 → CU-02 («Taxa d'atur per comarques el 2024») → mira el Bages al mapa → descarrega la imatge.
- **Jordi:** CU-03 («Evolució de Girona 2015–2023») → CU-04 («I el 2023?» sobre el mapa de comarques) → CU-08 (Excel i PDF).
- **Laia:** CU-07 («Barcelona té 2 milions d'habitants») → copia la xifra real i la font.
- **Pau:** CU-02 a classe → CU-05 («Població per comunitats autònomes el 2025») → imatge del mapa per als apunts.
- **Núria:** CU-05 → CU-06 («renda neta» per comunitats) → CU-08 (PDF amb el mapa d'Espanya).

## 4. Límits honestos

VIDA diu que no té la dada en lloc d'inventar-se-la. El que **no** cobreix avui és a `docs/22` §3; el que més afecta els perfils:

| Perfil | Pregunta natural que encara no funciona | Per què | Què preguntar-hi en lloc seu |
| --- | --- | --- | --- |
| Marta | «Quanta gent hi ha a l'atur al Bages?» | La dada és una **taxa** d'atur, no un nombre de persones | «Taxa d'atur per comarques el 2024» |
| Jordi | «Evolució de la població del Pallars Sobirà des del 2015» | Va fallar a les proves de punta a punta (`docs/19`) | «Evolució de Girona 2015–2023» |
| Núria | «Atur per províncies d'Espanya» | No hi ha atur d'Espanya (SEPE pendent, A19 extra) | Població o renda per província |
| Núria | Renda de municipis de fora de Catalunya | Només província i comunitat | «Renda neta per província» |
| Tothom | Habitatge, sanitat, educació, turisme, empreses | Fora d'abast | «Quines dades tens?» |

Anys sense dades: població de Catalunya del 2018, població d'Espanya del 1997 i renda catalana del 2024–2025. La piràmide d'edats és només del 2026 i només de Catalunya.

## 5. Per què importa (per al pitch)

- **Dades públiques a l'abast de tothom:** sense saber què és l'Idescat ni com es diu la taula.
- **En català i amb la veu:** pensat per a qui no escriu consultes, amb els models de veu d'Aina.
- **Confiança:** cada número surt de la base de dades oficial i porta la seva font; el comprovador desmenteix xifres falses amb dades.
- **De la dada a l'informe:** el tècnic surt amb un Excel o un PDF llest, amb mapes, en minuts.

## 6. Cap on pot créixer VIDA

El que fa VIDA no depèn de les dades de població: és una manera de **parlar amb qualsevol base de dades estructurada**. Afegir-ne una de nova vol dir carregar-la i descriure-la al catàleg (un fitxer YAML per taula), sense tocar l'agent. Aquestes són les extensions que el disseny ja permet, de més a prop a més lluny.

### 6.1 Per què el disseny ho permet

| Peça actual | Què vol dir per a una extensió |
| --- | --- |
| **Catàleg declaratiu** (`data/catalog/*.yaml`) | Cada font nova és una taula més amb descripció, columnes, unitats i nivells. L'agent l'aprèn llegint el catàleg |
| **Arquitectura hexagonal** (ports i adaptadors) | Canviar DuckDB per PostgreSQL, SQL Server o un magatzem de dades és un adaptador nou; la resta no canvia |
| **Guarda SQL** (només lectura, llista blanca de taules) | Ja limita què pot consultar l'agent: és la base per donar permisos per usuari o per rol |
| **El model no veu les dades** | El model rep l'esquema i com a molt 20 files de mostra; els càlculs es fan a la base de dades. Les dades sensibles no surten cap a fora en bloc |
| **Models d'Aina, oberts i en català** | Es poden allotjar dins la infraestructura de qui els fa servir (el BSC ja els serveix); res obliga a enviar res a un núvol estranger |
| **Comprovador** | El mateix mecanisme serveix per validar qualsevol afirmació contra qualsevol taula |

### 6.2 Més dades obertes (curt termini)

- **Completar Espanya:** atur del SEPE i renda municipal de l'INE (ja planificat, A19 fases 2 i 3).
- **Temes que avui són fora d'abast:** habitatge (preu del lloguer, Incasòl), turisme (places i pernoctacions), educació (centres i matrícula), salut (indicadors agregats de CatSalut), mobilitat i medi ambient (qualitat de l'aire).
- **Dades municipals de portals oberts:** Open Data BCN, AOC i els portals de transparència dels ajuntaments.

### 6.3 VIDA privada per a organitzacions (mitjà termini)

La mateixa VIDA, instal·lada dins una organització i connectada a **les seves pròpies bases de dades**, sense que les dades surtin de casa seva.

| Qui | Amb quines dades | Què pregunta | Què guanya |
| --- | --- | --- | --- |
| **Ajuntament o consell comarcal** | Padró intern, tributs, incidències de la via pública, ajuts socials | «Quantes incidències d'enllumenat hi ha hagut aquest mes per barri?» | Informes del ple en minuts; el regidor pregunta sense dependre del departament d'informàtica |
| **Empresa (pime o gran)** | ERP, vendes, estoc, CRM | «Quines botigues han venut menys que l'any passat aquest trimestre?» | Direcció i comercials consulten les dades sense saber SQL ni esperar un informe de BI |
| **Hospital o centre de salut** | Activitat agregada: llistes d'espera, ocupació, urgències | «Com ha evolucionat el temps d'espera a urgències aquest hivern?» | Gestió amb dades al moment, sense que el model vegi cap historial individual |
| **Universitat o escola** | Matrícula, rendiment, abandonament | «Quins graus tenen més abandonament al primer curs?» | Equips de direcció i qualitat amb respostes ràpides i amb font |
| **Mitjà de comunicació** | Dades obertes més les seves bases d'hemeroteca | «És cert que l'atur juvenil ha baixat a la meva comarca?» | Verificació de dades abans de publicar, amb la xifra i la font |

**Què caldria afegir per fer-ho privat:**

1. **Instal·lació a casa del client** (on-premise o núvol propi), amb els models d'Aina allotjats a la mateixa infraestructura.
2. **Inici de sessió i rols** (avui no n'hi ha a la demo): cada usuari només veu les taules del seu departament. La guarda SQL ja és el lloc on aplicar-ho.
3. **Connectors** a les bases de dades del client en lloc de la ingesta de dades obertes.
4. **Registre d'auditoria:** qui ha preguntat què i quina consulta s'ha executat.
5. **Catàleg propi** amb el vocabulari intern de l'organització («botiga», «expedient», «servei»).

### 6.4 Nous canals i usos (llarg termini)

- **Telèfon i altaveus intel·ligents:** la gent gran o qui no fa servir pantalles pregunta per telèfon i VIDA respon en veu, en català.
- **Alertes:** «avisa'm si l'atur de la meva comarca puja més d'un punt» (consultes programades sobre les mateixes taules).
- **Informes periòdics automàtics:** el PDF del tècnic, generat cada dilluns sense demanar-lo.
- **API per a tercers:** altres aplicacions (webs municipals, xatbots) fan preguntes a VIDA i reben la resposta amb gràfic i font.
- **Altres llengües cooficials:** el mateix flux amb models en basc o gallec per a la resta de l'Estat.
- **Comprovador públic:** una eina oberta de verificació de xifres per a mitjans i ciutadania en període electoral.

### 6.5 Què no canvia en cap extensió

- El model **mai no s'inventa números**: només redacta a partir del que calcula la base de dades.
- Cada resposta porta la **font** i la consulta que l'ha generada.
- Les consultes són **només de lectura**: VIDA no pot modificar ni esborrar dades.
