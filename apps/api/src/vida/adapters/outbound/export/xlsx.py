"""Excel de una respuesta con XlsxWriter (Aimé, P12-1, D21).

Hojas:
- **Dades**: el `Resultat` completo como tabla con nombre (`Dades_VIDA`), con el formato
  numérico de cada tipo de columna. Es la tabla que Power BI importa por nombre.
- **Gràfic**: los datos del gráfico principal (`ChartSpec.dades`, ya agregados en el
  dominio) y un gráfico nativo equivalente cuando el tipo es `barres`, `barres_agrupades`,
  `linia`, `area`, `pastis` o `dispersio` (docs/06 §115). Para el resto no hay hoja.
- **Consulta**: pregunta, respuesta, SQL, explicación, fecha y número de filas.
- **Fonts**: las fuentes oficiales con su enlace.

Aquí no se calcula nada nuevo: solo se copian datos que ya vienen del dominio. Lo único
que se hace es pivotar `serie` a columnas, porque un gráfico de Excel lo necesita así.
"""

import re
from pathlib import Path
from typing import Any

import xlsxwriter
from xlsxwriter.workbook import Workbook
from xlsxwriter.worksheet import Worksheet

from vida.domain.models import Camp, ChartSpec, Resposta, Resultat, TipusCamp, Valor

NOM_TAULA = "Dades_VIDA"
FILA_TAULA = 3  # 0-based: título, nota y una fila en blanco encima
TIPUS_AMB_GRAFIC = ("barres", "barres_agrupades", "linia", "area", "pastis", "dispersio")
MAX_FILES_GRAFIC = 2000
COLORS = ["#E8A93A", "#4C78A8", "#59A14F", "#E15759", "#76B7B2", "#B07AA1", "#9C755F"]

_FORMATS: dict[TipusCamp, str | None] = {
    "text": None,
    "codi_geo": "@",
    "data": None,
    "enter": "#,##0",
    "any": "0",
    "decimal": "#,##0.00",
    "percentatge": '0.0" %"',  # los valores ya son puntos porcentuales (7,6), no fracciones
}


def _capcalera(c: Camp) -> str:
    return f"{c.etiqueta} ({c.unitat})" if c.unitat else c.etiqueta


def _sense_markdown(text: str) -> str:
    return re.sub(r"[*_`#]", "", text).strip()


def _valor_excel(v: Valor) -> Valor:
    return int(v) if isinstance(v, bool) else v


def _amplades(ws: Worksheet, capcaleres: list[str], files: list[list[Valor]]) -> None:
    for i, cap in enumerate(capcaleres):
        mostra = [len(str(f[i])) for f in files[:200] if f[i] is not None]
        ws.set_column(i, i, min(max([len(cap), *mostra]) + 2, 60))


