"""Veu dins de `RespondrePregunta` (Enric, P9).

- `transcriure`: l'àudio ja ve validat pel router (`http/veu.py`).
- `parlar`: sintetitza les frases amb `PARALLEL_TTS` crides alhora, però publica els
  esdeveniments `audio` en ordre (la 1a sona tan bon punt està llesta). Retorna la URL de l'MP3
  complet (frases unides: les trames MP3 es poden concatenar). Si una frase falla, se salta;
  si fallen totes, llança l'error perquè el cas d'ús segueixi sense veu.
- `FrasesPont` (E10): frases curtes que sonen mentre el pipeline treballa. Se sintetitzen
  una sola vegada (la 1a crida a `/audio/pont`) i es desen; si la neteja de 24 h esborra
  un MP3, es torna a generar en demanar-lo.
- `afegir_frase_nivells` (E13, D62, `docs/16` §6.4): per veu no es pregunta per nivells; es
  respon al nivell demanat i l'última frase ofereix els altres.
"""

import asyncio
import logging
from collections.abc import Sequence
from pathlib import Path

from vida.application.canal_events import CanalEvents
from vida.application.ports import FitxersPort, TranscripcioPort, VeuPort
from vida.domain.errors import ErrorVida, NoTrobat
from vida.domain.models import DimensioNivells, Event, EventAudio, FrasePont, Veredicte

log = logging.getLogger(__name__)

PARALLEL_TTS = 2  # D57: 60 RPM / 20 concurrents per equip
URL_AUDIO = "/api/v1/audio/{}"
URL_PONT = "/api/v1/audio/pont/{}"

# Mateixes frases que packages/contracts/fixtures/frases_pont.json.
FRASES_PONT = (
    "Un moment, creuo les dades…",
    "Deixa'm mirar-ho…",
    "Ara ho consulto…",
    "Estic preparant el gràfic…",
    "Gairebé ho tinc…",
)


def afegir_frase_nivells(frases: list[str], dimensions: Sequence[DimensioNivells]) -> list[str]:
    """Les `frases_veu` amb una última frase que ofereix els altres nivells (E13, D62).

    «També tinc dades per municipis i per províncies.» Només els nivells que no s'han demanat;
    si no n'hi ha cap (o no hi ha `nivells_disponibles`), les frases queden igual.
    """
    altres = [o for d in dimensions for o in d.nivells if not o.demanat]
    if not altres:
        return frases
    totals = {"catalunya": "del conjunt de Catalunya", "espanya": "del conjunt d'Espanya"}
    parts = [totals.get(o.id, f"per {o.etiqueta.lower()}") for o in altres]
    llista = parts[0] if len(parts) == 1 else ", ".join(parts[:-1]) + " i " + parts[-1]
    return [*frases, f"També tinc dades {llista}."]


# Per veu, el veredicte més suau que a la UI (`docs/23` §7 i §9: «Fals» sona brusc).
VEREDICTE_VEU: dict[Veredicte, str] = {
    "cert": "Sí, és correcte",
    "aproximat": "Més o menys",
    "fals": "No ben bé",
    "no_comprovable": "No ho puc comprovar",
}

_ETIQUETES_TEXT = ("És correcte", "És aproximat", "No és correcte", "No ho puc comprovar")


def amb_veredicte(frases: list[str], veredicte: Veredicte) -> list[str]:
    """Les `frases_veu` amb el veredicte davant de la primera (A30): «No ben bé: Barcelona…».

    Si la síntesi ja comença amb l'etiqueta («És correcte.»), es treu per no repetir-la.
    """
    if not frases:
        return [f"{VEREDICTE_VEU[veredicte]}."]
    primera = frases[0].replace("**", "").strip()
    for etiqueta in _ETIQUETES_TEXT:
        if primera.startswith(etiqueta):
            primera = primera[len(etiqueta) :].lstrip(" .:,")
            break
    if not primera:
        return [f"{VEREDICTE_VEU[veredicte]}.", *frases[1:]]
    return [f"{VEREDICTE_VEU[veredicte]}: {primera}", *frases[1:]]


