"""Perfilado de un `Resultat` (Jose, P7-1). Esqueleto creado en P1."""

from typing import Literal

from pydantic import BaseModel

from vida.domain.models import Camp, Resultat

RolColumna = Literal["categoria", "mesura", "temps", "geo", "altre"]


class PerfilColumna(BaseModel):
    camp: Camp
    rol: RolColumna
    cardinalitat: int
    nuls: int = 0
    nivell_geo: Literal["comarca", "municipi"] | None = None


class Perfil(BaseModel):
    columnes: list[PerfilColumna]
    files: int
    serie_temporal: bool = False


def perfilar(resultat: Resultat) -> Perfil:
    """Esqueleto: rol por tipo de campo, sin mirar los valores. P7-1 lo completa."""
    rols: dict[str, RolColumna] = {
        "text": "categoria",
        "enter": "mesura",
        "decimal": "mesura",
        "percentatge": "mesura",
        "data": "temps",
        "any": "temps",
        "codi_geo": "geo",
    }
    columnes = [
        PerfilColumna(
            camp=c,
            rol=rols.get(c.tipus, "altre"),
            cardinalitat=len({f.get(c.camp) for f in resultat.files}),
        )
        for c in resultat.columnes
    ]
    return Perfil(columnes=columnes, files=resultat.files_totals)
