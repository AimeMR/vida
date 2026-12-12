"""RenderInformePort con matplotlib (Aimé, P14-1; cedido por Gerard). D61: sustituye a WeasyPrint.

matplotlib guarda directamente en PDF (`PdfPages`) y funciona en Windows sin instalar nada más;
WeasyPrint necesita GTK/Pango del sistema. Cada página es una figura A4 en la que se escribe de
arriba abajo con un cursor vertical; si lo siguiente no cabe, se pasa a una página nueva.

Estructura del informe:
- Portada: título, fecha, resumen, consultas incluidas y cifras clave (`fets`).
- Cada consulta empieza en página nueva: pregunta, respuesta, gráfico principal, tabla (hasta
  10 filas), cómo se ha calculado (explicación y SQL) y fuentes.
"""

import asyncio
import re
import textwrap
import uuid
from dataclasses import dataclass
from datetime import datetime
from pathlib import Path
from typing import Any

import matplotlib

matplotlib.use("Agg")

import matplotlib.pyplot as plt
from matplotlib.backends.backend_pdf import PdfPages
from matplotlib.figure import Figure
from matplotlib.patches import Rectangle

from vida.adapters.outbound.informe.grafics import (
    GRAELLA,
    TEXT,
    TEXT_SUAU,
    dibuixar_grafic,
    format_valor,
)
from vida.adapters.outbound.informe.mapa import dibuixar_mapa
from vida.domain.models import Camp, ChartSpec, DadesInforme, Fet, Fila, Geo, Resposta

A4 = (8.27, 11.69)  # polzades
MARGE = 0.08
DALT = 0.93  # primera línia sota la capçalera
BAIX = 0.06  # per sota hi ha el peu
GROC = "#fde068"
GROC_SUAU = "#fff6c9"
MAX_FILES_TAULA = 10
MAX_COLUMNES_TAULA = 6
MAX_FETS = 8
MAX_LINIES_SQL = 8
ALT_GRAFIC = 0.27
ALT_MAPA = 0.36  # el mapa necessita més alçada que un gràfic de barres
ALT_FILA_TAULA = 0.019


def _sense_markdown(text: str) -> str:
    return re.sub(r"(\*\*|__|\*|_|`)(.+?)\1", r"\2", text).strip()


def _alt_linia(mida: float) -> float:
    return mida * 1.45 / 72 / A4[1]


@dataclass
class _Document:
    """El PDF en construcción: la página actual y su cursor vertical (1 arriba, 0 abajo)."""

    pdf: Any  # PdfPages o cualquier objeto con `savefig(fig)` (matplotlib no tiene tipos aquí)
    data: str
    fig: Figure | None = None
    y: float = DALT
    pagina: int = 0

    # ── pàgines ─────────────────────────────────────────────────────────────

    def nova_pagina(self) -> Figure:
        self.tancar()
        fig = plt.figure(figsize=A4)
        self.pagina += 1
        fig.patches.append(
            Rectangle((0, 0.965), 1, 0.035, transform=fig.transFigure, color=GROC, zorder=0)
        )
        fig.text(
            MARGE,
            0.982,
            "VIDA · Visualització Intel·ligent de Dades Analítiques",
            fontsize=8.5,
            fontweight="bold",
            color=TEXT,
            va="center",
        )
        fig.text(1 - MARGE, 0.982, self.data, fontsize=8, color=TEXT, va="center", ha="right")
        fig.text(MARGE, 0.025, "Dades obertes de Catalunya", fontsize=7.5, color=TEXT_SUAU)
        fig.text(
            1 - MARGE, 0.025, f"Pàgina {self.pagina}", fontsize=7.5, color=TEXT_SUAU, ha="right"
        )
        self.fig, self.y = fig, DALT
        return fig

    def tancar(self) -> None:
        """Guarda la página actual en el PDF, si hay una abierta."""
        if self.fig is not None:
            self.pdf.savefig(self.fig)
            plt.close(self.fig)
            self.fig = None

    def assegurar(self, alt: float) -> Figure:
        """La página actual si cabe `alt`; si no, una nueva."""
        if self.fig is None or self.y - alt < BAIX:
            return self.nova_pagina()
        return self.fig

    # ── contingut ───────────────────────────────────────────────────────────

    def text(
        self,
        text: str,
        mida: float = 10,
        gruix: str = "normal",
        color: str = TEXT,
        amplada: int = 88,
        familia: str = "sans-serif",
        espai_despres: float = 0.006,
    ) -> None:
        # Unos 88 caracteres por línea a 10 pt en el ancho útil; se escala con la mida.
        caracters = max(20, int(amplada * 10 / mida))
        linies: list[str] = []
        for paragraf in text.split("\n"):
            linies += textwrap.wrap(paragraf, caracters) or [""]
        alt = _alt_linia(mida)
        for linia in linies:
            fig = self.assegurar(alt)
            fig.text(
                MARGE,
                self.y,
                linia,
                fontsize=mida,
                fontweight=gruix,
                color=color,
                family=familia,
                va="top",
            )
            self.y -= alt
        self.y -= espai_despres

    def titol_seccio(self, text: str, alt_minim: float = 0.06) -> None:
        """Título de sección; si después no cabe ni un poco de contenido, va a la página nueva."""
        self.assegurar(alt_minim + _alt_linia(11) + 0.008)
        self.y -= 0.008
        self.text(text, mida=11, gruix="bold", espai_despres=0.004)

    def espai(self, fraccio: float) -> None:
        self.y -= fraccio