async def transcriure(audio: bytes, mime: str, stt: TranscripcioPort) -> str:
    """P9-1: transcriu. Llança `AudioInvalid` o `ModelNoDisponible`."""
    return await stt.transcriure(audio, mime)


async def parlar(
    frases: list[str],
    consulta_id: str,
    veu: int,
    tts: VeuPort,
    fitxers: FitxersPort,
    canal: CanalEvents,
) -> str | None:
    """P9-2: un esdeveniment `audio` per frase, en ordre, i l'`audio_url` de l'MP3 complet."""
    frases = [f.strip() for f in frases if f.strip()]
    if not frases:
        return None

    limit = asyncio.Semaphore(PARALLEL_TTS)

    async def sintetitzar(frase: str) -> bytes:
        async with limit:
            return await tts.sintetitzar(frase, veu)

    tasques = [asyncio.create_task(sintetitzar(f)) for f in frases]
    trossos: list[bytes] = []
    primer_error: ErrorVida | None = None
    ordre = 0

    try:
        for frase, tasca in zip(frases, tasques, strict=True):
            try:
                mp3 = await tasca
            except ErrorVida as e:
                log.warning("[%s] frase sense veu: %s", consulta_id, e.missatge)
                primer_error = primer_error or e
                continue
            if not mp3:
                continue
            fitxer_id = await fitxers.desar(mp3, "mp3")
            ordre += 1
            trossos.append(mp3)
            await canal.publicar(
                consulta_id,
                Event(
                    tipus="audio",
                    dades=EventAudio(
                        ordre=ordre, text=frase, audio_url=URL_AUDIO.format(fitxer_id)
                    ),
                ),
            )
    finally:
        for tasca in tasques:  # si alguna cosa falla a mig camí, no deixem crides penjades
            tasca.cancel()

    if not trossos:
        if primer_error:
            raise primer_error
        return None
    complet = await fitxers.desar(b"".join(trossos), "mp3")
    return URL_AUDIO.format(complet)


class FrasesPont:
    """E10: MP3 de les frases pont, generats una sola vegada i compartits per tothom."""

    def __init__(self) -> None:
        self._ids: dict[int, str] = {}  # n → fitxer_id
        self._lock = asyncio.Lock()

    async def llistar(self, veu: int, tts: VeuPort, fitxers: FitxersPort) -> list[FrasePont]:
        """Les que tenen àudio. Si matxa no respon, llista buida: l'app calla, no falla."""
        async with self._lock:
            falten = [n for n in range(1, len(FRASES_PONT) + 1) if n not in self._ids]
            if falten:
                limit = asyncio.Semaphore(PARALLEL_TTS)

                async def generar(n: int) -> None:
                    async with limit:
                        await self._generar(n, veu, tts, fitxers)

                await asyncio.gather(*(generar(n) for n in falten))
        return [
            FrasePont(n=n, text=FRASES_PONT[n - 1], audio_url=URL_PONT.format(n))
            for n in sorted(self._ids)
        ]

    async def obrir(self, n: int, veu: int, tts: VeuPort, fitxers: FitxersPort) -> Path:
        if not 1 <= n <= len(FRASES_PONT):
            raise NoTrobat("No hi ha aquesta frase.")
        fitxer_id = self._ids.get(n)
        if fitxer_id:
            try:
                return await fitxers.obrir(fitxer_id)
            except NoTrobat:
                log.info("frase pont %s esborrada per la neteja de 24 h: es regenera", n)
        async with self._lock:
            await self._generar(n, veu, tts, fitxers)
        fitxer_id = self._ids.get(n)
        if not fitxer_id:
            raise NoTrobat("No hi ha aquesta frase.")
        return await fitxers.obrir(fitxer_id)

    async def _generar(self, n: int, veu: int, tts: VeuPort, fitxers: FitxersPort) -> None:
        try:
            mp3 = await tts.sintetitzar(FRASES_PONT[n - 1], veu)
        except ErrorVida as e:
            log.warning("frase pont %s sense veu: %s", n, e.missatge)
            return
        if mp3:
            self._ids[n] = await fitxers.desar(mp3, "mp3")


frases_pont = FrasesPont()
