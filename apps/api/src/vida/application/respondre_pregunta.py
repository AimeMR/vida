"""Caso de uso principal (Aimé base P5-1 · Gerard pipeline definitivo G6 / D56–D60).

Orquesta el pipeline completo y publica eventos SSE:
  Fase 1 (STT si voz) → Guarda de pregunta (`bloquejada`) →
  Fase 2A (`catdecide-1`: cobertura + intención + atajo follow-up) →
  Fase 2B (`catdecide-1`: score complejidad SQL 0/1/2) →
  Fase 3 (Agente SQL escalonado `A(nr)→P(r)→A(r)` + `GuardaSQL` + DuckDB + Barrera 2) →
  Fase 4 (Python: esquema + `fets` + muestra ≤ 20 → `alia-40b (nr)` JSON → `visualitzacio.py`) →
  Fase 5 (SSE `resultat` + TTS frase a frase en paralelo + guardar en SQLite/Parquet + SSE `fi`).

Presupuesto global: 90 s (`TEMPS_ESGOTAT`). Sin intención `informe` (manual desde la card, D59).
"""

import asyncio
import logging
import re
import secrets
import time
from dataclasses import dataclass, field
from datetime import UTC, datetime

from vida.application.canal_events import CanalEvents
from vida.application.generar_informe import GenerarInforme
from vida.application.passos import comprovacio as passos_comprovacio
from vida.application.passos import nivells as passos_nivells
from vida.application.passos import veu as passos_veu
from vida.application.passos.agent import executar_agent_escalonat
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
from vida.domain.comprovacio import (
    ETIQUETES_VEREDICTE,
    NivellPregunta,
    amb_alternativa,
    comprovar,
    es_afirmacio,
    pregunta_de,
)
from vida.domain.errors import ErrorVida, NoTrobat, TempsEsgotat
from vida.domain.fets import calcular_fets
from vida.domain.models import (
    Aclariment,
    Afirmacio,
    Comprovacio,
    ConsultaCreada,
    ConsultaExplicada,
    DimensioNivells,
    Error,
    ErrorDetall,
    Event,
    EventEstat,
    EventFi,
    EventTranscripcio,
    FaseConsulta,
    Fet,
    Font,
    MissatgeAgent,
    ModeConsulta,
    NovaConsulta,
    PropostaVisualitzacio,
    Resposta,
    Resultat,
    SintesiResposta,
    Taula,
    TempsMs,
    TipusGrafic,
    TornPrevi,
    VistaNivell,
    Visualitzacio,
)
from vida.domain.nivells import ETIQUETES, cal_preguntar, text_pregunta
from vida.domain.visualitzacio import ensamblar_visualitzacio

log = logging.getLogger(__name__)

MAX_FILES_TAULA = 2000
MAX_MOSTRA_LLM = 20
MAX_TORNS_HISTORIAL = 3
PRESSUPOST_GLOBAL_S = 90.0

# Umbrales de enrutamiento de Fase 2A (D56, calibrados con catdecide-1 real; G10).
LLINDAR_FORA_ABAST = 0.75
LLINDAR_COBERTURA = 0.50
LLINDAR_ACLARIMENT = 0.70

_MESURES_MOSTRA = frozenset({"enter", "decimal", "percentatge"})
_TEMPS_MOSTRA = frozenset({"any", "data"})

TEXT_FORA_ABAST = (
    "Aquesta pregunta queda fora de les dades obertes que conec. "
    "Puc respondre sobre població municipal, piràmide d'edats, taxa d'atur i renda familiar "
    "disponible bruta de Catalunya."
)
TEXT_BLOQUEJADA = "No puc respondre aquesta pregunta. Pregunta'm sobre dades obertes de Catalunya."
TEXT_SENSE_DADES = (
    "No he trobat dades que responguin aquesta pregunta dins la cobertura disponible. "
    "Prova de canviar el lloc, l'any o la manera de preguntar-ho."
)
MISSATGES: dict[FaseConsulta, str | None] = {
    "transcrivint": "T'escolto…",
    "pensant": "Pensant…",
    "consultant": "Consultant les dades…",
    "dibuixant": "Preparant la resposta…",
    "parlant": None,
}


