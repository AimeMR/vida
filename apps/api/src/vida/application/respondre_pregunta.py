"""Caso de uso principal (Aimé, P5-1). Orquesta los pasos y publica eventos SSE.

STT → triaje → agente → dominio (spec, alternativas, fets) → redacción → TTS → guardar.

Versión de P1-4: el camino completo a través de los puertos, suficiente para la
integración i1 con fakes. P5-1 añade el historial de la conversación, el informe por
intención, el Parquet del resultado y el solapamiento de TTS con `resultat`.
"""

import asyncio
import logging
import secrets
import time
from dataclasses import dataclass, field
from datetime import UTC, datetime

from vida.application.canal_events import CanalEvents
from vida.application.passos import veu as passos_veu
from vida.application.passos.agent import executar_agent
from vida.application.ports import (
    AgentLLMPort,
    CatalegPort,
    ConsultaDadesPort,
    ConversesPort,
    DecisioPort,
    FitxersPort,
    GuardaSQLPort,
    TranscripcioPort,
    VeuPort,
)
from vida.domain.errors import ErrorVida
from vida.domain.fets import calcular_fets
from vida.domain.models import (
    ConsultaCreada,
    ConsultaExplicada,
    Error,
    ErrorDetall,
    Event,
    EventEstat,
    EventFi,
    EventTranscripcio,
    FaseConsulta,
    Font,
    NovaConsulta,
    Resposta,
    Resultat,
    Taula,
    TempsMs,
    TipusGrafic,
)
from vida.domain.perfil import perfilar
from vida.domain.visualitzacio import triar_visualitzacio

log = logging.getLogger(__name__)

MAX_FILES_TAULA = 2000
TEXT_FORA_ABAST = (
    "Aquesta pregunta queda fora de les dades obertes que conec. "
    "Pregunta'm per població, territori o altres dades públiques de Catalunya."
)
MISSATGES: dict[FaseConsulta, str | None] = {
    "transcrivint": "T'escolto…",
    "pensant": "Pensant…",
    "consultant": "Consultant les dades…",
    "dibuixant": None,
    "parlant": None,
}


def _id(prefix: str) -> str:
    return f"{prefix}_{secrets.token_hex(4)}"


def _ms(inici: float) -> int:
    return round((time.perf_counter() - inici) * 1000)


@dataclass
class _Peticio:
    consulta_id: str
    conversa_id: str
    pregunta: str
    resposta_veu: bool
    tipus_preferit: TipusGrafic | None
    audio: bytes | None = None
    mime: str = "audio/wav"


