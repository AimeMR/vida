"""Informe PDF de una conversación o de varias consultas (Aimé, P14-1; cedido por Gerard).

Flujo: `crear()` valida la petición, registra el informe en estado `generant` y lanza la
generación en segundo plano; el frontend sondea `estat()` hasta `llest` y descarga con
`fitxer()`.

El informe solo usa lo que ya está guardado de cada respuesta: el texto que el modelo redactó a
partir de los `fets`, el gráfico principal ya ensamblado, la tabla, la consulta y las fuentes.
Los `fets` se recalculan en el dominio a partir del `Resultat` guardado. No hay llamada nueva al
LLM: el resumen se compone con los textos ya redactados, así que no aparece ningún número que
no esté en los datos (D24).
"""

import asyncio
import logging
import re
import uuid
from dataclasses import dataclass, field
from pathlib import Path

from vida.application.ports import AgentLLMPort, ConversesPort, FitxersPort, RenderInformePort
from vida.domain.errors import ErrorVida, NoTrobat, PeticioInvalida
from vida.domain.fets import calcular_fets
from vida.domain.models import (
    DadesInforme,
    Error,
    ErrorDetall,
    EstatInforme,
    Fet,
    InformeCreat,
    NouInforme,
    Resposta,
)

log = logging.getLogger(__name__)

URL_FITXER = "/api/v1/informes/{}/fitxer"
MAX_CONSULTES = 20
TITOL_DEFECTE = "Informe de dades obertes de Catalunya"


@dataclass
class _Registre:
    estat: EstatInforme
    fitxer_id: str | None = None


def _sense_markdown(text: str) -> str:
    """Treu el Markdown limitat de `text_resposta` (negretes, cursives, codi)."""
    return re.sub(r"(\*\*|__|\*|_|`)(.+?)\1", r"\2", text).strip()


def _primera_frase(text: str) -> str:
    net = " ".join(_sense_markdown(text).split())
    trossos = re.split(r"(?<=[.!?])\s+", net, maxsplit=1)
    return trossos[0] if trossos else net


def _resum(respostes: list[Resposta]) -> str:
    """Resumen a partir de los textos ya redactados (una frase por consulta, sin cifras nuevas)."""
    if len(respostes) == 1:
        return _sense_markdown(respostes[0].text_resposta)
    return " ".join(_primera_frase(r.text_resposta) for r in respostes)


def _titol(peticio: NouInforme, titol_conversa: str | None, respostes: list[Resposta]) -> str:
    for candidat in (peticio.titol, titol_conversa):
        if candidat and candidat.strip():
            return candidat.strip()
    if len(respostes) == 1:
        return respostes[0].pregunta.strip().rstrip("?") or TITOL_DEFECTE
    return TITOL_DEFECTE


@dataclass
class GenerarInforme:
    llm: AgentLLMPort
    render: RenderInformePort
    converses: ConversesPort
    fitxers: FitxersPort
    _informes: dict[str, _Registre] = field(default_factory=dict)
    _tasques: set[asyncio.Task[None]] = field(default_factory=set)

    async def crear(self, peticio: NouInforme) -> InformeCreat:
        if not peticio.conversa_id and not peticio.consulta_ids:
            raise PeticioInvalida("Indica una conversa o almenys una consulta per a l'informe.")
        if len(peticio.consulta_ids) > MAX_CONSULTES:
            raise PeticioInvalida(f"Un informe pot tenir com a màxim {MAX_CONSULTES} consultes.")

        informe_id = f"inf_{uuid.uuid4().hex[:12]}"
        self._informes[informe_id] = _Registre(
            estat=EstatInforme(informe_id=informe_id, estat="generant")
        )
        tasca = asyncio.create_task(self._generar(informe_id, peticio))
        self._tasques.add(tasca)
        tasca.add_done_callback(self._tasques.discard)
        return InformeCreat(informe_id=informe_id)

    async def estat(self, informe_id: str) -> EstatInforme:
        return self._registre(informe_id).estat

    async def fitxer(self, informe_id: str) -> Path:
        registre = self._registre(informe_id)
        if registre.estat.estat != "llest" or registre.fitxer_id is None:
            raise NoTrobat("L'informe encara no està llest.")
        return await self.fitxers.obrir(registre.fitxer_id)

    # ── generació en segon pla ──────────────────────────────────────────────

    def _registre(self, informe_id: str) -> _Registre:
        registre = self._informes.get(informe_id)
        if registre is None:
            raise NoTrobat("No he trobat aquest informe.")
        return registre

    async def _generar(self, informe_id: str, peticio: NouInforme) -> None:
        try:
            dades = await self._recollir(peticio)
            path = await self.render.render(dades)
            contingut = await asyncio.to_thread(path.read_bytes)
            fitxer_id = await self.fitxers.desar(contingut, "pdf")
            await asyncio.to_thread(path.unlink, True)
            self._informes[informe_id] = _Registre(
                estat=EstatInforme(
                    informe_id=informe_id,
                    estat="llest",
                    fitxer_url=URL_FITXER.format(informe_id),
                ),
                fitxer_id=fitxer_id,
            )
        except Exception as exc:
            log.exception("[%s] Error generant l'informe", informe_id)
            detall = (
                ErrorDetall(codi=exc.codi, missatge=exc.missatge)
                if isinstance(exc, ErrorVida)
                else ErrorDetall(codi="ERROR_INTERN", missatge="No s'ha pogut generar l'informe.")
            )
            self._informes[informe_id] = _Registre(
                estat=EstatInforme(informe_id=informe_id, estat="error", error=Error(error=detall))
            )

    async def _recollir(self, peticio: NouInforme) -> DadesInforme:
        titol_conversa: str | None = None
        if peticio.conversa_id:
            conversa = await self.converses.obtenir(peticio.conversa_id)
            titol_conversa = conversa.titol
            respostes = list(conversa.consultes)
        else:
            respostes = [await self.converses.resposta(cid) for cid in peticio.consulta_ids]

        amb_dades = [r for r in respostes if r.estat == "ok"][:MAX_CONSULTES]
        if not amb_dades:
            raise PeticioInvalida("No hi ha cap resposta amb dades per fer l'informe.")

        fets: list[Fet] = []
        for r in amb_dades:
            try:
                fets += calcular_fets(await self.converses.resultat(r.consulta_id))
            except NoTrobat:
                log.info("[%s] Sense Resultat desat: l'informe usa la taula", r.consulta_id)

        return DadesInforme(
            titol=_titol(peticio, titol_conversa, amb_dades),
            respostes=amb_dades,
            fets=fets,
            resum=_resum(amb_dades),
        )
