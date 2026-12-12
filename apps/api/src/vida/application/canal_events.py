"""Registre de consultes + esdeveniments de cadascuna (Aimé, P1-4).

El cas d'ús publica; el router SSE consumeix amb `escoltar()`. Es desa l'historial
de cada consulta, de manera que un client que s'hi connecta tard (o s'hi reconnecta) rep tots
els esdeveniments des del principi. Només memòria: es guarden les últimes `MAX_CONSULTES`.
"""

import asyncio
from collections import OrderedDict
from collections.abc import AsyncIterator
from dataclasses import dataclass, field

from vida.domain.errors import NoTrobat
from vida.domain.models import Error, EstatConsulta, Event, EventEstat, Resposta

MAX_CONSULTES = 200
FINALS = ("fi", "error")


@dataclass
class _Consulta:
    estat: EstatConsulta
    events: list[Event] = field(default_factory=list)
    nou_event: asyncio.Condition = field(default_factory=asyncio.Condition)

    @property
    def tancada(self) -> bool:
        return bool(self.events) and self.events[-1].tipus in FINALS


@dataclass
class CanalEvents:
    _consultes: OrderedDict[str, _Consulta] = field(default_factory=OrderedDict)

    def registrar(self, consulta_id: str) -> None:
        self._consultes[consulta_id] = _Consulta(
            EstatConsulta(consulta_id=consulta_id, estat="en_curs")
        )
        while len(self._consultes) > MAX_CONSULTES:
            self._consultes.popitem(last=False)

    def _obtenir(self, consulta_id: str) -> _Consulta:
        consulta = self._consultes.get(consulta_id)
        if consulta is None:
            raise NoTrobat("No he trobat aquesta consulta.", consulta_id)
        return consulta

    def actualitzar_resposta(self, consulta_id: str, resposta: Resposta) -> None:
        """Substitueix la `Resposta` de `GET /consultes/{id}` sense emetre cap esdeveniment.

        Ho fa servir `RespondrePregunta` per afegir `audio_url` quan la veu acaba
        després de `resultat`.
        """
        self._obtenir(consulta_id).estat.resposta = resposta

    async def publicar(self, consulta_id: str, event: Event) -> None:
        consulta = self._obtenir(consulta_id)
        if consulta.tancada:
            return
        estat = consulta.estat
        match event.dades:
            case EventEstat(estat=fase):
                estat.ultim_estat = fase
            case Resposta() as resposta:
                estat.resposta = resposta
            case Error() as error:
                estat.estat = "error"
                estat.error = error
        if event.tipus == "fi":
            estat.estat = "acabada"
        async with consulta.nou_event:
            consulta.events.append(event)
            consulta.nou_event.notify_all()

    def escoltar(self, consulta_id: str) -> AsyncIterator[Event]:
        """Tots els esdeveniments en ordre fins a `fi` o `error`. Llança `NoTrobat` al moment."""
        consulta = self._obtenir(consulta_id)

        async def iterar() -> AsyncIterator[Event]:
            vistos = 0
            while True:
                async with consulta.nou_event:
                    while len(consulta.events) <= vistos:
                        await consulta.nou_event.wait()
                    nous = consulta.events[vistos:]
                vistos += len(nous)
                for event in nous:
                    yield event
                    if event.tipus in FINALS:
                        return

        return iterar()

    def estat(self, consulta_id: str) -> EstatConsulta:
        return self._obtenir(consulta_id).estat
