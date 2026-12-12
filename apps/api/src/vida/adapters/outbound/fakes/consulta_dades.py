"""Fake de ConsultaDadesPort: la taula de `resposta_barres.json` per a qualsevol SQL (Aimé)."""

from vida.adapters.outbound.fakes._fixtures import resposta_fixture
from vida.domain.models import Resultat, SqlValidada


class FakeConsultaDades:
    async def executar(self, sql: SqlValidada) -> Resultat:
        taula = resposta_fixture().taula
        assert taula is not None
        return Resultat(
            sql=sql.sql,
            columnes=taula.columnes,
            files=taula.files,
            files_totals=taula.files_totals,
            temps_ms=1,
        )