# «Resum-m'ho en una frase», «Explica-m'ho més senzill»: misma respuesta, otras palabras
# (F12 de G13). Sin números ni más de 8 palabras, para no tragarse «I a Lleida el 2020?».
_RE_REFORMULACIO = re.compile(
    r"\b(?:resum(?:eix|ir)?|explica|reformula|repeteix|torna-ho\s+a\s+dir|m[ée]s\s+curt|"
    r"m[ée]s\s+senzill|en\s+una\s+frase|amb\s+altres\s+paraules)",
    re.IGNORECASE,
)


def es_reformulacio(pregunta: str) -> bool:
    """La pregunta pide reformular la respuesta anterior sin cambiar los datos."""
    return (
        bool(_RE_REFORMULACIO.search(pregunta))
        and not re.search(r"\d", pregunta)
        and len(pregunta.split()) <= 8
    )


def _id(prefix: str) -> str:
    return f"{prefix}_{secrets.token_hex(4)}"


def _ms(inici: float) -> int:
    return round((time.perf_counter() - inici) * 1000)


def _seleccionar_mostra(resultat: Resultat) -> list[dict[str, str | int | float | bool | None]]:
    """Prepara ≤ 12 filas compactas para Fase 4 (en rankings/mapas: top 8 + mínimo)."""
    files = resultat.files
    if not files:
        return []
    camps = {c.camp for c in resultat.columnes}
    es_piramide = "grup_edat" in camps and "sexe" in camps
    es_temporal = any(c.tipus in _TEMPS_MOSTRA for c in resultat.columnes)
    if es_piramide:
        return files[:12]
    if es_temporal:
        if len(files) <= 12:
            return files
        return files[:6] + files[-6:]

    mesura = next((c for c in resultat.columnes if c.tipus in _MESURES_MOSTRA), None)
    if mesura is None:
        return files[:10]

    def _clau(f: dict[str, str | int | float | bool | None]) -> tuple[int, float]:
        v = f.get(mesura.camp)
        if isinstance(v, bool) or not isinstance(v, int | float):
            return (1, 0.0)
        return (0, -float(v))

    ordenades = sorted(files, key=_clau)
    if len(ordenades) <= 10:
        return ordenades
    return ordenades[:8] + ordenades[-1:]


def _frases_cobertura() -> list[str]:
    return [
        (
            "Tinc dades obertes de Catalunya sobre població municipal del 2009 al 2025, "
            "piràmide d'edats, taxa d'atur del 2023 i 2024 i renda familiar disponible bruta "
            "del 2010 al 2023."
        ),
        "Pots consultar dades per municipi, per comarca o de tot Catalunya.",
    ]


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
    nivells: dict[str, list[str]] | None = None  # D62: selección de niveles del usuario
    consulta_origen_id: str | None = None  # D62: responde al aclariment de esa consulta
    preguntar_nivells: bool = True
    mode: ModeConsulta = "preguntar"
    # Modo comprobador (A28): la frase del usuario y lo que afirma. `pregunta` pasa a ser la
    # pregunta para el agente; la `Resposta` guarda la frase original.
    pregunta_usuari: str | None = None
    afirmacio: Afirmacio | None = None
    afirmacio_espanya: bool = False
    afirmacio_nivell: NivellPregunta | None = None


