"""Caso de uso principal (Aimé, P5-1). Orquesta los pasos y publica eventos SSE.

STT → triaje → agente → dominio (spec, alternativas, fets) → redacción → TTS → guardar.

P5-1 (texto):
- Historial: las últimas consultas `ok` de la conversación van al agente para que
  entienda preguntas de seguimiento ("i a Girona?").
- Intención `informe`: lanza `GenerarInforme` sobre la conversación y responde con
  `informe_id`.
- 0 filas → `estat: sense_dades` (no se dibuja un gráfico vacío).
- La voz se solapa con `resultat`: el TTS arranca y `resultat` sale sin esperarlo;
  cuando acaba, el `audio_url` se añade a la respuesta guardada y a `GET /consultes/{id}`.
  Si la voz falla, la respuesta de texto sigue valiendo.
El Parquet del resultado y el guardado SQLite son P5-2/3.
"""

import asyncio
import logging
import secrets
import time
from dataclasses import dataclass, field
from datetime import UTC, datetime

from vida.application.canal_events import CanalEvents
from vida.application.generar_informe import GenerarInforme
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
from vida.domain.errors import ErrorVida, NoTrobat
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
    MissatgeAgent,
    NouInforme,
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
MAX_TORNS_HISTORIAL = 3
TEXT_FORA_ABAST = (
    "Aquesta pregunta queda fora de les dades obertes que conec. "
    "Pregunta'm per població, territori o altres dades públiques de Catalunya."
)
TEXT_BLOQUEJADA = "No puc respondre aquesta pregunta. Pregunta'm sobre dades obertes de Catalunya."
TEXT_SENSE_DADES = (
    "No he trobat dades que responguin aquesta pregunta. "
    "Prova de canviar el lloc, l'any o la manera de preguntar-ho."
)
TEXT_INFORME = "Estic preparant l'informe d'aquesta conversa. Te l'avisaré quan estigui llest."
TEXT_INFORME_BUIT = (
    "Encara no hi ha cap consulta en aquesta conversa per fer-ne un informe. "
    "Fes-me primer alguna pregunta sobre les dades."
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
    conversa_nova: bool = False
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
    informe: GenerarInforme | None = None
    veu_per_defecte: int = 3
    _tasques: set[asyncio.Task[None]] = field(default_factory=set)

    # ------------------------------------------------------------ entrada

    async def per_text(self, peticio: NovaConsulta) -> ConsultaCreada:
        """Registra la consulta, lanza el proceso en segundo plano y devuelve el 202."""
        return self._llancar(
            _Peticio(
                consulta_id=_id("cq"),
                conversa_id=peticio.conversa_id or _id("cv"),
                conversa_nova=peticio.conversa_id is None,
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
                conversa_nova=conversa_id is None,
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
            resposta, frases, resultat = await self._respondre(p)
            veu = self._llancar_veu(p, frases)
            await self._publicar(p, Event(tipus="resultat", dades=resposta))
            if veu is not None:
                resposta = await self._esperar_veu(p, resposta, veu)
            await self._desar(resposta, resultat)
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

    async def _desar(self, resposta: Resposta, resultat: Resultat | None) -> None:
        try:
            await self.converses.desar(resposta, resultat)
        except ErrorVida as e:
            # Guardar no debe romper una respuesta que ya ha llegado al usuario.
            log.warning("[%s] no s'ha pogut desar: %s", resposta.consulta_id, e.missatge)

    def _llancar_veu(self, p: _Peticio, frases: list[str]) -> asyncio.Task[str | None] | None:
        """Arranca el TTS en paralelo (P9-2 publica un evento `audio` por frase)."""
        if not (p.resposta_veu and frases):
            return None
        return asyncio.create_task(
            passos_veu.parlar(
                frases, p.consulta_id, self.veu_per_defecte, self.tts, self.fitxers, self.canal
            )
        )

    async def _esperar_veu(
        self, p: _Peticio, resposta: Resposta, veu: asyncio.Task[str | None]
    ) -> Resposta:
        t = time.perf_counter()
        try:
            audio_url = await veu
        except ErrorVida as e:
            log.warning("[%s] sense veu: %s", p.consulta_id, e.missatge)
            return resposta
        temps = resposta.temps_ms.model_copy(update={"tts": _ms(t)})
        resposta = resposta.model_copy(update={"audio_url": audio_url, "temps_ms": temps})
        self.canal.actualitzar_resposta(p.consulta_id, resposta)
        return resposta

    async def _historial(self, p: _Peticio) -> list[MissatgeAgent]:
        """Las últimas consultas respondidas de la conversación, como turnos user/assistant."""
        if p.conversa_nova:
            return []
        try:
            conversa = await self.converses.obtenir(p.conversa_id)
        except NoTrobat:
            return []
        except ErrorVida as e:
            log.warning("[%s] sense historial: %s", p.consulta_id, e.missatge)
            return []
        torns = [r for r in conversa.consultes if r.estat == "ok" and r.consulta is not None]
        missatges: list[MissatgeAgent] = []
        for r in torns[-MAX_TORNS_HISTORIAL:]:
            assert r.consulta is not None
            missatges.append(MissatgeAgent(rol="user", contingut=r.pregunta))
            missatges.append(
                MissatgeAgent(
                    rol="assistant",
                    contingut=f"{r.text_resposta}\n\nSQL utilitzada:\n{r.consulta.sql}",
                )
            )
        return missatges

    async def _informe(self, p: _Peticio, temps: TempsMs) -> Resposta:
        if self.informe is None or p.conversa_nova:
            return self._resposta(p, temps, estat="ok", text=TEXT_INFORME_BUIT)
        creat = await self.informe.crear(NouInforme(conversa_id=p.conversa_id))
        return self._resposta(p, temps, estat="ok", text=TEXT_INFORME, informe_id=creat.informe_id)

    async def _respondre(self, p: _Peticio) -> tuple[Resposta, list[str], Resultat | None]:
        """La `Resposta`, las frases que hay que decir en voz alta y el `Resultat` completo."""
        temps = TempsMs()

        if p.audio is not None:
            await self._fase(p, "transcrivint")
            t = time.perf_counter()
            p.pregunta = await passos_veu.transcriure(p.audio, p.mime, self.stt)
            temps.stt = _ms(t)
            await self._publicar(
                p, Event(tipus="transcripcio", dades=EventTranscripcio(text=p.pregunta))
            )

        veredicte = self.guarda.revisar_pregunta(p.pregunta, p.consulta_id)
        if not veredicte.permesa:
            text = veredicte.motiu or TEXT_BLOQUEJADA
            return self._resposta(p, temps, estat="bloquejada", text=text), [], None

        await self._fase(p, "pensant")
        t = time.perf_counter()
        intencio = await self.decisio.classificar(p.pregunta)
        if intencio == "fora_abast":
            return self._resposta(p, temps, estat="fora_abast", text=TEXT_FORA_ABAST), [], None
        if intencio == "informe":
            return await self._informe(p, temps), [], None
        if intencio in ("ambigua", "no_ho_diu"):
            aclariment = await self.llm.aclarir(p.pregunta, self.cataleg.resum())
            return (
                self._resposta(
                    p, temps, estat="aclariment", text=aclariment.pregunta, aclariment=aclariment
                ),
                [aclariment.pregunta],
                None,
            )

        historial = await self._historial(p)
        await self._fase(p, "consultant")
        agent = await executar_agent(
            p.pregunta, historial, self.llm, self.cataleg, self.guarda, self.consulta, p.consulta_id
        )
        temps.sql = agent.resultat.temps_ms
        resultat = agent.resultat
        if resultat.files_totals == 0:
            return (
                self._resposta(
                    p,
                    temps,
                    estat="sense_dades",
                    text=TEXT_SENSE_DADES,
                    consulta=ConsultaExplicada(
                        sql=agent.sql,
                        explicacio=_explicacio_plantilla(resultat),
                        origen_explicacio="plantilla",
                    ),
                    fonts=self._fonts(agent.sql),
                ),
                [],
                resultat,
            )

        await self._fase(p, "dibuixant")
        t_grafic = time.perf_counter()
        perfil = perfilar(resultat)
        visualitzacio = triar_visualitzacio(resultat, perfil, p.pregunta, p.tipus_preferit)
        fets = calcular_fets(resultat)
        temps.grafic = _ms(t_grafic)

        redaccio = await self.llm.redactar(fets, p.pregunta, agent.sql)
        temps.llm = _ms(t) - (temps.sql or 0) - (temps.grafic or 0)

        if p.resposta_veu and redaccio.frases:
            await self._fase(p, "parlant")

        resposta = self._resposta(
            p,
            temps,
            estat="ok",
            text=redaccio.text_resposta,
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
        return resposta, redaccio.frases, resultat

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
