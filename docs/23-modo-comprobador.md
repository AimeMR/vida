# 23 · Mode comprovador: verificar una dada que afirma l'usuari

Pla perquè VIDA comprovi una afirmació amb dades («Barcelona té 2 milions d'habitants», «a Madrid es cobra més que a Catalunya»). Serveix sobretot per a les dades que la gent acostuma a dir malament. Estat: **implementat (versió 1)** (D65). Tot ho fa l'Aimé a la branca `p17-comprovador/implementacio` (tasques A25–A31 de `docs/12`). Segueix les regles de sempre: el backend calcula i decideix el veredicte, l'LLM no inventa números, només s'afegeixen camps opcionals al contracte.

## 1. Què fa

L'usuari diu o escriu una afirmació amb una dada. VIDA:

1. Reconeix que és una afirmació, no una pregunta.
2. Treu de la frase què s'afirma: territori, mesura, any, valor i unitat.
3. Busca el valor real amb el mateix agent SQL de sempre.
4. Compara en Python i dona un veredicte: **cert**, **aproximat**, **fals** o **no comprovable**.
5. Ho explica en una frase i ho pinta: valor dit davant de valor real, la font i l'any.

Exemple de resposta: «No ben bé. Barcelona tenia 1.713.247 habitants el 2025 (Idescat), un 14 % menys dels 2 milions que dius.»

Només es comprova el que és a [docs/22](22-datos-disponibles.md): població, edat, atur i renda de Catalunya, i població i renda d'Espanya. La resta és **no comprovable** amb el motiu («no tinc dades d'atur d'Espanya»), mai «fals».

## 2. Tipus d'afirmació

| Tipus | Exemple | Què es compara |
| --- | --- | --- |
| `valor` | «Catalunya té 8 milions d'habitants» | Un número contra el valor real |
| `comparacio` | «A Madrid hi ha més renda que a Catalunya» | L'ordre entre dos territoris (i la diferència) |
| `ranquing` | «Barcelona és la ciutat més poblada d'Espanya» | La posició al rànquing |
| `tendencia` | «La població de Girona baixa cada any» | El signe de l'evolució en el període |

Per a la primera versió n'hi ha prou amb `valor` i `comparacio`, que cobreixen gairebé tots els errors habituals. `ranquing` i `tendencia` venen després.

## 3. Com encaixa al pipeline (`docs/08`)

```
Fase 2A catdecide-1 ── intencio = "afirmacio" ──┐
                                                ▼
            Extracció A(nr) → Afirmacio (JSON) ── camps que falten → aclariment (text)
                                                ▼
            Pregunta reformulada («Quina és la població de Barcelona el 2025?»)
                                                ▼
            Fase 3 agent SQL (sense canvis) → Resultat
                                                ▼
            domain/comprovacio.py → Comprovacio (veredicte, diferència, any fet servir)
                                                ▼
            Fase 4: l'LLM redacta amb fets + Comprovacio; gràfic amb el valor dit marcat
```

- **Detecció.** Una regla en Python, `comprovacio.es_afirmacio()`: no és pregunta ni ordre, anomena una mesura, té verb i porta una xifra o una comparació. Encerta 18 de 18 frases de prova. A això s'hi suma la intenció `afirmacio` de Fase 2A: n'hi ha prou que ho digui una de les dues. `catdecide-1` només en va encertar 5 d'11 a la prova real (A27), amb confiança baixa i sense `decided`, així que tota sola no basta. També es pot forçar amb el botó «Comprova-ho» (`mode: "comprovar"`). Per veu n'hi ha prou amb la frase: «És cert que…?», «He llegit que…».
- **Extracció.** Una crida `A(nr)` amb un prompt nou, `extreure_afirmacio.md`, que retorna:

  ```json
  {"tipus":"valor","territoris":["Barcelona"],"mesura":"poblacio","any":null,
   "valor":2000000,"unitat":"habitants","comparador":"igual"}
  ```

  `valor` ja surt normalitzat pel model, però Python el torna a llegir de la frase («2 milions», «el 20 %», «uns 17.000 euros») per no fiar-se només del model. Amb Aina real (A27) l'extracció surt bé en 9 de 9 frases, en uns 2 s. Té dues fallades que A28 corregeix en Python: el comparador («uns» arriba com a `igual`) i «la de Madrid» en una frase de províncies (arriba com a «Comunidad de Madrid»). Si falta el territori o la mesura, es demana amb un `aclariment` de tipus `text`, com ara.
- **Consulta.** Es reformula l'afirmació com a pregunta i es passa a l'agent de Fase 3 tal qual. Així s'aprofita tot el que ja funciona: catàleg, guarda SQL, nivells i Catalunya/Espanya.
  Excepció (A28): la **població** (municipi, província, Catalunya, Espanya) i la **renda d'Espanya** (comunitat o província) van amb SQL determinista (`passos/comprovacio.resultat_directe`), de l'últim any. Amb Aina real l'agent fallava justament en aquests casos: agrupava per any, retornava només `MAX(periode)` o barrejava ciutat i província. Si falta algun territori, la pregunta torna a l'agent. Si la frase no diu el nivell, Espanya fa servir municipi per a població i comunitat o província per a la renda (`nivell_de`).
- **Veredicte.** El decideix Python, mai l'LLM (§4).
- **Redacció.** L'LLM rep els `fets` i la `Comprovacio`. La verificació numèrica de Fase 4 accepta el valor afirmat i la diferència encara que se citin al costat del territori (`fets` `afirmat` i `diferencia`). L'etiqueta del veredicte («**No és correcte.**») la posa el backend davant del text. Amb `no_comprovable` no es fa servir el text de l'LLM: es dona el motiu, perquè no jutgi l'afirmació sense dades.

## 4. Veredicte (`domain/comprovacio.py`, pur)

| Mesura | `cert` | `aproximat` | `fals` |
| --- | --- | --- | --- |
| Recomptes (població, habitants) | diferència ≤ 2 % | ≤ 10 % | > 10 % |
| Euros (renda) | ≤ 3 % | ≤ 10 % | > 10 % |
| Percentatges (taxa d'atur) | ≤ 0,3 punts | ≤ 1 punt | > 1 punt |
| `comparacio` / `ranquing` / `tendencia` | l'ordre o el signe coincideixen | — | no coincideixen |

A més:

- **Arrodoniments que s'accepten.** «8 milions» per a 8.124.126 és `cert` (1,5 %), i «47 milions» per a 49.114.494, `aproximat` (4,3 %). Amb «uns», «gairebé»… (`aprox`), `cert` arriba fins a la tolerància d'`aproximat`. Amb «més de» o «menys de», `cert` si es compleix i `aproximat` si falla per poc.
- **Any.** Sense any, es fa servir l'últim disponible i es diu. Si l'any demanat no existeix, es fa servir el més proper i s'avisa («no tinc el 2026; el 2025 era…»).
- **Font.** Si hi ha dues fonts amb xifres diferents, es fa servir la de l'àmbit i se cita: Idescat per a Catalunya, INE per a Espanya. Exemple real: Barcelona 2025 té 1.713.247 habitants segons l'Idescat i 1.731.649 segons l'INE.
- **Ciutat o província.** Si el territori és ambigu (Barcelona ciutat o província), es comproven tots dos nivells. El veredicte és el del que s'hi acosta més, i s'esmenta l'altre: molts errors venen d'aquí.
- **No comprovable.** Si no hi ha dades, si la mesura no és al catàleg o si l'afirmació és una opinió («es viu millor a Girona»).

## 5. Dades que acostumen a dir-se malament (per a la demo)

Totes són a la base; les xifres estan comprovades a DuckDB el 12 des 2026.

| Afirmació típica | Dada real | Veredicte esperat |
| --- | --- | --- |
| «Barcelona té 2 milions d'habitants» | 1.713.247 (2025, Idescat); la província, 5.959.941 | `fals` (diu un 16,7 % més), amb la província esmentada |
| «Catalunya té 8 milions d'habitants» | 8.124.126 (2025) | `cert` (1,5 %) |
| «Espanya té 47 milions d'habitants» | 49.114.494 (2025) | `aproximat` (xifra antiga, −4 %) |
| «Madrid té el doble d'habitants que Barcelona» | 3.506.730 davant de 1.731.649 (INE 2025): 2,02 vegades | `cert` |
| «La província de Barcelona és més poblada que la de Madrid» | 5.983.325 davant de 7.137.031 | `fals` |
| «A Catalunya es cobra més que a Madrid» | Renda neta per persona: 17.282 € davant de 19.277 € (2024) | `fals` |
| «Andalusia és la comunitat amb menys renda» | 13.342 €; Extremadura, 13.177 € | `fals` per poc: Extremadura és per sota |
| «València és la tercera ciutat d'Espanya» | 840.792, tercera després de Madrid i Barcelona | `cert` (`ranquing`, fase 2) |
| «L'atur d'Espanya és del 20 %» | No hi ha atur d'Espanya | `no comprovable` |

## 6. Contracte (només camps opcionals; commit propi a `p17-comprovador/implementacio`, D65)

- `POST /consultes`: `mode?: ModeConsulta` (`preguntar` | `comprovar`, per defecte `preguntar`).
- `Resposta.comprovacio?: Comprovacio | null` (✅ A25):

  ```yaml
  Comprovacio:
    afirmacio: string             # la frase tal com s'ha entès
    tipus: [valor, comparacio, ranquing, tendencia]
    veredicte: [cert, aproximat, fals, no_comprovable]
    valor_afirmat: number|null
    valor_real: number|null
    unitat: string|null           # habitants, €, %, vegades
    diferencia_pct: number|null   # (afirmat − real) / real × 100
    diferencia_punts: number|null # només en percentatges
    any: integer|null             # any fet servir
    font: string|null             # id de Font
    valors: ValorComprovat[]      # {territori, nivell?, valor}: els dos d'una comparació, o ciutat i província
    motiu: string|null            # p. ex. «no tinc el 2026; s'ha fet servir el 2025»
  ```

- Sense estats nous: la resposta continua sent `ok`, `aclariment` o `sense_dades`. El veredicte va només a `comprovacio`. Un client vell veu una resposta normal.
- Fixtures: `resposta_comprovacio.json` (Barcelona, `fals`) i `resposta_comprovacio_cert.json` (Madrid el doble que Barcelona, `cert`).

## 7. Interfície i veu

- **Targeta.** Damunt de la frase, una etiqueta amb el veredicte (color i icona: verd ✓, ambre ≈, vermell ✗, gris ?), i a sota «Dit: 2 milions · Real: 1.713.247 (2025) · +16,7 %». El text de les etiquetes va a `theme/textos/`.
- **Gràfic.** Barres o KPI amb una línia de referència al valor afirmat (`markLine` d'ECharts). En `comparacio`, dues barres amb la diferència marcada.
- **Composer.** Interruptor o botó «Comprova-ho» que envia `mode: "comprovar"`.
- **Veu.** Primer el veredicte i després la dada: «No ben bé: Barcelona té un milió set-cents mil habitants».

## 8. Repartiment (D65)

Totes les tasques del mode comprovador són de l'**Aimé**, que per a elles pot modificar **qualsevol fitxer** del repo (backend, frontend, contracte, prompts i gràfics), encara que el seu responsable a `docs/12` §1 sigui un altre. Va tot en una sola branca, `p17-comprovador/implementacio`, que surt de `fase/i4-visual` i torna per PR. El canvi de contracte va en el seu propi commit, com sempre. Si canvia un fitxer d'un altre responsable, se l'avisa al PR.

## 9. Riscos

- **Falsos positius de la detecció.** «Barcelona té 2 milions?» és una pregunta. En cas de dubte es tracta com a pregunta i es respon amb la dada, que ja deixa veure si l'afirmació era certa.
- **Extracció del valor.** Les quantitats en català parlat («un milió i mig», «quatre de cada deu») necessiten un normalitzador en Python. Es comença amb milions, milers, percentatges i euros.
- **To.** «Fals» pot sonar brusc a la demo: a la UI s'escriu «No és correcte» i, per veu, «No ben bé».
- **Temps.** Hi ha una crida `A(nr)` més que en una pregunta normal (uns 2–3 s). Si cal, es pot ajuntar amb la de Fase 2A.

## 10. Pla d'implementació

Primera versió: tipus `valor` i `comparacio`, per text i veu. `ranquing` i `tendencia` queden per a després (§10.5). Totes les tasques són de l'Aimé (D65), a la branca `p17-comprovador/implementacio`, una tasca per commit (`A26: …`).

### 10.1 Tasques

| ID | Què | Fitxers | Depèn de | Fet quan |
| --- | --- | --- | --- | --- |
| **A25** | Contracte (§6): `NovaConsulta.mode`, `Resposta.comprovacio`, `Comprovacio`. Fixtures `resposta_comprovacio.json` (Barcelona, `fals`) i `resposta_comprovacio_cert.json` (Madrid el doble, `cert`). `make contract && make types`. Models pydantic `Comprovacio` i `Afirmacio`. Commit propi | `openapi.yaml`, `fixtures/`, `schema.d.ts`, `domain/models.py` | — | `make contract` en verd; els dos fixtures validen |
| **A26** | `domain/comprovacio.py` pur: `llegir_quantitat()` («2 milions», «8,1 M», «el 20 %», «uns 17.000 €»), `veredicte()` amb la taula de §4, `pregunta_de(afirmacio)` i `comprovar(afirmacio, resultat, fets)` → `Comprovacio` | `domain/comprovacio.py` | A25 | Els 9 casos de §5 donen el veredicte esperat amb resultats de DuckDB (script a `apps/api/scratch/`) |
| **A27** | Intenció `afirmacio` al triatge de Fase 2A (i que `dades` esmenti Espanya). Prompt `extreure_afirmacio.md` i `extreure_afirmacio(frase) → Afirmacio` a `AgentLLMPort`, amb el seu fake. La verificació de xifres de Fase 4 accepta `valor_afirmat` | `aina/decide.py`, `aina/llm.py`, `prompts/`, `ports.py`, `fakes/llm.py` | A25 | Les 9 frases de §5 es detecten i s'extreuen bé amb Aina real; «Barcelona té 2 milions?» continua sent `dades` |
| **A28** | Branca de comprovació a `RespondrePregunta`: `mode == "comprovar"` o intenció `afirmacio` → extreure, `pregunta_de`, agent de Fase 3, `comprovar`. Si falta territori o mesura, `aclariment` de tipus `text`. Sense dades, `no_comprovable`. La `Comprovacio` va a la síntesi i a la `Resposta` | `respondre_pregunta.py` | A26, A27 | Amb `make fakes` surt el fixture; amb Aina real, els 9 casos de punta a punta ✅ (9/9, A28) |
| **A29** | Etiqueta del veredicte damunt de la frase (`ComprovacioBadge.tsx`: ✓ verd, ≈ ambre, ✗ vermell, ? gris, amb «Dit · Real · diferència · any · font»). Botó «Comprova-ho» al composer amb `mode: "comprovar"`. Textos a `theme/textos/` | `chat/`, `composer/`, `theme/textos/`, `api/mocks/`, `state/` si cal | A25 | Amb `make mocks`, els dos fixtures es veuen bé en clar i en fosc |
| **A30** | Línia de referència (`markLine`) amb el valor afirmat en barres i KPI. Per veu, el veredicte davant de la primera frase («No ben bé: …») | `answer/chartFactory/barres.ts`, `answer/KpiView.tsx`, `passos/veu.py` | A25 | Amb `make mocks`, la línia apareix amb l'etiqueta «Dit: 2 milions» |
| **A31** | Bateria de §5 amb Aina real, dues passades, per text i veu; resultats a §11 d'aquest document | `docs/23` | A28–A30 | 9/9 veredictes correctes totes dues vegades i menys de 30 s |

### 10.2 Ordre

```
A25 contracte ─► A26 comprovacio.py ─► A27 intenció + extracció ─► A28 cas d'ús
             └─► A29 etiqueta + botó (mocks) ─► A30 línia + veu ───────────────┴─► A31 bateria real
```

1. **A25** primer: el contracte desbloqueja la resta.
2. **A26 → A27 → A28**: el backend, provant amb fakes i després amb Aina real.
3. **A29 i A30**: el frontend amb mocks; es poden intercalar mentre Aina respon.
4. **A31** al final, amb tot junt. Després, PR a `fase/i4-visual`.

### 10.3 Detalls que convé fixar abans de començar

- **Afirmació → pregunta.** `pregunta_de()` fa servir plantilles fixes per tipus, sense LLM: `valor` → «Quina és la {mesura} de {territori} el {any|darrer any}?»; `comparacio` → «Compara la {mesura} de {t1} i {t2} el {any}». Així la SQL surt pel camí que ja funciona.
- **Triar el valor real.** Amb una fila (KPI), la seva única mesura. Amb diverses files, la fila el nom de la qual coincideix amb el territori i la columna el nom de la qual conté la mesura (`poblacio`, `renda_neta_persona`, `taxa_atur`). Si no es troba, `no_comprovable` amb el motiu «no he trobat la dada exacta», mai un veredicte inventat.
- **Ciutat o província (§4).** La versió 1 només ho detecta per a Barcelona, Girona, Lleida, Tarragona, Madrid, Sevilla i València. Llança una segona consulta de nivell `provincia` amb la SQL d'agregació de D62 (`domain/nivells.py`), sense LLM.
- **Nivells D62.** En mode comprovador no es pregunta per nivells (`preguntar_nivells=false`).
- **Historial.** La resposta es desa com qualsevol altra; un seguiment (*follow-up*, «i a Girona?») torna al mode normal.

### 10.4 Estimació

| Tasca | Hores |
| --- | --- |
| A25 | 1 |
| A26 | 3 |
| A27 | 3 |
| A28 | 2 |
| A29 | 2–3 |
| A30 | 1–2 |
| A31 | 2 |

Una sola persona: unes **14–16 hores**. A29 i A30 es poden fer mentre s'espera Aina a A27, A28 i A31.

### 10.5 Després (fora de la versió 1)

- `ranquing` (posició al rànquing) i `tendencia` (signe de l'evolució).
- Comprovar una afirmació dins d'un text enganxat (diverses xifres alhora).
- Explicar per què la dada habitual està malament («la xifra de 2 milions és de l'àrea metropolitana»), amb una taula curada de §5 al catàleg.

## 11. Resultats amb Aina real (A31)

Bateria de §5 contra l'API local amb Aina real, 12 des 2026. Dues passades, cadascuna per text (sense `mode`: l'afirmació es detecta sola) i per veu (`mode: "comprovar"` + `resposta_veu: true`; el text entra escrit, així que no prova l'STT).

| # | Frase | Esperat | Real | Text 1 / 2 (s) | Veu 1 / 2 (s) |
| --- | --- | --- | --- | --- | --- |
| 0 | Barcelona té 2 milions d'habitants | fals | 1.713.247 (2025), +16,7 % | 13,3 / 12,9 | 15,4 / 13,3 |
| 1 | Catalunya té 8 milions d'habitants | cert | 8.124.126 (2025), −1,5 % | 15,3 / 12,2 | 13,5 / 13,3 |
| 2 | Espanya té 47 milions d'habitants | aproximat | 49.571.175 (INE 2026), −5,2 % | 13,2 / 14,1 | 13,6 / 13,8 |
| 3 | Madrid té el doble d'habitants que Barcelona | cert | 2,02 vegades (INE 2026) | 13,1 / 13,5 | 13,6 / 18,1 |
| 4 | La província de Barcelona és més poblada que la de Madrid | fals | 6.029.711 < 7.168.732 | 24,4 / 25,0 | 22,1 / 25,3 |
| 5 | És cert que a Catalunya es cobra més que a Madrid? | fals | 17.282 € < 19.277 € (2024) | 15,3 / 12,9 | 17,8 / 15,4 |
| 6 | He llegit que la renda neta per persona a Sevilla és d'uns 14.000 euros | cert | 13.827 € (2024) | 13,1 / 13,7 | 14,1 / 13,3 |
| 7 | L'atur d'Espanya és del 20 % | no_comprovable | sense dades d'atur d'Espanya | 15,5 / 4,6 | 30,3 / 5,3 |
| 8 | Girona té uns 100.000 habitants | cert | 108.352 (2025), −7,7 % | 12,5 / 13,9 | 14,1 / 14,6 |

**9/9 en les quatre tandes.** A la segona passada el màxim és 25,3 s i la mitjana uns 14 s. Les primeres frases de veu comencen pel veredicte («No ben bé: …», «Sí, és correcte: …», «Més o menys: …»).

Què es va canviar pel camí (A28 i A31):

- La població (municipi, província, Catalunya i Espanya) i la renda d'Espanya (comunitat o província) van amb SQL determinista. Amb l'agent, 6 de 9: agrupava per any, retornava només `MAX(periode)` o prenia Madrid com a província.
- Si l'afirmació és d'Espanya i no és de població ni de renda, el resultat és `no_comprovable` sense cridar l'agent. La frase 7 va baixar de 30 s a 5 s.
- Amb `no_comprovable`, el text és el motiu fix i l'LLM no el redacta. Abans la síntesi va arribar a jutjar l'afirmació sense tenir dades.
- La instrucció de síntesi dona el sentit de la diferència («un 16,7 % superior a la real») i, amb `cert` o `aproximat`, prohibeix contradir el veredicte.

Revisió amb `make mocks` (Chrome headless, clar i fosc): l'etiqueta, la línia «Dit · Real · diferència · any · font», el motiu i el botó «Comprova-ho» actiu es veuen bé amb els dos fixtures. Les respostes d'una sola xifra es pintaven només com a text i el KPI amb «Dit: 2 milions» no sortia. Ara, en mode comprovador, el KPI es mostra. El botó «Comprova-ho» es desactivava en passar de la pantalla d'inici al xat; ara el seu estat viu a l'store (`modeComprovar`) i es manté.

Pendent:
- La línia de barres (`markLine`) només surt en `valor` amb barres, i cap fixture no té aquesta combinació, així que no s'ha vist.
- Una prova de veu amb micròfon (STT).
