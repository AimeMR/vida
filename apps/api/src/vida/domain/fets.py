"""Fets d'un `Resultat`: màxim, mínim, total, mitjana, variació, rang (Aimé, P5-2).

Són els únics números que pot citar l'LLM. Es calculen aquí, sense I/O, a partir
dels tipus de columna (`Camp.tipus`):

- mesures: `enter`, `decimal`, `percentatge` (com a molt les dues primeres), tret d'edats en
  anys, que són categories;
- categoria: la primera `text` (el nom del municipi, la comarca…) o, si no n'hi ha, la primera
  `codi_geo`;
- temps: la primera `any` o `data`.

Regles:
- 1 fila → el valor de cada mesura.
- Sempre: màxim i mínim amb la seva categoria (o el seu període), i la mitjana.
- Total només si es pot sumar: no és percentatge i no hi ha temps (sumar anys no té sentit).
- Amb temps i una sola sèrie: variació absoluta i en % entre el primer i l'últim període,
  i el rang de períodes.

`fets_resum()` deixa només màxim, mínim i valor: per als nivells secundaris de D62.
"""

from collections.abc import Sequence

from vida.domain.models import Camp, Fet, Fila, Resultat, Valor

MAX_MESURES = 2
_MESURES = ("enter", "decimal", "percentatge")
_TEMPS = ("any", "data")


def _num(v: Valor) -> float | None:
    if isinstance(v, bool) or v is None:
        return None
    if isinstance(v, (int, float)):
        return float(v)
    return None


def _arrodonir(x: float, camp: Camp) -> Valor:
    if camp.tipus == "enter":
        return round(x)
    return round(x, 1 if camp.tipus == "percentatge" else 2)


def _text(v: Valor) -> str | None:
    return None if v is None else str(v)


def _es_mesura(c: Camp) -> bool:
    """Un número que es mesura. Una edat en anys (`edat_inici_grup`) és una categoria."""
    return c.tipus in _MESURES and c.unitat != "anys"


def _primer(columnes: list[Camp], tipus: tuple[str, ...]) -> Camp | None:
    return next((c for c in columnes if c.tipus in tipus), None)


def calcular_fets(resultat: Resultat) -> list[Fet]:
    fets = [
        Fet(clau="files", descripcio="Nombre de files del resultat", valor=resultat.files_totals)
    ]
    if not resultat.files:
        return fets

    temps = _primer(resultat.columnes, _TEMPS)
    # El nom (`text`) abans que el codi (`codi_geo`): «Barcelonès», no «13».
    categoria = _primer(resultat.columnes, ("text",)) or _primer(resultat.columnes, ("codi_geo",))
    mesures = [c for c in resultat.columnes if _es_mesura(c) and c is not temps][:MAX_MESURES]

    if temps is not None:
        periodes = sorted(
            {str(f[temps.camp]) for f in resultat.files if f.get(temps.camp) is not None}
        )
        if len(periodes) > 1:
            fets.append(
                Fet(
                    clau="rang_periodes",
                    descripcio=f"{temps.etiqueta}: del primer a l'últim periode",
                    valor=f"{periodes[0]}–{periodes[-1]}",
                )
            )

    # En piràmides (`grup_edat` + `sexe`), inclou `sexe` a l'etiqueta per no barrejar sexes (R5).
    sexe = next((c for c in resultat.columnes if c.camp == "sexe"), None)
    if sexe is categoria:
        sexe = None

    for mesura in mesures:
        fets.extend(_fets_mesura(resultat.files, mesura, categoria, temps, sexe))
    return fets


def _fets_mesura(
    files: list[Fila],
    mesura: Camp,
    categoria: Camp | None,
    temps: Camp | None,
    sexe: Camp | None = None,
) -> list[Fet]:
    punts: list[tuple[float, Fila]] = []
    for f in files:
        x = _num(f.get(mesura.camp))
        if x is not None:
            punts.append((x, f))
    if not punts:
        return []

    def etiqueta(f: Fila) -> str | None:
        parts = [_text(f.get(c.camp)) for c in (categoria, sexe, temps) if c is not None]
        text = " · ".join(p for p in parts if p)
        return text or None

    nom = mesura.etiqueta
    unitat = mesura.unitat
    if len(punts) == 1:
        x, f = punts[0]
        return [
            Fet(
                clau=f"valor:{mesura.camp}",
                descripcio=nom,
                valor=_arrodonir(x, mesura),
                unitat=unitat,
                etiqueta=etiqueta(f),
            )
        ]

    maxim = max(punts, key=lambda p: p[0])
    minim = min(punts, key=lambda p: p[0])
    valors = [p[0] for p in punts]
    fets = [
        Fet(
            clau=f"maxim:{mesura.camp}",
            descripcio=f"{nom}: valor més alt",
            valor=_arrodonir(maxim[0], mesura),
            unitat=unitat,
            etiqueta=etiqueta(maxim[1]),
        ),
        Fet(
            clau=f"minim:{mesura.camp}",
            descripcio=f"{nom}: valor més baix",
            valor=_arrodonir(minim[0], mesura),
            unitat=unitat,
            etiqueta=etiqueta(minim[1]),
        ),
        Fet(
            clau=f"mitjana:{mesura.camp}",
            descripcio=f"{nom}: mitjana de {len(valors)} valors",
            valor=_arrodonir(sum(valors) / len(valors), mesura),
            unitat=unitat,
        ),
    ]
    if temps is None and mesura.tipus != "percentatge":
        fets.append(
            Fet(
                clau=f"total:{mesura.camp}",
                descripcio=f"{nom}: suma de totes les files",
                valor=_arrodonir(sum(valors), mesura),
                unitat=unitat,
            )
        )

    una_serie = categoria is None or len({p[1].get(categoria.camp) for p in punts}) == 1
    if temps is not None and una_serie:
        ordenats = sorted(
            (p for p in punts if p[1].get(temps.camp) is not None),
            key=lambda p: str(p[1].get(temps.camp)),
        )
        if len(ordenats) > 1:
            (x0, f0), (x1, f1) = ordenats[0], ordenats[-1]
            periode = f"{_text(f0.get(temps.camp))}–{_text(f1.get(temps.camp))}"
            fets.append(
                Fet(
                    clau=f"variacio:{mesura.camp}",
                    descripcio=f"{nom}: variació entre el primer i l'últim periode",
                    valor=_arrodonir(x1 - x0, mesura),
                    unitat="punts" if mesura.tipus == "percentatge" else unitat,
                    etiqueta=periode,
                )
            )
            if x0 != 0 and mesura.tipus != "percentatge":
                fets.append(
                    Fet(
                        clau=f"variacio_pct:{mesura.camp}",
                        descripcio=f"{nom}: variació percentual entre el primer i l'últim periode",
                        valor=round((x1 - x0) / abs(x0) * 100, 1),
                        unitat="%",
                        etiqueta=periode,
                    )
                )
    return fets


def fets_resum(fets: Sequence[Fet]) -> list[Fet]:
    """Nivells secundaris (D62): només màxim, mínim i, amb una fila, el valor.

    La síntesi rep els `fets` complets del nivell principal i aquest resum de la resta.
    """
    return [f for f in fets if f.clau.split(":", 1)[0] in ("maxim", "minim", "valor")]