@dataclass
class _ContextConversa:
    missatges: list[MissatgeAgent]
    historial_sql: list[str]
    torn_previ: TornPrevi | None
    ultim_torn: Resposta | None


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
                nivells=peticio.nivells,
                consulta_origen_id=peticio.consulta_origen_id,
                preguntar_nivells=peticio.preguntar_nivells,
                mode=peticio.mode,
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
            resposta, frases, resultat = await asyncio.wait_for(
                self._respondre(p),
                timeout=PRESSUPOST_GLOBAL_S,
            )
            veu = self._llancar_veu(p, frases)
            await self._publicar(p, Event(tipus="resultat", dades=resposta))
            if veu is not None:
                resposta = await self._esperar_veu(p, resposta, veu)
            await self._desar(resposta, resultat)
            await self._publicar(p, Event(tipus="fi", dades=EventFi(consulta_id=p.consulta_id)))
        except TimeoutError:
            err = TempsEsgotat(consulta_id=p.consulta_id)
            log.warning("[%s] %s: %s", p.consulta_id, err.codi, err.missatge)
            await self._error(p, ErrorDetall(codi=err.codi, missatge=err.missatge))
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

    async def _context_conversa(self, p: _Peticio) -> _ContextConversa:
        """Últimos 3 turnos `ok` para historial del agente, 2A (`torn_previ`) y 2B (`sql`)."""
        buit = _ContextConversa(missatges=[], historial_sql=[], torn_previ=None, ultim_torn=None)
        if p.conversa_nova:
            return buit
        try:
            conversa = await self.converses.obtenir(p.conversa_id)
        except NoTrobat:
            return buit
        except ErrorVida as e:
            log.warning("[%s] sense historial: %s", p.consulta_id, e.missatge)
            return buit

        torns = [r for r in conversa.consultes if r.estat == "ok" and r.consulta is not None]
        if not torns:
            return buit

        recents = torns[-MAX_TORNS_HISTORIAL:]
        missatges: list[MissatgeAgent] = []
        historial_sql: list[str] = []
        for r in recents:
            assert r.consulta is not None
            historial_sql.append(r.consulta.sql)
            missatges.append(MissatgeAgent(rol="user", contingut=r.pregunta))
            missatges.append(
                MissatgeAgent(
                    rol="assistant",
                    contingut=f"{r.text_resposta}\n\nSQL utilitzada:\n{r.consulta.sql}",
                )
            )

        ultim = recents[-1]
        columnes_previes = [c.camp for c in ultim.taula.columnes] if ultim.taula else []
        torn_previ = TornPrevi(
            pregunta_previa=ultim.pregunta,
            text_resposta_previa=ultim.text_resposta,
            columnes_previes=columnes_previes,
        )
        return _ContextConversa(
            missatges=missatges,
            historial_sql=historial_sql,
            torn_previ=torn_previ,
            ultim_torn=ultim,
        )

    async def _carregar_resultat_previ(self, ultim: Resposta) -> Resultat | None:
        try:
            return await self.converses.resultat(ultim.consulta_id)
        except (NoTrobat, ErrorVida) as exc:
            log.info("[%s] no s'ha pogut reutilitzar el Resultat previ: %s", ultim.consulta_id, exc)
            return None

    async def _consulta_origen(self, p: _Peticio) -> tuple[Resposta, Resultat] | None:
        """La `Resposta` y el `Resultat` guardados de `consulta_origen_id` (D62), si los hay."""
        if not p.consulta_origen_id:
            return None
        try:
            resposta = await self.converses.resposta(p.consulta_origen_id)
            resultat = await self.converses.resultat(p.consulta_origen_id)
        except ErrorVida as e:
            log.info(
                "[%s] sense consulta origen %s: %s", p.consulta_id, p.consulta_origen_id, e.missatge
            )
            return None
        return resposta, resultat

    def _no_cal_preguntar_nivells(self, ctx: _ContextConversa) -> bool:
        """Follow-up dentro de una conversación que ya ha tratado niveles («I a Lleida?»)."""
        ultim = ctx.ultim_torn
        if ultim is None:
            return False
        ja_per_nivell = bool(ultim.visualitzacio and ultim.visualitzacio.per_nivell)
        return ja_per_nivell or bool(ultim.nivells_disponibles)

    async def _respondre(self, p: _Peticio) -> tuple[Resposta, list[str], Resultat | None]:
        """La `Resposta`, las frases que hay que decir en voz alta y el `Resultat` completo."""
        temps = TempsMs()

        # -------------------------------------------------------- Fase 1: Entrada (STT si voz)
        if p.audio is not None:
            await self._fase(p, "transcrivint")
            t_stt = time.perf_counter()
            p.pregunta = await passos_veu.transcriure(p.audio, p.mime, self.stt)
            temps.stt = _ms(t_stt)
            await self._publicar(
                p, Event(tipus="transcripcio", dades=EventTranscripcio(text=p.pregunta))
            )

        # Guarda de seguridad de la pregunta (Enric, P8) antes de catdecide-1
        veredicte = self.guarda.revisar_pregunta(p.pregunta, p.consulta_id)
        if not veredicte.permesa:
            text = veredicte.motiu or TEXT_BLOQUEJADA
            return self._resposta(p, temps, estat="bloquejada", text=text), [], None

        # -------------------------------------------------------- Fase 2A: Triaje (catdecide-1)
        await self._fase(p, "pensant")
        t_inici = time.perf_counter()
        ctx = await self._context_conversa(p)
        resultat: Resultat | None = None
        sql_usada: str | None = None
        reutilitzat = False
        reutilitzat_directe = False

        # Respuesta a un aclariment de niveles (D62): se reutilizan la SQL y el resultado de
        # la consulta origen, sin repetir 2A, 2B ni el agente.
        origen = await self._consulta_origen(p)
        if origen is not None:
            p.pregunta = origen[0].pregunta
            resultat = origen[1]
            sql_usada = resultat.sql

        if origen is None:
            cobertura = self.cataleg.cobertura()
            # Ola 1.1: saltar catdecide-1 (Fase 2A) cuando el modo comprobador ya está confirmado.
            comprovar_directe = p.mode == "comprovar" or es_afirmacio(p.pregunta)
            triatge = (
                None
                if comprovar_directe
                else await self.decisio.triar(p.pregunta, cobertura, ctx.torn_previ)
            )

            # ---------------------------------------------------- Modo comprobador (A28)
            if comprovar_directe or (
                triatge is not None and triatge.intencio == "afirmacio" and triatge.decidit
            ):
                afirmacio = await passos_comprovacio.extreure(p.pregunta, self.llm, p.consulta_id)
                if afirmacio is not None:
                    pregunta_falta = passos_comprovacio.falta(afirmacio)
                    if pregunta_falta is not None:
                        temps.llm = _ms(t_inici)
                        if p.resposta_veu:
                            await self._fase(p, "parlant")
                        return (
                            self._resposta(
                                p,
                                temps,
                                estat="aclariment",
                                text=pregunta_falta,
                                aclariment=Aclariment(pregunta=pregunta_falta, opcions=[]),
                            ),
                            [pregunta_falta],
                            None,
                        )
                    espanya = await passos_comprovacio.es_de_espanya(
                        afirmacio,
                        guarda=self.guarda,
                        consulta=self.consulta,
                        consulta_id=p.consulta_id,
                    )
                    p.afirmacio = afirmacio
                    p.pregunta_usuari = p.pregunta
                    nivell_pregunta = await passos_comprovacio.nivell_de(
                        afirmacio,
                        p.pregunta,
                        espanya,
                        guarda=self.guarda,
                        consulta=self.consulta,
                        consulta_id=p.consulta_id,
                    )
                    p.pregunta = pregunta_de(afirmacio, espanya=espanya, nivell=nivell_pregunta)
                    p.afirmacio_espanya = espanya
                    p.afirmacio_nivell = nivell_pregunta
                    p.preguntar_nivells = False
                    log.info("[%s] mode comprovador: %s", p.consulta_id, p.pregunta)

            # Si falló la extracción tras saltar 2A, volver al flujo normal con triaje ahora.
            if p.afirmacio is None and triatge is None:
                triatge = await self.decisio.triar(p.pregunta, cobertura, ctx.torn_previ)

            if (
                p.afirmacio is None
                and triatge is not None
                and triatge.intencio == "cobertura"
                and triatge.confianca >= LLINDAR_COBERTURA
            ):
                temps.llm = _ms(t_inici)
                frases_cob = _frases_cobertura()
                if p.resposta_veu:
                    await self._fase(p, "parlant")
                return (
                    self._resposta(
                        p,
                        temps,
                        estat="ok",
                        text=cobertura,
                        fonts=self.cataleg.fonts(),
                    ),
                    frases_cob,
                    None,
                )

            if (
                p.afirmacio is None
                and triatge is not None
                and triatge.intencio == "fora_abast"
                and triatge.confianca >= LLINDAR_FORA_ABAST
            ):
                temps.llm = _ms(t_inici)
                if p.resposta_veu:
                    await self._fase(p, "parlant")
                return (
                    self._resposta(p, temps, estat="fora_abast", text=TEXT_FORA_ABAST),
                    [TEXT_FORA_ABAST],
                    None,
                )

            cal_aclarir = (
                p.afirmacio is None
                and triatge is not None
                and triatge.intencio in ("ambigua", "no_ho_diu")
                and triatge.confianca >= LLINDAR_ACLARIMENT
                and ctx.torn_previ is None
            )
            if cal_aclarir:
                aclariment = await self.llm.aclarir(p.pregunta, cobertura)
                temps.llm = _ms(t_inici)
                if p.resposta_veu:
                    await self._fase(p, "parlant")
                return (
                    self._resposta(
                        p,
                        temps,
                        estat="aclariment",
                        text=aclariment.pregunta,
                        aclariment=aclariment,
                    ),
                    [aclariment.pregunta],
                    None,
                )

            # Atajo follow-up (decided=True estricto en nomes_explicacio_previa, D56)

            if (
                p.afirmacio is None
                and (
                    (
                        triatge is not None
                        and triatge.nomes_explicacio_previa
                        and triatge.decidit_explicacio
                    )
                    or es_reformulacio(p.pregunta)
                )
                and ctx.ultim_torn is not None
            ):
                resultat = await self._carregar_resultat_previ(ctx.ultim_torn)
                if resultat is not None:
                    reutilitzat = True
                    log.info(
                        "[%s] drecera follow-up activada reutilitzant %s",
                        p.consulta_id,
                        ctx.ultim_torn.consulta_id,
                    )

            motiu_fora = (
                passos_comprovacio.fora_de_dades(p.afirmacio, p.afirmacio_espanya)
                if p.afirmacio is not None
                else None
            )
            if p.afirmacio is not None and motiu_fora is not None:
                c_fora = comprovar(p.afirmacio, None).model_copy(update={"motiu": motiu_fora})
                text_fora = f"**{ETIQUETES_VEREDICTE['no_comprovable']}.** {motiu_fora}"
                temps.llm = _ms(t_inici)
                if p.resposta_veu:
                    await self._fase(p, "parlant")
                return (
                    self._resposta(
                        p, temps, estat="sense_dades", text=text_fora, comprovacio=c_fora
                    ),
                    [text_fora.replace("**", "")],
                    None,
                )

            # Modo comprobador: SQL determinista para población, paro y renta (Catalunya + España).
            if not reutilitzat and p.afirmacio is not None:
                directe = await passos_comprovacio.resultat_directe(
                    p.afirmacio,
                    espanya=p.afirmacio_espanya,
                    nivell=p.afirmacio_nivell,
                    guarda=self.guarda,
                    consulta=self.consulta,
                    consulta_id=p.consulta_id,
                )
                if directe is not None:
                    await self._fase(p, "consultant")
                    resultat = directe
                    sql_usada = directe.sql
                    temps.sql = directe.temps_ms
                    reutilitzat_directe = True
                else:
                    motiu_renda = await passos_comprovacio.municipi_sense_renda_cat(
                        p.afirmacio,
                        p.afirmacio_espanya,
                        guarda=self.guarda,
                        consulta=self.consulta,
                        consulta_id=p.consulta_id,
                    )
                    if motiu_renda is not None:
                        c_ren = comprovar(p.afirmacio, None).model_copy(
                            update={"motiu": motiu_renda}
                        )
                        text_ren = f"**{ETIQUETES_VEREDICTE['no_comprovable']}.** {motiu_renda}"
                        temps.llm = _ms(t_inici)
                        if p.resposta_veu:
                            await self._fase(p, "parlant")
                        return (
                            self._resposta(
                                p, temps, estat="sense_dades", text=text_ren, comprovacio=c_ren
                            ),
                            [text_ren.replace("**", "")],
                            None,
                        )

            # ---------------------------------------------------- Fases 2B + 3: Complejidad + SQL
            if not reutilitzat and not reutilitzat_directe:
                nivell = await self.decisio.puntuar_complexitat(
                    p.pregunta, self.cataleg.resum(), ctx.historial_sql
                )
                await self._fase(p, "consultant")
                agent = await executar_agent_escalonat(
                    pregunta=p.pregunta,
                    historial=ctx.missatges,
                    llm=self.llm,
                    cataleg=self.cataleg,
                    guarda=self.guarda,
                    consulta=self.consulta,
                    consulta_id=p.consulta_id,
                    nivell_inicial=nivell,
                )
                resultat = agent.resultat
                sql_usada = agent.sql
                if resultat is not None:
                    temps.sql = resultat.temps_ms

                if agent.estat != "ok" or resultat is None or resultat.files_totals == 0:
                    text_sd = agent.motiu or TEXT_SENSE_DADES
                    if p.afirmacio is not None:
                        # El motivo del agente puede contradecir el catálogo («només Catalunya»).
                        text_sd = (
                            f"**{ETIQUETES_VEREDICTE['no_comprovable']}.** "
                            "No tinc aquesta dada a la base de dades."
                        )
                    temps.llm = max(0, _ms(t_inici) - (temps.sql or 0))
                    if p.resposta_veu:
                        await self._fase(p, "parlant")
                    consulta_exp = (
                        ConsultaExplicada(
                            sql=sql_usada,
                            explicacio=_explicacio_plantilla(resultat),
                            origen_explicacio="plantilla",
                        )
                        if sql_usada and resultat is not None
                        else None
                    )
                    return (
                        self._resposta(
                            p,
                            temps,
                            estat="sense_dades",
                            text=text_sd,
                            consulta=consulta_exp,
                            fonts=self._fonts(sql_usada) if sql_usada else [],
                            comprovacio=(
                                comprovar(p.afirmacio, None) if p.afirmacio is not None else None
                            ),
                        ),
                        [text_sd.replace("**", "")],
                        resultat,
                    )

        assert resultat is not None

        # -------------------------------------------------------- Fase 3b: Niveles (D62)
        vistes: list[tuple[str, Resultat]] = []
        dims: list[DimensioNivells] = []
        if not reutilitzat and p.afirmacio is None:
            dims = await passos_nivells.nivells_oferibles(
                p.pregunta,
                resultat,
                cataleg=self.cataleg,
                guarda=self.guarda,
                consulta=self.consulta,
                consulta_id=p.consulta_id,
            )
            elegits = (p.nivells or {}).get("territori")
            if elegits:
                await self._fase(p, "consultant")
                t_nivells = time.perf_counter()
                vistes = await passos_nivells.calcular_nivells(
                    p.pregunta,
                    resultat,
                    elegits,
                    llm=self.llm,
                    cataleg=self.cataleg,
                    guarda=self.guarda,
                    consulta=self.consulta,
                    consulta_id=p.consulta_id,
                )
                temps.sql = (temps.sql or 0) + _ms(t_nivells)
                if vistes:
                    resultat = vistes[0][1]
                    sql_usada = resultat.sql
                log.info("[%s] nivells %s -> %s", p.consulta_id, elegits, [n for n, _ in vistes])
            elif dims and cal_preguntar(
                dims,
                resultat.files_totals,
                nivells_peticio=p.nivells,
                preguntar_nivells=p.preguntar_nivells,
                per_veu=p.audio is not None,
                canvi_de_filtre=self._no_cal_preguntar_nivells(ctx),
            ):
                # Pregunta de niveles: sin síntesis (rápida). Se guarda el `Resultat` para
                # reutilizarlo cuando llegue la respuesta con `consulta_origen_id`.
                text = text_pregunta(dims)
                temps.llm = max(0, _ms(t_inici) - (temps.sql or 0))
                sql_base = sql_usada or resultat.sql
                return (
                    self._resposta(
                        p,
                        temps,
                        estat="aclariment",
                        text=text,
                        aclariment=Aclariment(
                            pregunta=text, opcions=[], tipus="nivells", dimensions=dims
                        ),
                        consulta=ConsultaExplicada(
                            sql=sql_base,
                            explicacio=_explicacio_plantilla(resultat),
                            origen_explicacio="plantilla",
                        ),
                        fonts=self._fonts(sql_base),
                    ),
                    [text],
                    resultat,
                )

        # -------------------------------------------------------- Fase 4: Síntesis + Visualización
        await self._fase(p, "dibuixant")
        fets = (
            passos_nivells.fets_per_sintesi(vistes) if len(vistes) >= 2 else calcular_fets(resultat)
        )
        mostra = _seleccionar_mostra(resultat)
        comprovacio: Comprovacio | None = None
        if p.afirmacio is not None:
            comprovacio = await self._comprovar(p, p.afirmacio, resultat, sql_usada)
            fets = [*fets, *_fets_comprovacio(comprovacio)]
        if comprovacio is not None:
            if comprovacio.veredicte == "no_comprovable":
                # Sin veredicto el texto es fijo: no gastar una llamada LLM en Fase 4.
                motiu_nc = comprovacio.motiu or TEXT_SENSE_DADES
                sintesi = SintesiResposta(
                    text_resposta=motiu_nc,
                    explicacio=None,
                    frases_veu=[motiu_nc],
                    visualitzacions=[],
                )
            else:
                # Ola 3.1: síntesis ligera (solo 1–2 frases); gráfico ensamblado en Python (< 1 ms).
                sintesi = await self.llm.sintetitzar_comprovacio(comprovacio, fets, mostra)
        else:
            sintesi = await self.llm.sintetitzar_resposta(
                pregunta=p.pregunta,
                sql=None if reutilitzat else sql_usada,
                esquema_resultat=resultat.columnes,
                fets=fets,
                mostra=mostra,
                tipus_preferit=p.tipus_preferit,
            )

        t_grafic = time.perf_counter()
        if (
            reutilitzat
            and not sintesi.visualitzacions
            and ctx.ultim_torn is not None
            and ctx.ultim_torn.visualitzacio is not None
        ):
            visualitzacio = ctx.ultim_torn.visualitzacio
        else:
            visualitzacio = ensamblar_visualitzacio(
                resultat, sintesi.visualitzacions, p.pregunta, p.tipus_preferit
            )
        if len(vistes) >= 2:
            visualitzacio = self._per_nivell(p, visualitzacio, vistes, sintesi.visualitzacions)
        temps.grafic = _ms(t_grafic)
        temps.llm = max(0, _ms(t_inici) - (temps.sql or 0) - (temps.grafic or 0))

        # -------------------------------------------------------- Fase 5: Entrega + Voz
        if p.resposta_veu and sintesi.frases_veu:
            await self._fase(p, "parlant")

        sql_final = sql_usada or (
            ctx.ultim_torn.consulta.sql
            if (reutilitzat and ctx.ultim_torn and ctx.ultim_torn.consulta)
            else resultat.sql
        )
        fonts_finals = (
            ctx.ultim_torn.fonts
            if (reutilitzat and ctx.ultim_torn and ctx.ultim_torn.fonts)
            else self._fonts(sql_final)
        )

        text_final = sintesi.text_resposta
        if comprovacio is not None:
            # El veredicto va delante y lo pone el backend, no el LLM.
            if comprovacio.veredicte == "no_comprovable":
                # Sin veredicto el LLM no debe juzgar la afirmación: texto fijo con el motivo.
                text_final = comprovacio.motiu or TEXT_SENSE_DADES
            text_final = f"**{ETIQUETES_VEREDICTE[comprovacio.veredicte]}.** {text_final}"
        resposta = self._resposta(
            p,
            temps,
            estat="ok",
            text=text_final,
            consulta=ConsultaExplicada(
                sql=sql_final,
                explicacio=sintesi.explicacio or _explicacio_plantilla(resultat),
                origen_explicacio="llm" if sintesi.explicacio else "plantilla",
            ),
            visualitzacio=visualitzacio,
            taula=Taula(
                columnes=resultat.columnes,
                files=resultat.files[:MAX_FILES_TAULA],
                files_totals=resultat.files_totals,
                truncada=resultat.files_totals > MAX_FILES_TAULA,
            ),
            fonts=fonts_finals,
            nivells_disponibles=dims,
            comprovacio=comprovacio,
        )
        frases = sintesi.frases_veu
        if comprovacio is not None and comprovacio.veredicte == "no_comprovable":
            frases = [text_final.replace("**", "")]
        elif comprovacio is not None:
            frases = passos_veu.amb_veredicte(frases, comprovacio.veredicte)
        if p.audio is not None and dims and not vistes:
            # Por voz no se pregunta por los niveles: se responde y se mencionan (D62, F6 de G13).
            frases = passos_veu.afegir_frase_nivells(frases, dims)
        return resposta, frases, resultat

    def _per_nivell(
        self,
        p: _Peticio,
        visualitzacio: Visualitzacio,
        vistes: list[tuple[str, Resultat]],
        propostes: list[PropostaVisualitzacio],
    ) -> Visualitzacio:
        """Una `VistaNivell` por nivel (D62). La primera es la del principal ya ensamblada."""
        principal = vistes[0][0]
        per_nivell = [
            VistaNivell(
                dimensio="territori",
                nivell=principal,
                etiqueta=ETIQUETES[principal],
                principal=visualitzacio.principal,
                alternatives=visualitzacio.alternatives,
            )
        ]
        for nivell, r in vistes[1:]:
            v = ensamblar_visualitzacio(
                r,
                passos_nivells.propostes_per_nivell(propostes, principal, nivell),
                passos_nivells.titol_nivell(p.pregunta, nivell),
                p.tipus_preferit,
            )
            # Ids únicos entre pestañas: `specActivaId` del cliente no se confunde de nivel.
            specs = [
                s.model_copy(update={"id": f"{nivell}_{s.id}"})
                for s in (v.principal, *v.alternatives)
            ]
            per_nivell.append(
                VistaNivell(
                    dimensio="territori",
                    nivell=nivell,
                    etiqueta=ETIQUETES[nivell],
                    principal=specs[0],
                    alternatives=specs[1:],
                )
            )
        return visualitzacio.model_copy(update={"per_nivell": per_nivell})

    def _resposta(
        self, p: _Peticio, temps: TempsMs, *, estat: str, text: str, **extra: object
    ) -> Resposta:
        return Resposta.model_validate(
            {
                "consulta_id": p.consulta_id,
                "conversa_id": p.conversa_id,
                "estat": estat,
                "pregunta": p.pregunta_usuari or p.pregunta,
                "text_resposta": text,
                "fonts": extra.pop("fonts", []),
                "temps_ms": temps,
                "creada": datetime.now(UTC),
                **extra,
            }
        )

    async def _comprovar(
        self, p: _Peticio, a: Afirmacio, resultat: Resultat, sql: str | None
    ) -> Comprovacio:
        """Veredicto de la afirmación con el resultado (y la provincia si es ambiguo)."""
        fonts = self._fonts(sql or resultat.sql)
        c = comprovar(a, resultat, fonts[0].id if fonts else None)
        provincia = await passos_comprovacio.valor_provincia(
            a,
            resultat,
            c.any,
            guarda=self.guarda,
            consulta=self.consulta,
            consulta_id=p.consulta_id,
        )
        if provincia is not None and a.territoris and c.veredicte != "no_comprovable":
            c = amb_alternativa(c, a.territoris[0], "provincia", provincia)
        log.info("[%s] comprovació: %s", p.consulta_id, c.veredicte)
        return c

    def _fonts(self, sql: str) -> list[Font]:
        """Las fuentes de las tablas que aparecen en la SQL."""
        sql_min = sql.lower()
        return [f for f in self.cataleg.fonts() if any(t.lower() in sql_min for t in f.taules)]