@dataclass
class RespondrePregunta:
    llm: AgentLLMPort
    stt: TranscripcioPort
    tts: VeuPort
    decisio: DecisioPort
    consulta: ConsultaDadesPort
    cataleg: CatalegPort
    guarda: GuardaSQLPort
    fitxers: FitxersPort
    converses: ConversesPort
    canal: CanalEvents
    veu_per_defecte: int = 3
    _tasques: set[asyncio.Task[None]] = field(default_factory=set)

    # ------------------------------------------------------------ entrada

    async def per_text(self, peticio: NovaConsulta) -> ConsultaCreada:
        """Registra la consulta, lanza el proceso en segundo plano y devuelve el 202."""
        return self._llancar(
            _Peticio(
                consulta_id=_id("cq"),
                conversa_id=peticio.conversa_id or _id("cv"),
                pregunta=peticio.pregunta,
                resposta_veu=peticio.resposta_veu,
                tipus_preferit=peticio.tipus_preferit,
            )
        )

    async def per_veu(
        self,
        audio: bytes,
        mime: str,
        conversa_id: str | None,
        resposta_veu: bool = True,
        tipus_preferit: TipusGrafic | None = None,
        font_preferida: str | None = None,
    ) -> ConsultaCreada:
        return self._llancar(
            _Peticio(
                consulta_id=_id("cq"),
                conversa_id=conversa_id or _id("cv"),
                pregunta="",
                resposta_veu=resposta_veu,
                tipus_preferit=tipus_preferit,
                audio=audio,
                mime=mime,
            )
        )

    def _llancar(self, p: _Peticio) -> ConsultaCreada:
        self.canal.registrar(p.consulta_id)
        tasca = asyncio.create_task(self._processar(p))
        self._tasques.add(tasca)
        tasca.add_done_callback(self._tasques.discard)
        return ConsultaCreada(
            consulta_id=p.consulta_id,
            conversa_id=p.conversa_id,
            events_url=f"/api/v1/consultes/{p.consulta_id}/events",
        )

    # ------------------------------------------------------------ proceso

    async def _publicar(self, p: _Peticio, event: Event) -> None:
        await self.canal.publicar(p.consulta_id, event)

    async def _fase(self, p: _Peticio, fase: FaseConsulta) -> None:
        await self._publicar(
            p, Event(tipus="estat", dades=EventEstat(estat=fase, missatge=MISSATGES[fase]))
        )

    async def _processar(self, p: _Peticio) -> None:
        try:
            resposta = await self._respondre(p)
            await self._publicar(p, Event(tipus="resultat", dades=resposta))
            await self._desar(resposta)
            await self._publicar(p, Event(tipus="fi", dades=EventFi(consulta_id=p.consulta_id)))
        except ErrorVida as e:
            log.warning("[%s] %s: %s", p.consulta_id, e.codi, e.missatge)
            await self._error(p, ErrorDetall(codi=e.codi, missatge=e.missatge))
        except Exception:
            log.exception("[%s] error inesperat", p.consulta_id)
            await self._error(
                p,
                ErrorDetall(
                    codi="ERROR_INTERN",
                    missatge="Hi ha hagut un error intern. Torna-ho a provar.",
                ),
            )

    async def _error(self, p: _Peticio, detall: ErrorDetall) -> None:
        detall.consulta_id = p.consulta_id
        await self._publicar(p, Event(tipus="error", dades=Error(error=detall)))

    async def _desar(self, resposta: Resposta) -> None:
        try:
            await self.converses.desar(resposta)
        except ErrorVida as e:
            # Guardar no debe romper una respuesta que ya ha llegado al usuario.
            log.warning("[%s] no s'ha pogut desar: %s", resposta.consulta_id, e.missatge)

    async def _respondre(self, p: _Peticio) -> Resposta:
        temps = TempsMs()

        if p.audio is not None:
            await self._fase(p, "transcrivint")
            t = time.perf_counter()
            p.pregunta = await passos_veu.transcriure(p.audio, p.mime, self.stt)
            temps.stt = _ms(t)
            await self._publicar(
                p, Event(tipus="transcripcio", dades=EventTranscripcio(text=p.pregunta))
            )

        await self._fase(p, "pensant")
        t = time.perf_counter()
        intencio = await self.decisio.classificar(p.pregunta)
        if intencio == "fora_abast":
            return self._resposta(p, temps, estat="fora_abast", text=TEXT_FORA_ABAST)
        if intencio in ("ambigua", "no_ho_diu"):
            aclariment = await self.llm.aclarir(p.pregunta, self.cataleg.resum())
            return self._resposta(
                p, temps, estat="aclariment", text=aclariment.pregunta, aclariment=aclariment
            )

        await self._fase(p, "consultant")
        agent = await executar_agent(
            p.pregunta, [], self.llm, self.cataleg, self.guarda, self.consulta, p.consulta_id
        )
        temps.sql = agent.resultat.temps_ms
        resultat = agent.resultat

        await self._fase(p, "dibuixant")
        t_grafic = time.perf_counter()
        perfil = perfilar(resultat)
        visualitzacio = triar_visualitzacio(resultat, perfil, p.pregunta, p.tipus_preferit)
        fets = calcular_fets(resultat)
        temps.grafic = _ms(t_grafic)

        redaccio = await self.llm.redactar(fets, p.pregunta, agent.sql)
        temps.llm = _ms(t) - (temps.sql or 0) - (temps.grafic or 0)

        audio_url: str | None = None
        if p.resposta_veu and redaccio.frases:
            await self._fase(p, "parlant")
            t = time.perf_counter()
            audio_url = await passos_veu.parlar(
                redaccio.frases,
                p.consulta_id,
                self.veu_per_defecte,
                self.tts,
                self.fitxers,
                self.canal,
            )
            temps.tts = _ms(t)

        return self._resposta(
            p,
            temps,
            estat="ok",
            text=redaccio.text_resposta,
            audio_url=audio_url,
            consulta=ConsultaExplicada(
                sql=agent.sql,
                explicacio=redaccio.explicacio or _explicacio_plantilla(resultat),
                origen_explicacio="llm" if redaccio.explicacio else "plantilla",
            ),
            visualitzacio=visualitzacio,
            taula=Taula(
                columnes=resultat.columnes,
                files=resultat.files[:MAX_FILES_TAULA],
                files_totals=resultat.files_totals,
                truncada=resultat.files_totals > MAX_FILES_TAULA,
            ),
            fonts=self._fonts(agent.sql),
        )

    def _resposta(
        self, p: _Peticio, temps: TempsMs, *, estat: str, text: str, **extra: object
    ) -> Resposta:
        return Resposta.model_validate(
            {
                "consulta_id": p.consulta_id,
                "conversa_id": p.conversa_id,
                "estat": estat,
                "pregunta": p.pregunta,
                "text_resposta": text,
                "fonts": extra.pop("fonts", []),
                "temps_ms": temps,
                "creada": datetime.now(UTC),
                **extra,
            }
        )

    def _fonts(self, sql: str) -> list[Font]:
        """Las fuentes de las tablas que aparecen en la SQL."""
        sql_min = sql.lower()
        return [f for f in self.cataleg.fonts() if any(t.lower() in sql_min for t in f.taules)]


def _explicacio_plantilla(resultat: Resultat) -> str:
    """Respaldo si el LLM no explica la consulta. P4-4 lo sustituye por la plantilla de sqlglot."""
    columnes = ", ".join(c.etiqueta for c in resultat.columnes)
    return (
        f"He consultat les dades obertes i he obtingut {resultat.files_totals} files ({columnes})."
    )
