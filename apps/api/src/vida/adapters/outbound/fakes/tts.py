"""Fake de VeuPort: un MP3 curt de silenci (Enric)."""

# Trama MPEG-1 Layer III, 128 kbps, 44,1 kHz, mono, sense dades d'àudio (≈ 26 ms cadascuna).
_TRAMA = b"\xff\xfb\x90\xc4" + b"\x00" * 413
_SILENCI = _TRAMA * 20  # ≈ 0,5 s


class FakeVeu:
    async def sintetitzar(self, frase: str, veu: int) -> bytes:
        return _SILENCI