def _fets_comprovacio(c: Comprovacio) -> list[Fet]:
    """Las cifras de la comprobación como `fets`: la síntesis puede citarlas sin que la
    verificación de cifras las rechace (A28, `docs/23` §3)."""
    fets: list[Fet] = []
    if c.valor_afirmat is not None:
        fets.append(
            Fet(
                clau="afirmat",
                descripcio="Xifra que afirma l'usuari",
                valor=c.valor_afirmat,
                unitat=c.unitat,
            )
        )
    if c.valor_real is not None:
        fets.append(Fet(clau="real", descripcio="Xifra real", valor=c.valor_real, unitat=c.unitat))
    for v in c.valors:
        if v.valor is not None:
            fets.append(
                Fet(
                    clau=f"valor:{v.nivell or 'territori'}",
                    descripcio=f"Valor real de {v.territori}",
                    valor=v.valor,
                    etiqueta=v.territori,
                )
            )
    if c.diferencia_pct is not None:
        fets.append(
            Fet(clau="diferencia", descripcio="Diferència en %", valor=abs(c.diferencia_pct))
        )
    if c.diferencia_punts is not None:
        fets.append(
            Fet(
                clau="diferencia_punts",
                descripcio="Diferència en punts",
                valor=abs(c.diferencia_punts),
                unitat="punts",
            )
        )
    return fets


def _explicacio_plantilla(resultat: Resultat) -> str:
    """Respaldo determinista si el LLM no explica la consulta."""
    columnes = ", ".join(c.etiqueta for c in resultat.columnes)
    return (
        f"He consultat les dades obertes i he obtingut {resultat.files_totals} files ({columnes})."
    )
