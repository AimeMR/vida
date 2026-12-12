"""Fake de CatalegPort: una tabla de ejemplo con la fuente del fixture (Aimé)."""

from vida.adapters.outbound.duckdb.cataleg import text_cobertura, text_esquema
from vida.adapters.outbound.fakes._fixtures import resposta_fixture
from vida.domain.errors import NoTrobat
from vida.domain.models import (
    CoberturaCataleg,
    ColumnaCataleg,
    DimensioCataleg,
    Font,
    MesuraCataleg,
    NivellsCataleg,
    TaulaCataleg,
)

_NOM = "poblacio_municipis"


class FakeCataleg:
    def _taula(self) -> TaulaCataleg:
        r = resposta_fixture()
        return TaulaCataleg(
            nom=_NOM,
            descripcio="Població empadronada per municipi i any (Dades de mostra).",
            font=r.fonts[0],
            cobertura=CoberturaCataleg(
                ambit="Catalunya: 947 municipis i 43 comarques",
                periode="2009–2025 (sense 2018)",
                restriccions="Dades de mostra.",
            ),
            columnes=[
                ColumnaCataleg(camp="periode", etiqueta="Any", tipus="any"),
                ColumnaCataleg(
                    camp="codi_municipi",
                    etiqueta="Codi municipi",
                    tipus="codi_geo",
                    nivell="municipi",
                ),
                ColumnaCataleg(camp="municipi", etiqueta="Municipi", tipus="text"),
                ColumnaCataleg(camp="comarca", etiqueta="Comarca", tipus="text"),
                ColumnaCataleg(
                    camp="poblacio", etiqueta="Població", tipus="enter", unitat="habitants"
                ),
            ],
            exemples=[r.pregunta],
            nivells=NivellsCataleg(
                territori=DimensioCataleg(
                    base="municipi",
                    disponibles=["municipi", "comarca", "provincia", "catalunya"],
                    unio="dim_territori",
                ),
            ),
            mesures={"poblacio": MesuraCataleg(agregacio="suma")},
        )

    def resum(self) -> str:
        t = self._taula()
        return f"- {t.nom}: {t.descripcio}"

    def cobertura(self) -> str:
        return text_cobertura([self._taula()])

    def esquema_complet(self) -> str:
        return text_esquema([self._taula()])

    def descriu(self, taula: str) -> TaulaCataleg:
        if taula != _NOM:
            raise NoTrobat(f"No conec la taula «{taula}».")
        return self._taula()

    def nivells(self, taula: str) -> NivellsCataleg:
        return self.descriu(taula).nivells

    def mesures(self, taula: str) -> dict[str, MesuraCataleg]:
        return self.descriu(taula).mesures

    def fonts(self) -> list[Font]:
        return resposta_fixture().fonts

    def taules(self) -> list[str]:
        return [_NOM]
