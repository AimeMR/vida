"""POST /consultes/veu: consulta des d'àudio (Enric, P9-1).

`audio/wav` (16 kHz mono, de vad-web) o `audio/webm` (suport alternatiu); màxim 30 s i 5 MB.
La validació va aquí, abans de `per_veu`, perquè el POST respongui 400/413 directament:
- tipus declarat permès i contingut real coincident (capçalera RIFF/WAVE o EBML);
- no es llegeixen mai més de `MIDA_MAXIMA + 1` bytes;
- durada del WAV llegida de la seva capçalera (serveix per a PCM i per a float32 de vad-web).
  El WebM no porta durada: l'STT el talla a 30 s en convertir-lo.
"""

import struct
from typing import Annotated

from fastapi import APIRouter, File, Form, UploadFile

from vida.adapters.inbound.http.dependencies import Casos
from vida.domain.errors import AudioInvalid, AudioMassaLlarg
from vida.domain.models import ConsultaCreada, TipusGrafic

router = APIRouter(tags=["consultes"])

MIDA_MAXIMA = 5 * 1024 * 1024
DURADA_MAXIMA_S = 30.0
_TIPUS_WAV = {"audio/wav", "audio/x-wav", "audio/wave", "audio/vnd.wave"}
_TIPUS_WEBM = {"audio/webm"}
_EBML = b"\x1a\x45\xdf\xa3"


@router.post(
    "/consultes/veu",
    status_code=202,
    response_model=ConsultaCreada,
    operation_id="crearConsultaVeu",
)
async def crear_consulta_veu(
    casos: Casos,
    audio: Annotated[UploadFile, File()],
    conversa_id: Annotated[str | None, Form()] = None,
    resposta_veu: Annotated[bool, Form()] = True,
    tipus_preferit: Annotated[TipusGrafic | None, Form()] = None,
    font_preferida: Annotated[str | None, Form()] = None,
) -> ConsultaCreada:
    dades = await audio.read(MIDA_MAXIMA + 1)
    mime = validar_audio(dades, audio.content_type or "")
    return await casos.respondre.per_veu(
        dades,
        mime,
        conversa_id,
        resposta_veu,
        tipus_preferit,
        font_preferida,
    )


def validar_audio(dades: bytes, content_type: str) -> str:
    """Retorna el MIME normalitzat (`audio/wav` o `audio/webm`) o llança l'error."""
    if len(dades) > MIDA_MAXIMA:
        raise AudioMassaLlarg("L'àudio és massa gran. El màxim són 5 MB.")
    tipus = content_type.split(";")[0].strip().lower()

    if tipus in _TIPUS_WAV:
        if durada_wav(dades) > DURADA_MAXIMA_S:
            raise AudioMassaLlarg()
        return "audio/wav"
    if tipus in _TIPUS_WEBM:
        if not dades.startswith(_EBML):
            raise AudioInvalid()
        return "audio/webm"
    raise AudioInvalid("Format d'àudio no permès. Envia WAV o WebM.")


def durada_wav(dades: bytes) -> float:
    """Segons d'un WAV a partir dels chunks `fmt ` i `data`. `AudioInvalid` si no quadra."""
    if len(dades) < 12 or dades[:4] != b"RIFF" or dades[8:12] != b"WAVE":
        raise AudioInvalid()
    byte_rate = 0
    pos = 12
    while pos + 8 <= len(dades):
        nom, mida = dades[pos : pos + 4], struct.unpack("<I", dades[pos + 4 : pos + 8])[0]
        cos = pos + 8
        if nom == b"fmt " and mida >= 16 and cos + 16 <= len(dades):
            byte_rate = struct.unpack("<I", dades[cos + 8 : cos + 12])[0]
        elif nom == b"data":
            if byte_rate <= 0:
                raise AudioInvalid()
            restant = len(dades) - cos
            # Alguns gravadors en streaming deixen 0 o 0xFFFFFFFF: compta el que ha arribat.
            mida_real = restant if mida == 0 or mida > restant else mida
            if mida_real <= 0:
                raise AudioInvalid()
            return mida_real / byte_rate
        pos = cos + mida + (mida & 1)  # els chunks s'alineen a 2 bytes
    raise AudioInvalid()