# ── seccions ────────────────────────────────────────────────────────────────


def _format_fet(fet: Fet) -> str:
    camp = Camp(camp=fet.clau, etiqueta=fet.descripcio, tipus="decimal", unitat=fet.unitat)
    valor = format_valor(fet.valor, camp)
    if fet.unitat and fet.unitat not in ("%", "€", "euros"):
        valor = f"{valor} {fet.unitat}"
    etiqueta = f" ({fet.etiqueta})" if fet.etiqueta else ""
    return f"• {fet.descripcio}{etiqueta}: {valor}"


def _columnes_i_files(r: Resposta) -> tuple[list[Camp], list[Fila]]:
    if r.taula is not None and r.taula.files:
        return r.taula.columnes, r.taula.files
    if r.visualitzacio is not None:
        dades = r.visualitzacio.principal.dades
        return dades.columnes, dades.files
    return [], []


def _grafic(doc: _Document, r: Resposta) -> None:
    if r.visualitzacio is None:
        return
    spec = r.visualitzacio.principal
    titol = _alt_linia(10) + 0.006
    fig = doc.assegurar(titol + ALT_GRAFIC)
    # Hueco a la izquierda para las etiquetas de las barras horizontales y abajo para el eje.
    caixa = (
        MARGE + 0.1,
        doc.y - titol - ALT_GRAFIC + 0.035,
        1 - 2 * MARGE - 0.12,
        ALT_GRAFIC - 0.04,
    )
    if spec.tipus == "mapa" and spec.geo is not None and _mapa(doc, spec, spec.geo, titol):
        return
    ax = fig.add_axes(caixa)
    if not dibuixar_grafic(ax, spec):
        fig.delaxes(ax)
        return
    fig.text(MARGE, doc.y, spec.titol, fontsize=10, fontweight="bold", color=TEXT, va="top")
    doc.espai(titol + ALT_GRAFIC + 0.012)
    if spec.tipus == "mapa":
        doc.text(
            "Al PDF el mapa es mostra com a rànquing dels territoris amb el valor més alt; "
            "el mapa interactiu és a l'aplicació.",
            mida=7.5,
            color=TEXT_SUAU,
        )


def _mapa(doc: _Document, spec: ChartSpec, geo: Geo, titol: float) -> bool:
    """Mapa coroplètic de veritat (E14) i, al costat, el top de territoris. `False` si no es pot."""
    alt = ALT_MAPA
    fig = doc.assegurar(titol + alt)
    base = doc.y - titol - alt
    amplada = 1 - 2 * MARGE
    ax_mapa = fig.add_axes((MARGE, base, amplada * 0.64, alt))
    ax_ranquing = fig.add_axes((MARGE + amplada * 0.67, base + 0.01, amplada * 0.33, alt - 0.02))
    capa = geo.capes[0] if geo.capes else None
    camp = (
        Camp(camp=capa.camp_valor, etiqueta=capa.etiqueta, tipus="decimal", unitat=capa.unitat)
        if capa is not None
        else None
    )
    if not dibuixar_mapa(ax_mapa, ax_ranquing, geo, lambda v: format_valor(v, camp)):
        fig.delaxes(ax_mapa)
        fig.delaxes(ax_ranquing)
        return False
    fig.text(MARGE, doc.y, spec.titol, fontsize=10, fontweight="bold", color=TEXT, va="top")
    doc.espai(titol + alt + 0.012)
    return True