class XlsxExporter:
    def escriure(
        self, resultat: Resultat, titol: str, desti: Path, resposta: Resposta | None
    ) -> None:
        wb = xlsxwriter.Workbook(str(desti), {"strings_to_numbers": False})
        try:
            f = _Formats(wb)
            self._dades(wb, f, resultat, titol, resposta)
            vis = resposta.visualitzacio if resposta else None
            principal = vis.principal if vis else None
            if principal is not None and principal.tipus in TIPUS_AMB_GRAFIC:
                self._grafic(wb, f, principal)
            self._consulta(wb, f, resultat, resposta)
            if resposta is not None and resposta.fonts:
                self._fonts(wb, f, resposta)
        finally:
            wb.close()

    # ------------------------------------------------------------ Dades

    def _dades(
        self, wb: Workbook, f: "_Formats", r: Resultat, titol: str, resposta: Resposta | None
    ) -> None:
        ws = wb.add_worksheet("Dades")
        ws.write(0, 0, titol, f.titol)
        fonts = ", ".join(x.nom for x in resposta.fonts) if resposta else ""
        nota = f"{r.files_totals} files" + (f" · Font: {fonts}" if fonts else "")
        ws.write(1, 0, nota, f.nota)

        capcaleres = [_capcalera(c) for c in r.columnes]
        files = [[_valor_excel(fila.get(c.camp)) for c in r.columnes] for fila in r.files]
        if not r.columnes:
            return
        darrera_fila = FILA_TAULA + max(len(files), 1)
        ws.add_table(
            FILA_TAULA,
            0,
            darrera_fila,
            len(r.columnes) - 1,
            {
                "name": NOM_TAULA,
                "style": "Table Style Light 9",
                "columns": [
                    {"header": cap, "format": f.per_tipus(c.tipus)}
                    for cap, c in zip(capcaleres, r.columnes, strict=True)
                ],
                "data": files or [[None] * len(r.columnes)],
            },
        )
        _amplades(ws, capcaleres, files)
        ws.freeze_panes(FILA_TAULA + 1, 0)

    # ------------------------------------------------------------ Gràfic

    def _grafic(self, wb: Workbook, f: "_Formats", spec: ChartSpec) -> None:
        cod = spec.codificacio
        if cod.x is None or not cod.y:
            return
        files = spec.dades.files[:MAX_FILES_GRAFIC]
        if not files:
            return
        ws = wb.add_worksheet("Gràfic")

        # Taula ampla: x + una columna per mesura (o per valor de `serie`).
        if cod.serie is not None:
            y = cod.y[0]
            series = list(dict.fromkeys(str(fl.get(cod.serie.camp)) for fl in files))
            xs = list(dict.fromkeys(fl.get(cod.x.camp) for fl in files))
            valors: dict[tuple[Any, str], Valor] = {
                (fl.get(cod.x.camp), str(fl.get(cod.serie.camp))): fl.get(y.camp) for fl in files
            }
            capcaleres = [_capcalera(cod.x), *series]
            dades = [[x, *[valors.get((x, s)) for s in series]] for x in xs]
            formats_y = [y.tipus] * len(series)
        else:
            capcaleres = [_capcalera(cod.x), *[_capcalera(c) for c in cod.y]]
            dades = [[fl.get(cod.x.camp), *[fl.get(c.camp) for c in cod.y]] for fl in files]
            formats_y = [c.tipus for c in cod.y]

        ws.write_row(0, 0, capcaleres, f.capcalera)
        for i, fila in enumerate(dades, start=1):
            ws.write(i, 0, _valor_excel(fila[0]), f.per_tipus(cod.x.tipus))
            for j, v in enumerate(fila[1:], start=1):
                ws.write(i, j, _valor_excel(v), f.per_tipus(formats_y[j - 1]))
        _amplades(ws, capcaleres, dades)

        chart = self._chart(wb, spec)
        n = len(dades)
        n_series = 1 if spec.tipus == "pastis" else len(capcaleres) - 1
        for j in range(1, n_series + 1):
            serie: dict[str, Any] = {
                "name": ["Gràfic", 0, j],
                "categories": ["Gràfic", 1, 0, n, 0],
                "values": ["Gràfic", 1, j, n, j],
            }
            if spec.tipus == "pastis":
                serie["points"] = [{"fill": {"color": COLORS[k % len(COLORS)]}} for k in range(n)]
            elif spec.tipus == "dispersio":
                color = COLORS[(j - 1) % len(COLORS)]
                serie["marker"] = {"type": "circle", "size": 6, "fill": {"color": color}}
            else:
                color = COLORS[(j - 1) % len(COLORS)]
                serie["fill" if spec.tipus != "linia" else "line"] = {"color": color}
            chart.add_series(serie)

        chart.set_title({"name": spec.titol})
        if spec.tipus != "pastis":
            chart.set_x_axis({"name": cod.x.etiqueta})
            chart.set_y_axis({"name": _capcalera(cod.y[0]), "major_gridlines": {"visible": True}})
        llegenda = n_series > 1 or spec.tipus == "pastis"
        chart.set_legend({"position": "bottom" if llegenda else "none"})
        chart.set_size({"width": 760, "height": 440})
        ws.insert_chart(1, len(capcaleres) + 1, chart)

    def _chart(self, wb: Workbook, spec: ChartSpec) -> Any:
        horitzontal = spec.opcions.orientacio == "horitzontal"
        apilat = spec.opcions.apilat
        opcions: dict[str, str]
        match spec.tipus:
            case "barres" | "barres_agrupades":
                opcions = {"type": "bar" if horitzontal else "column"}
                if apilat:
                    opcions["subtype"] = "stacked"
            case "linia":
                opcions = {"type": "line"}
            case "area":
                opcions = {"type": "area", **({"subtype": "stacked"} if apilat else {})}
            case "pastis":
                opcions = {"type": "pie"}
            case _:
                opcions = {"type": "scatter"}
        chart = wb.add_chart(opcions)
        if horitzontal and spec.tipus in ("barres", "barres_agrupades"):
            chart.set_y_axis({"reverse": True})  # el primero arriba, como en la web
        return chart

    # ------------------------------------------------------------ Consulta / Fonts

    def _consulta(
        self, wb: Workbook, f: "_Formats", r: Resultat, resposta: Resposta | None
    ) -> None:
        ws = wb.add_worksheet("Consulta")
        ws.set_column(0, 0, 18)
        ws.set_column(1, 1, 100)
        files: list[tuple[str, str]] = []
        if resposta is not None:
            files += [
                ("Pregunta", resposta.pregunta),
                ("Resposta", _sense_markdown(resposta.text_resposta)),
            ]
            if resposta.creada is not None:
                files.append(("Data", resposta.creada.strftime("%d/%m/%Y %H:%M")))
        files.append(("SQL", r.sql))
        if resposta is not None and resposta.consulta is not None:
            files.append(("Com s'ha obtingut", resposta.consulta.explicacio))
        files.append(("Files", str(r.files_totals)))
        files.append(("Generat per", "VIDA · Visualització Intel·ligent de Dades Analítiques"))
        for i, (clau, valor) in enumerate(files):
            ws.write(i, 0, clau, f.capcalera)
            ws.write(i, 1, valor, f.codi if clau == "SQL" else f.ajustat)

    def _fonts(self, wb: Workbook, f: "_Formats", resposta: Resposta) -> None:
        ws = wb.add_worksheet("Fonts")
        ws.write_row(0, 0, ["Font", "Enllaç", "Actualització", "Taules"], f.capcalera)
        for i, font in enumerate(resposta.fonts, start=1):
            ws.write(i, 0, font.nom)
            ws.write_url(i, 1, font.url, string=font.url)
            data = font.data_actualitzacio.strftime("%d/%m/%Y") if font.data_actualitzacio else ""
            ws.write(i, 2, data)
            ws.write(i, 3, ", ".join(font.taules))
        ws.set_column(0, 0, 50)
        ws.set_column(1, 1, 60)
        ws.set_column(2, 3, 18)


class _Formats:
    def __init__(self, wb: Workbook) -> None:
        self.titol = wb.add_format({"bold": True, "font_size": 14})
        self.nota = wb.add_format({"italic": True, "font_color": "#666666"})
        self.capcalera = wb.add_format({"bold": True, "bg_color": "#FDF3D8", "valign": "top"})
        self.ajustat = wb.add_format({"text_wrap": True, "valign": "top"})
        self.codi = wb.add_format({"font_name": "Consolas", "text_wrap": True, "valign": "top"})
        self._tipus = {
            t: wb.add_format({"num_format": fmt}) if fmt else None for t, fmt in _FORMATS.items()
        }

    def per_tipus(self, tipus: TipusCamp) -> Any:
        return self._tipus[tipus]
