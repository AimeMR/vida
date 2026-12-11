"""Fake de VeuPort: un MP3 corto de silencio (Enric)."""

# Trama MPEG-1 Layer III, 128 kbps, 44,1 kHz, mono, sin datos de audio (≈ 26 ms cada una).
_TRAMA = b"\xff\xfb\x90\xc4" + b"\x00" * 413
_SILENCI = _TRAMA * 20  # ≈ 0,5 s


class FakeVeu:
    async def sintetitzar(self, frase: str, veu: int) -> bytes:
        return _SILENCI
