# 18 · Qüestionari: client objectiu per al redisseny de la UI

L'emplenen les quatre persones de l'equip per separat, en 10 minuts i sense parlar-ne abans. Si es pot, també una persona de fora (mentor del repte o jurat). Després s'ajunten les respostes a la §6. El resultat és el *brief* del redisseny: el Jose redissenya la UI (J15, `p02-web/redisseny`) i l'Enric els gràfics i els mapes (E14). Repartiment a D64.

Marca **una** opció llevat que s'indiqui el contrari. «Una altra» sempre val.

## 1. Qui fa servir VIDA

**P1. Qui és l'usuari principal?** (una)
- [x] Ciutadà curiós, sense formació en dades
- [ ] Periodista o divulgador que busca una xifra i un gràfic per publicar
- [ ] Tècnic d'ajuntament o consell comarcal que prepara informes
- [ ] Analista o investigador que després continua a Excel o Power BI
- [ ] Càrrec polític o directiu que necessita la resposta en 10 segons
- [ ] Docent o estudiant
- [ ] Una altra:

**P2. I el secundari?** Tria'n un altre de la llista de P1, o «cap».
- [x] Tècnic d'ajuntament o consell comarcal que prepara informes

**P3. Quant en sap, de dades?**
- [x] Res: no distingeix una mitjana d'una mediana
- [ ] Llegeix gràfics, però no fa taules
- [ ] Fa servir Excel amb soltesa
- [ ] Sap SQL o Power BI

**P4. Coneix les fonts (Idescat, padró, SEPE…)?**
- [x] No sap ni que existeixen
- [ ] Li sonen
- [ ] Les fa servir i vol veure d'on surt cada xifra

## 2. Context d'ús

**P5. On i en quin aparell?** (una)
- [x] Portàtil o sobretaula, a l'oficina
- [ ] Mòbil, pel carrer
- [ ] Tauleta o pantalla tàctil (quiosc, sala de reunions)
- [ ] Pantalla gran projectada, davant d'altres persones

**P6. Veu o text?**
- [ ] Sobretot veu (mans ocupades, accessibilitat, rapidesa)
- [x] Meitat i meitat
- [ ] Sobretot text (oficina, soroll, privacitat)

**P7. Cada quant el fa servir?**
- [ ] Una vegada, per curiositat
- [ ] De tant en tant, quan li sorgeix una pregunta
- [x] Cada setmana, com a eina de treball

**P8. Quant dura una sessió típica?**
- [ ] 1 pregunta i se'n va
- [x] 2–4 preguntes encadenades (*follow-ups*)
- [x] Una exploració llarga que acaba en un informe

## 3. Què espera de la resposta

