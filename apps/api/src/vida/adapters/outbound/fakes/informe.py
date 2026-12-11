"""Fake de RenderInformePort: un PDF de una página (Gerard)."""

import tempfile
from pathlib import Path

from vida.domain.models import DadesInforme


def _pdf_minim(text: str) -> bytes:
    text = text.encode("latin-1", "replace").decode("latin-1").replace("(", "[").replace(")", "]")
    contingut = f"BT /F1 18 Tf 72 760 Td ({text}) Tj ET".encode("latin-1")
    objectes = [
        b"<< /Type /Catalog /Pages 2 0 R >>",
        b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] "
        b"/Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
        b"<< /Length %d >>\nstream\n%s\nendstream" % (len(contingut), contingut),
    ]
    sortida = b"%PDF-1.4\n"
    posicions = []
    for i, obj in enumerate(objectes, start=1):
        posicions.append(len(sortida))
        sortida += b"%d 0 obj\n%s\nendobj\n" % (i, obj)
    xref = len(sortida)
    sortida += b"xref\n0 %d\n0000000000 65535 f \n" % (len(objectes) + 1)
    sortida += b"".join(b"%010d 00000 n \n" % p for p in posicions)
    sortida += b"trailer\n<< /Size %d /Root 1 0 R >>\nstartxref\n%d\n%%%%EOF\n" % (
        len(objectes) + 1,
        xref,
    )
    return sortida


class FakeRenderInforme:
    async def render(self, informe: DadesInforme) -> Path:
        with tempfile.NamedTemporaryFile(suffix=".pdf", delete=False) as f:
            f.write(_pdf_minim(f"{informe.titol} (Dades de mostra)"))
            return Path(f.name)
