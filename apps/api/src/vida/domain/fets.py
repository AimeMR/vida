"""Hechos de un `Resultat`: máximo, mínimo, total, media, variación, rango (Aimé, P5-2).

Son los únicos números que puede citar el LLM. Se calculan aquí, sin I/O, a partir
de los tipos de columna (`Camp.tipus`):

- medidas: `enter`, `decimal`, `percentatge` (como mucho las dos primeras), salvo edades en
  años, que son categorías;
- categoría: la primera `text` (el nombre del municipio, la comarca…) o, si no hay, la primera
  `codi_geo`;
- tiempo: la primera `any` o `data`.

Reglas:
- 1 fila → el valor de cada medida.
- Siempre: máximo y mínimo con su categoría (o su periodo), y la media.
- Total solo si se puede sumar: no es porcentaje y no hay tiempo (sumar años no tiene sentido).
- Con tiempo y una sola serie: variación absoluta y en % entre el primer y el último periodo,
  y el rango de periodos.

`fets_resum()` deja solo máximo, mínimo y valor: para los niveles secundarios de D62.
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
    """Un número que se mide. Una edad en años (`edat_inici_grup`) es una categoría."""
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
    # El nombre (`text`) antes que el código (`codi_geo`): «Barcelonès», no «13».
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

    # En pirámides (`grup_edat` + `sexe`), incluir `sexe` en la etiqueta para no mezclar sexos (R5).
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
    """Niveles secundarios (D62): solo máximo, mínimo y, con una fila, el valor.

    La síntesis recibe los `fets` completos del nivel principal y este resumen del resto.
    """
    return [f for f in fets if f.clau.split(":", 1)[0] in ("maxim", "minim", "valor")]
