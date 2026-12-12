# 22 · Dades disponibles: què es pot preguntar a VIDA

Per preparar la demo i orientar les preguntes: quines dades hi ha a `data/vida.duckdb`, a quin nivell, de quins anys i què **no** hi ha. Tot el que no surti aquí, VIDA ho respon com a `fora_abast` o `sense_dades` (i està bé que ho faci).

Font de veritat: `data/catalog/*.yaml` (el que llegeix l'agent). Xifres comprovades a la base el 12 des 2026.

## 1. Resum en una taula

| Tema | Àmbit | Nivell més fi | Anys | Taula |
| --- | --- | --- | --- | --- |
| **Població** (total, homes, dones) | Catalunya | Municipi (947) | 2009–2025, sense 2018 | `poblacio_municipis` |
| **Població** de tota Catalunya per any | Catalunya | Total | 2009–2025, sense 2018 | `v_poblacio_any` |
| **Població** (total, homes, dones) | Espanya | Municipi (8.132) | 1996–2026, sense 1997 | `poblacio_municipis_espanya` |
| **Edat** (edat simple i piràmide per grups de 5 anys) | Catalunya | Municipi | Només 2026 | `piramide_edats`, `v_piramide_edats` |
| **Atur** (taxa d'atur registral) | Catalunya | Municipi | 2023 i 2024 | `atur_municipis`, `v_atur_comarques` |
| **Renda** familiar disponible bruta (total, per habitant, índex) | Catalunya | Municipi de més de 5.000 hab. (470) | 2010–2023 | `renda_municipis` |
| **Renda** mitjana (neta i bruta, per persona i per llar, mitjana i mediana per unitat de consum) | Espanya | Província (52) i comunitat (19) | 2015–2024 | `renda_provincies_espanya`, `renda_ccaa_espanya` |
| Territori (per unir) | Catalunya / Espanya | Municipi | Vigent | `dim_territori`, `dim_territori_espanya` |

Quatre temes (**població, edat, atur i renda**) i dos àmbits (**Catalunya** i **Espanya**). Res més.

## 2. Què es pot preguntar, tema a tema

### Població

- **Catalunya:** per municipi, comarca, província o total; per sexe; evolució 2009–2025 (el 2018 no existeix a la font). Mapa de comarques i municipis.
- **Espanya:** per municipi, província, comunitat autònoma o total; per sexe; evolució 1996–2026 (el 1997 no existeix). Mapa de municipis, províncies i comunitats.
- Nivells (D62): en preguntar «per comarques» o «per províncies d'Espanya», VIDA ofereix els altres nivells amb dades.
- Exemples: «Població per comarques el 2024», «Quins són els municipis més poblats del Vallès Occidental?», «Com ha evolucionat la població de Catalunya?», «Població per províncies d'Espanya el 2025», «Quines comunitats autònomes tenen més habitants?», «Evolució de la població de Madrid des del 2000».

### Edat (només Catalunya)

- Població per edat simple (0–112) i per grups de 5 anys («0-4» … «85 i més»), per sexe, per municipi, comarca, província o total.
- **Només l'últim any (2026):** no hi ha evolució per edat. Ve del registre del CatSalut, no del padró: el total pot diferir una mica de la població del padró.
- Exemples: «Com és la piràmide d'edats de Girona?», «Quanta gent de més de 65 anys viu a Lleida?».

### Atur (només Catalunya)

- **Taxa d'atur registral** anual per municipi, 2023 i 2024. Comarques i províncies es calculen ponderant per població (no és una taxa oficial comarcal).
- No hi ha atur per sexe, edat ni sector, ni mensual, ni nombre d'aturats, ni l'EPA. **No hi ha atur d'Espanya.**
- Exemples: «Compara l'atur per comarques entre 2023 i 2024», «Quins municipis del Bages tenen més atur?».

### Renda

- **Catalunya (Idescat):** renda familiar disponible bruta (RFDB) total, per habitant i índex (Catalunya = 100), 2010–2023, **només municipis de més de 5.000 habitants**. Comarques i províncies s'agreguen des d'aquests municipis.
- **Espanya (INE):** renda mitjana neta i bruta, per persona i per llar, i mitjana i mediana per unitat de consum, 2015–2024, **per província i per comunitat** (no per municipi). El País Basc i Navarra només des del 2021.
- Són dues mesures diferents: no es compara la RFDB d'un municipi català amb la renda neta de l'INE.
- Exemples: «Quins municipis tenen més renda per habitant?», «Renda per habitant per comarques el 2023», «Quines comunitats autònomes tenen més renda per persona?», «Quines províncies tenen més renda per persona el 2024?».

## 3. Què NO hi ha (i VIDA dirà que no ho té)

| Es pregunta per… | Què passa |
| --- | --- |
| Habitatge, sanitat, educació, turisme, empreses, medi ambient, transport, seguretat | Fora d'abast |
| Atur d'Espanya o de qualsevol lloc fora de Catalunya | Fora de cobertura |
| Atur per sexe, edat o sector; atur mensual; EPA | Fora de cobertura |
| Edat o piràmide fora de Catalunya, o d'anys anteriors al 2026 | Fora de cobertura |
| Renda de municipis catalans de menys de 5.000 habitants | Sense dades (surten només els grans) |
| Renda de municipis de fora de Catalunya | Fora de cobertura (només província i comunitat) |
| Barris, districtes o seccions censals | Fora de cobertura |
| Comarques fora de Catalunya | No existeixen a les dades (fora de Catalunya, província i comunitat) |
| Nacionalitat, origen, migracions | Fora de cobertura |
| Població del 2018 (Catalunya) o del 1997 (Espanya); renda del 2024–2025 a Catalunya | Sense dades d'aquell any |
| Previsions o projeccions | Fora d'abast |

## 4. Regles per triar preguntes de demo

1. **Una pregunta, un tema de la §1.** Les que creuen temes («renda i atur per comarca») són més fràgils.
2. **Anomena el nivell** («per comarques», «per províncies d'Espanya», «per comunitats autònomes»): així surt el mapa i la pregunta de nivells.
3. **Anomena l'any** quan n'hi hagi molts (població, renda). Si no, VIDA tria l'últim.
4. **Catalunya amb comarques, Espanya amb províncies o comunitats.** «Atur per províncies d'Espanya» no existeix; «Població per províncies d'Espanya» sí.
5. **Per ensenyar la cobertura**, una pregunta fora d'abast expressament («Quants hospitals hi ha a Girona?») mostra que VIDA no s'inventa res.

## 5. Preguntes provades amb Aina real (12 des, A19)

Els exemples de la §2 surten del catàleg. Aquestes preguntes s'han passat de debò contra Aina, amb les xifres comprovades a DuckDB:

| Pregunta | Resultat | Temps |
| --- | --- | --- |
| «Població per províncies d'Espanya el 2025» | Pregunta de nivells; mapa de 52 províncies; Madrid 7.137.031; vistes Províncies, Municipis, Comunitats, Espanya | 9 s + 16 s |
| «Població per comunitats autònomes el 2025» | Pregunta de nivells; mapa de 19 comunitats; Andalusia 8.666.412 | 8 s + 23 s |
| «Evolució de la població de Madrid des del 2000» | Línia: de 2.882.860 a 3.506.730 (+20,9 %) | 15 s + 16 s |
| «Quants habitants té Espanya el 2025?» | KPI: 49.114.494 | 13 s |
| «Quines comunitats autònomes tenen més renda per persona?» | Mapa: Madrid 24.786 € (renda bruta; de vegades tria la neta: País Basc 19.995 €) | 20–28 s |
| «Quina és la renda neta per persona a la província de Sevilla el 2024?» | KPI: 13.827 € | 15 s |
| «Població per comarques el 2024» (Catalunya) | Pregunta de nivells; mapa de 43 comarques; Barcelonès 2.369.316 | 9 s + 15 s |
| «Quin és l'atur registrat per províncies d'Espanya?» | `sense_dades` (correcte: no hi ha atur d'Espanya) | 16–60 s |

**Punts febles que queden:**

- De vegades es perd un nivell de la pregunta de nivells: la reescriptura del model reanomena la columna (`poblacio_total`) o retorna la mateixa SQL. Es descarta només aquest nivell.
- «Renda per persona» sense dir neta o bruta: el model en tria una o l'altra. A la demo, dir «renda neta».
- Una vegada (abans d'afinar el catàleg) el text va donar una xifra que no era a les dades (16.500 € en comptes de 13.827 € a Sevilla).
