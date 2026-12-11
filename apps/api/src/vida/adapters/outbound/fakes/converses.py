"""Fake de ConversesPort: en memoria, con la conversación de `converses.json` (Aimé)."""

import unicodedata
from dataclasses import dataclass, field
from datetime import UTC, datetime

from vida.adapters.outbound.fakes._fixtures import json_fixture, resposta_fixture
from vida.domain.errors import NoTrobat
from vida.domain.models import Conversa, ConversaResum, Resposta, Resultat


def _pla(text: str) -> str:
    sense_accents = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode()
    return sense_accents.lower()


@dataclass
class FakeConverses:
    _resums: dict[str, ConversaResum] = field(default_factory=dict)
    _respostes: dict[str, list[Resposta]] = field(default_factory=dict)
    _resultats: dict[str, Resultat] = field(default_factory=dict)

    def __post_init__(self) -> None:
        for cru in json_fixture("converses.json"):
            resum = ConversaResum.model_validate(cru)
            self._resums[resum.conversa_id] = resum
            self._respostes[resum.conversa_id] = [resposta_fixture()]

    async def desar(self, resposta: Resposta, resultat: Resultat | None = None) -> None:
        ara = datetime.now(UTC)
        if resultat is not None:
            self._resultats[resposta.consulta_id] = resultat
        respostes = self._respostes.setdefault(resposta.conversa_id, [])
        respostes.append(resposta)
        anterior = self._resums.get(resposta.conversa_id)
        self._resums[resposta.conversa_id] = ConversaResum(
            conversa_id=resposta.conversa_id,
            titol=anterior.titol if anterior else resposta.pregunta[:80],
            creada=anterior.creada if anterior else ara,
            actualitzada=ara,
            n_consultes=len(respostes),
        )

    async def resultat(self, consulta_id: str) -> Resultat:
        if consulta_id in self._resultats:
            return self._resultats[consulta_id]
        fixture = resposta_fixture()
        taula = fixture.taula
        if consulta_id != fixture.consulta_id or taula is None:
            raise NoTrobat("No he trobat el resultat d'aquesta consulta.")
        return Resultat(
            sql=fixture.consulta.sql if fixture.consulta else "",
            columnes=taula.columnes,
            files=taula.files,
            files_totals=taula.files_totals,
        )

    async def resposta(self, consulta_id: str) -> Resposta:
        for respostes in self._respostes.values():
            for r in respostes:
                if r.consulta_id == consulta_id:
                    return r
        raise NoTrobat("No he trobat aquesta consulta.")

    async def llistar(self, cerca: str | None, limit: int, offset: int) -> list[ConversaResum]:
        resums = sorted(self._resums.values(), key=lambda r: r.actualitzada, reverse=True)
        if cerca:
            c = _pla(cerca)
            resums = [
                r
                for r in resums
                if c in _pla(r.titol)
                or any(c in _pla(x.pregunta) for x in self._respostes.get(r.conversa_id, []))
            ]
        return resums[offset : offset + limit]

    async def obtenir(self, conversa_id: str) -> Conversa:
        if conversa_id not in self._resums:
            raise NoTrobat("No he trobat aquesta conversa.")
        return Conversa(
            conversa_id=conversa_id,
            titol=self._resums[conversa_id].titol,
            consultes=self._respostes.get(conversa_id, []),
        )

    async def esborrar(self, conversa_id: str | None = None) -> None:
        if conversa_id is None:
            self._resums.clear()
            self._respostes.clear()
            return
        if conversa_id not in self._resums:
            raise NoTrobat("No he trobat aquesta conversa.")
        del self._resums[conversa_id]
        self._respostes.pop(conversa_id, None)