**P9. Què ha de veure primer?** (ordena de l'1 al 5)
- [1] La frase amb la resposta
- [3] El gràfic
- [4] El mapa
- [2] La taula
- [5] La font i la consulta (confiança)

**P10. Què s'emporta en acabar?** (diverses)
- [x] Res, en té prou de saber-ho
- [x] Una imatge del gràfic (PNG/SVG)
- [x] Un Excel o CSV
- [x] Un informe PDF
- [ ] Una connexió a Power BI
- [ ] Un enllaç per compartir

**P11. Quant detall tècnic vol veure sense demanar-ho?**
- [x] Cap: SQL i alternatives, amagades
- [ ] Un «com ho he calculat» plegat
- [ ] Tot a la vista: SQL, alternatives, nivells

**P12. Què és el que més el faria desconfiar?** (una)
- [ ] Una xifra sense font
- [x] Un gràfic que no encaixa amb la pregunta
- [ ] Que trigui molt sense dir què fa
- [ ] Que no entengui bé el català parlat

## 4. To i identitat

**P13. Quines tres paraules ha de transmetre la interfície?** (tria'n tres)
- [x] Institucional / oficial
- [x] Propera / amable
- [ ] Tecnològica / futurista
- [ ] Sòbria / professional
- [ ] Juganera / sorprenent
- [ ] Ràpida / directa
- [x] Transparent / fiable
- [ ] Catalana / d'aquí

**P14. Quin paper té l'orbe?**
- [x] Protagonista: és la cara de VIDA i és sempre visible
- [ ] Només a l'inici i mentre parla
- [ ] Decoratiu: pot ser petit o desaparèixer

**P15. Tema de color.**
- [ ] Clar
- [ ] Fosc
- [x] Tots dos, amb interruptor

**P16. Una referència visual que t'agradi** (web, app o producte) **i per què.** Resposta curta.

## 5. Demo i jurat

**P17. Al pitch, per a qui dissenyem?**
- [x] Per al jurat: impacte visual en 3 minuts
- [ ] Per a l'usuari real de P1: que el jurat es cregui que el faria servir
- [ ] Per a tots dos, però mana l'usuari real

**P18. Quin moment de la demo ha de ser el «wow»?** (una)
- [x] Preguntar per veu i que l'orbe respongui
- [ ] El mapa de Catalunya amb nivells
- [ ] El seguiment (*follow-up*) encadenat («I a Lleida?»)
- [x] Descarregar l'informe o l'Excel
- [ ] La guarda bloquejant un atac

**P19. Què trauries de la pantalla actual?** Resposta curta.
de moment res

**P20. Què falta?** Resposta curta.
millor qualitat de gràfics (més impressionants) i mapes 3D més fàcils d'entendre

## 6. Brief del redisseny (contestat per l'Aimé i el Jose, 12 des)

**Lectura en una frase:** dissenyem perquè el jurat vegi en 3 minuts un **ciutadà sense formació en dades** que pregunta per veu i entén la resposta, i perquè el **tècnic municipal** que prepara informes cada setmana tingui l'Excel i el PDF a un clic.

| Bloc | Resposta de l'equip | Què canvia a la UI |
| --- | --- | --- |
| Usuari (P1–P4) | Principal: ciutadà curiós, no sap de dades ni coneix les fonts. Secundari: tècnic d'ajuntament o consell comarcal que prepara informes | Vocabulari planer en català, sense argot («mitjana», no «mitjana aritmètica ponderada»). La SQL i la consulta tècnica, plegades. La font s'anomena en llenguatge planer («Dades de l'Idescat, 2024») |
| Aparell i mode (P5–P6) | Portàtil o ordinador d'oficina; meitat veu, meitat text | Disseny d'escriptori (no cal optimitzar per a mòbil). El micròfon (orbe) i el composer pesen igual: tots dos visibles sempre |
| Ús (P7–P8) | Setmanal (el tècnic); sessions de 2–4 *follow-ups* o exploracions llargues que acaben en informe | Seguiments suggerits sota la targeta. L'informe de la conversa es veu sense buscar-lo (botó a la capçalera de la conversa, no només a la targeta) |
| Jerarquia (P9, P11) | Ordre: **1 frase · 2 taula · 3 gràfic · 4 mapa · 5 font**. Res tècnic a la vista: SQL i alternatives, amagades | La targeta comença per la frase. La taula és compacta (primeres files, «veure-ho tot» per a la resta) i va abans que el gràfic. Mapa després. `QueryExplainer` i `VizSwitcher` plegats per defecte (les alternatives, rere un «Altres gràfics») |
| Sortides (P10) | Pot no emportar-se res, o PNG/SVG, Excel/CSV o PDF. Power BI no | En primer pla a la targeta: imatge, Excel i PDF. CSV i Parquet al menú. Power BI, fora del primer pla |
| Confiança (P12) | El que més fa desconfiar: un gràfic que no encaixa amb la pregunta | El títol del gràfic repeteix la pregunta en paraules planeres. El `motiu` de l'agent, visible en una línia sota el gràfic (no només en tooltip) |
| To i orbe (P13–P15) | Institucional, propera i transparent. Orbe protagonista, sempre visible. Clar i fosc amb interruptor | (J15) Tokens nous a `theme/tokens.css` amb una paleta sòbria i institucional (no pastel juganer), amb cantonades i textos amables. L'orbe no desapareix mai; al xat continua a l'esquerra (D04) amb una mida digna. Tema fosc actiu amb interruptor (**D63**, substitueix la part de D39 que el deixava fora) |
| Demo (P17–P18) | Per al jurat: impacte visual. Moments «wow»: preguntar per veu i que l'orbe respongui, i descarregar l'informe o l'Excel | Es poleix primer: (1) inici amb orbe → pregunta per veu → transició → targeta; (2) la descàrrega del PDF/Excel al final de la demo |
| Treure / falta (P19–P20) | No es treu res. Falten gràfics més impressionants i mapes 3D més fàcils d'entendre | Gràfics: animació d'entrada, paleta nova, etiquetes de valor, títols clars (E14). Mapa 3D: llegenda d'alçada i color, càmera inicial que s'entengui, etiquetes de les comarques més altes i tooltip amb el nom i la xifra (E14) |

P16 (referència visual) va quedar sense contestar. Si algú en té una, l'apunta a la descripció del PR de J15.

### Fitxes del client objectiu

```
Marta · veïna de Manresa, 45 anys · portàtil de casa · veu i text
Vol: saber com està la seva comarca (atur, població) sense buscar en webs oficials
Sap: res de dades; no coneix l'Idescat
S'emporta: res, o una imatge del gràfic per enviar-la per WhatsApp
Desconfia si: el gràfic no té res a veure amb el que ha preguntat
Pregunta típica: «Quanta gent hi ha a l'atur al Bages?»
```

```
Jordi · tècnic del consell comarcal del Pallars · ordinador de l'oficina · meitat veu, meitat text
Vol: preparar l'informe setmanal en minuts, comparant comarques i anys
Sap: Excel amb soltesa; no vol veure SQL
S'emporta: Excel de la consulta i el PDF de la conversa
Desconfia si: el gràfic no encaixa amb la pregunta o falta la font al PDF
Pregunta típica: «Evolució de la població del Pallars Sobirà des del 2015» → «I comparat amb el Pallars Jussà?»
```

Les preguntes típiques de les fitxes es creuen amb les preguntes segures de l'informe E2E del Gerard (`docs/19`, G13): la demo fa servir les que surten a tots dos.