def _taula(doc: _Document, r: Resposta) -> None:
    columnes, files = _columnes_i_files(r)
    if not columnes or not files:
        return
    columnes = columnes[:MAX_COLUMNES_TAULA]
    mostra = files[:MAX_FILES_TAULA]
    alt = ALT_FILA_TAULA * (len(mostra) + 1)
    doc.titol_seccio("Dades", alt_minim=alt)
    fig = doc.assegurar(alt)
    ax = fig.add_axes((MARGE, doc.y - alt, 1 - 2 * MARGE, alt))
    ax.axis("off")
    valors_taula = [[format_valor(f.get(c.camp), c) for c in columnes] for f in mostra]
    taula = ax.table(
        cellText=valors_taula,
        colLabels=[c.etiqueta for c in columnes],
        loc="upper left",
        cellLoc="left",
        colLoc="left",
    )
    taula.auto_set_font_size(False)
    taula.set_fontsize(7.5)
    for (fila, _col), cella in taula.get_celld().items():
        cella.set_edgecolor(GRAELLA)
        cella.set_height(1 / (len(mostra) + 1))
        if fila == 0:
            cella.set_facecolor(GROC_SUAU)
            cella.set_text_props(fontweight="bold", color=TEXT)
    doc.espai(alt + 0.006)
    totals = r.taula.files_totals if r.taula is not None else len(files)
    if totals > len(mostra):
        doc.text(
            f"Es mostren {len(mostra)} de {format_valor(totals)} files. Les dades completes "
            "es poden descarregar en Excel o CSV des de l'aplicació.",
            mida=7.5,
            color=TEXT_SUAU,
        )


def _portada(doc: _Document, informe: DadesInforme) -> None:
    doc.nova_pagina()
    doc.y = 0.92
    doc.text(informe.titol, mida=20, gruix="bold", amplada=78, espai_despres=0.01)
    doc.text(f"Informe generat el {doc.data}", mida=9, color=TEXT_SUAU, espai_despres=0.02)

    doc.titol_seccio("Resum")
    doc.text(_sense_markdown(informe.resum), espai_despres=0.012)

    doc.titol_seccio("Consultes incloses")
    for i, r in enumerate(informe.respostes, start=1):
        doc.text(f"{i}. {r.pregunta}", mida=9.5, espai_despres=0.002)

    fets = [f for f in informe.fets if f.clau != "files"][:MAX_FETS]
    if fets:
        doc.titol_seccio("Xifres clau")
        for f in fets:
            doc.text(_format_fet(f), mida=9.5, espai_despres=0.002)


def _consulta(doc: _Document, r: Resposta, num: int) -> None:
    doc.nova_pagina()
    doc.text(f"{num}. {r.pregunta}", mida=13, gruix="bold", amplada=84, espai_despres=0.01)
    doc.text(_sense_markdown(r.text_resposta), espai_despres=0.012)
    _grafic(doc, r)
    _taula(doc, r)

    if r.consulta is not None:
        doc.titol_seccio("Com s'ha calculat")
        doc.text(r.consulta.explicacio, mida=9)
        sql = " ".join(r.consulta.sql.split())
        linies = textwrap.wrap(sql, 100)[:MAX_LINIES_SQL]
        doc.text("\n".join(linies), mida=7, color=TEXT_SUAU, familia="monospace", amplada=140)

    if r.fonts:
        doc.titol_seccio("Fonts", alt_minim=0.03)
        for f in r.fonts:
            act = (
                f" · actualitzada el {f.data_actualitzacio:%d/%m/%Y}"
                if f.data_actualitzacio
                else ""
            )
            doc.text(f"{f.nom}{act}", mida=8.5, espai_despres=0.0)
            doc.text(f.url, mida=7.5, color=TEXT_SUAU, espai_despres=0.004)


def dibuixar_informe(
    informe: DadesInforme, desti: Path, ara: datetime | None = None, pagines: Any = None
) -> Path:
    """Escribe el PDF en `desti` (bloqueante: llamar con `asyncio.to_thread`).

    `pagines` permite otro destino con `savefig(fig)` (por ejemplo, para revisarlas en PNG).
    """
    data = (ara or datetime.now()).strftime("%d/%m/%Y a les %H:%M")
    propi = pagines is None
    sortida = (
        PdfPages(desti, metadata={"Title": informe.titol, "Creator": "VIDA"}) if propi else pagines
    )
    doc = _Document(pdf=sortida, data=data)
    try:
        _portada(doc, informe)
        for i, r in enumerate(informe.respostes, start=1):
            _consulta(doc, r, i)
        doc.tancar()
    finally:
        if propi:
            sortida.close()
    return desti


@dataclass
class PdfInforme:
    carpeta: Path

    async def render(self, informe: DadesInforme) -> Path:
        directori = self.carpeta / "informes"
        await asyncio.to_thread(directori.mkdir, parents=True, exist_ok=True)
        desti = directori / f"{uuid.uuid4().hex}.pdf"
        return await asyncio.to_thread(dibuixar_informe, informe, desti)
