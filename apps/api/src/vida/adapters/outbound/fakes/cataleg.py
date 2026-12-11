"""Fake de CatalegPort: una tabla de ejemplo con la fuente del fixture (Aimé)."""

from vida.adapters.outbound.fakes._fixtures import resposta_fixture
from vida.domain.errors import NoTrobat
from vida.domain.models import ColumnaCataleg, Font, TaulaCataleg

_NOM = "poblacio_municipis"


class FakeCataleg:
    def _taula(self) -> TaulaCataleg:
        r = resposta_fixture()
        return TaulaCataleg(
            nom=_NOM,
            descripcio="Població empadronada per municipi i any (Dades de mostra).",
            font=r.fonts[0],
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
        )

    def resum(self) -> str:
        t = self._taula()
        return f"- {t.nom}: {t.descripcio}"

    def descriu(self, taula: str) -> TaulaCataleg:
        if taula != _NOM:
            raise NoTrobat(f"No conec la taula «{taula}».")
        return self._taula()

    def fonts(self) -> list[Font]:
        return resposta_fixture().fonts

    def taules(self) -> list[str]:
        return [_NOM]
