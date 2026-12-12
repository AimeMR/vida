"""Códigos Idescat, `geo.capes` y spec del tipo `mapa` (Aimé, P11-1).

Lo usa `visualitzacio.py` (Gerard, D58/D60) cuando el agente propone un mapa:

- `construir_geo(resultat, camp_codi, camps_valor) -> Geo | None`: el bloque `geo` validado.
- `spec_mapa(resultat, camp_codi, camps_valor, titol, motiu)`: el `ChartSpec` completo
  (`geo`, `dades`, `codificacio` y `opcions.mode_mapa`).
- `puntuar_mapa(perfil, resultat)`: detección automática sin propuesta (motor D14, deprecado).

Reglas (docs/06-visualizacion.md, «Mapas»):

- Territorial: columna `codi_geo`, o llamada `codi_comarca`/`codi_municipi`/`codi_provincia`/
  `codi_ccaa`. El nivel sale del perfil, del nombre o de la longitud de los códigos
  (2 → comarca, 5–6 → municipio).
- Ámbito (`geo.ambit`, A19): Catalunya usa códigos Idescat (comarca con 2 dígitos, `"13"`;
  municipio con 6, `"080193"`). España usa códigos INE: municipio con 5 dígitos (`"08019"`),
  provincia y comunidad autónoma con 2. Provincia y CCAA son siempre `espanya`; un municipio es
  `espanya` si sus códigos llegan como texto de 5 dígitos.
- Capas: 1–2 medidas. Con una sola medida y una columna temporal de 2 periodos, una capa por
  periodo (comparativa). Con más periodos, solo el último.
- Cada código aparece una vez por capa; si no, no es un mapa (devuelve None).
- Modo: 2 capas comparables → `comparativa`; municipios con muchos valores → `calor`;
  medida absoluta (`enter`) → `extrusio`; si no, `coropleta`.
"""

from dataclasses import dataclass
from typing import Literal

from vida.domain.models import (
    Camp,
    CapaGeo,
    ChartSpec,
    Codificacio,
    Dades,
    Fila,
    Geo,
    OpcionsGrafic,
    Resultat,
    Valor,
)
from vida.domain.perfil import Perfil

Nivell = Literal["comarca", "municipi", "provincia", "ccaa"]
Ambit = Literal["catalunya", "espanya"]
ModeMapa = Literal["coropleta", "extrusio", "calor", "comparativa"]

_MESURES = ("enter", "decimal", "percentatge")


def _es_valor(c: Camp) -> bool:
    """Una medida que se pinta; una edad en años (`edat_inici_grup`) no lo es."""
    return c.tipus in _MESURES and c.unitat != "anys"


_TEMPS = ("any", "data")
_NOMS_TEMPS = ("any", "data", "mes", "periode")
_DIGITS: dict[Nivell, int] = {"comarca": 2, "municipi": 6, "provincia": 2, "ccaa": 2}
_DIGITS_INE_MUNICIPI = 5
MIN_TERRITORIS = 3
MIN_CALOR = 300
MAX_FILES = 2000


# ---------------------------------------------------------------- códigos


def normalitzar_codi(valor: Valor, nivell: Nivell, ambit: Ambit = "catalunya") -> str | None:
    """Código como texto con los dígitos del nivel y el ámbito; None si no lo parece."""
    if valor is None or isinstance(valor, bool):
        return None
    if isinstance(valor, float):
        if not valor.is_integer():
            return None
        valor = int(valor)
    text = str(valor).strip()
    if not text.isdigit():
        return None
    digits = _DIGITS[nivell]
    if ambit == "espanya" and nivell == "municipi":
        digits = _DIGITS_INE_MUNICIPI
    if len(text) > digits:
        return None
    return text.zfill(digits)


def _nivell_per_nom(camp: str) -> Nivell | None:
    nom = camp.lower()
    if "ccaa" in nom:
        return "ccaa"
    if "provincia" in nom:
        return "provincia"
    if "comarca" in nom:
        return "comarca"
    if "municipi" in nom:
        return "municipi"
    return None


def _nivell_per_valors(valors: list[Valor]) -> Nivell | None:
    llargades = {len(str(v).strip()) for v in valors if v is not None}
    if llargades and llargades <= {1, 2}:
        return "comarca"
    if llargades and llargades <= {5, 6}:
        return "municipi"
    return None


def ambit_de(nivell: Nivell, valors: list[Valor]) -> Ambit:
    """`espanya` para provincia y CCAA, y para municipios con códigos INE (texto de 5 dígitos)."""
    if nivell in ("provincia", "ccaa"):
        return "espanya"
    if nivell == "municipi":
        textos = [v.strip() for v in valors if isinstance(v, str) and v.strip()]
        if textos and all(len(t) == _DIGITS_INE_MUNICIPI for t in textos):
            return "espanya"
    return "catalunya"


def _columnes_geo(perfil: Perfil, resultat: Resultat) -> list[tuple[Camp, Nivell]]:
    """Columnas territoriales con su nivel, en el orden del resultado."""
    nivells_perfil = {p.camp.camp: p.nivell_geo for p in perfil.columnes if p.rol == "geo"}
    trobades: list[tuple[Camp, Nivell]] = []
    for c in resultat.columnes:
        per_nom = _nivell_per_nom(c.camp)
        es_geo = c.tipus == "codi_geo" or c.camp in nivells_perfil
        if not es_geo and not (c.camp.lower().startswith("codi_") and per_nom):
            continue
        nivell = (
            nivells_perfil.get(c.camp)
            or per_nom
            or _nivell_per_valors([f.get(c.camp) for f in resultat.files])
        )
        if nivell:
            trobades.append((c, nivell))
    return trobades


def _triar_geo(perfil: Perfil, resultat: Resultat) -> tuple[Camp, Nivell, dict[int, str]] | None:
    """La columna territorial más fina que tenga códigos válidos en todas las filas."""
    candidates = _columnes_geo(perfil, resultat)
    candidates.sort(key=lambda cn: 0 if cn[1] == "municipi" else 1)
    for camp, nivell in candidates:
        codis: dict[int, str] = {}
        ambit = ambit_de(nivell, [f.get(camp.camp) for f in resultat.files])
        for i, f in enumerate(resultat.files):
            codi = normalitzar_codi(f.get(camp.camp), nivell, ambit)
            if codi is not None:
                codis[i] = codi
        if codis and len(codis) == len(resultat.files):
            return camp, nivell, codis
    return None


# ---------------------------------------------------------------- columnas


def _es_temps(c: Camp) -> bool:
    return c.tipus in _TEMPS or c.camp.lower() in _NOMS_TEMPS


def _columna_nom(resultat: Resultat, nivell: Nivell, excloure: set[str]) -> Camp | None:
    textos = [c for c in resultat.columnes if c.tipus == "text" and c.camp not in excloure]
    for c in textos:
        if c.camp.lower() == nivell:
            return c
    for c in textos:
        if _nivell_per_nom(c.camp) == nivell:
            return c
    return textos[0] if textos else None


def _numero(v: Valor) -> float | None:
    if isinstance(v, bool) or not isinstance(v, int | float):
        return None
    return float(v)


def _etiqueta_periode(v: Valor) -> str:
    if isinstance(v, float) and v.is_integer():
        return str(int(v))
    return str(v)


def _clau_periode(v: Valor) -> tuple[int, str]:
    n = _numero(v)
    return (0, f"{n:020.4f}") if n is not None else (1, str(v))


# ---------------------------------------------------------------- capas


class _Capa:
    def __init__(
        self, camp: Camp, valors: dict[str, float | None], originals: dict[str, Valor]
    ) -> None:
        self.camp = camp
        self.valors = valors
        self.originals = originals

    def a_model(self) -> CapaGeo:
        return CapaGeo(
            camp_valor=self.camp.camp,
            etiqueta=self.camp.etiqueta,
            unitat=self.camp.unitat,
            valors=self.valors,
        )


def _capa(camp: Camp, files: list[tuple[str, Fila]]) -> _Capa | None:
    valors: dict[str, float | None] = {}
    originals: dict[str, Valor] = {}
    for codi, f in files:
        if codi in valors:
            return None
        originals[codi] = f.get(camp.camp)
        valors[codi] = _numero(originals[codi])
    if all(v is None for v in valors.values()):
        return None
    return _Capa(camp, valors, originals)


def _capes_per_periode(
    mesura: Camp, temps: Camp, files: list[tuple[str, Fila]]
) -> tuple[list[_Capa], str | None]:
    """Una capa por periodo (los 2 últimos si hay exactamente 2; si no, el último)."""
    periodes = sorted({f.get(temps.camp) for _, f in files}, key=_clau_periode)
    triats = periodes[-2:] if len(periodes) == 2 else periodes[-1:]
    capes: list[_Capa] = []
    for p in triats:
        etiqueta = _etiqueta_periode(p)
        camp = Camp(
            camp=f"{mesura.camp}_{etiqueta}" if len(triats) > 1 else mesura.camp,
            etiqueta=f"{mesura.etiqueta} {etiqueta}",
            tipus=mesura.tipus,
            unitat=mesura.unitat,
        )
        del_periode = [(codi, f) for codi, f in files if f.get(temps.camp) == p]
        capa = _capa(mesura, del_periode)
        if capa is None:
            return [], None
        capes.append(_Capa(camp, capa.valors, capa.originals))
    subtitol = None if len(triats) > 1 else f"{temps.etiqueta}: {_etiqueta_periode(triats[0])}"
    return capes, subtitol


def _mode(capes: list[_Capa], nivell: Nivell) -> ModeMapa:
    if len(capes) == 2:
        a, b = capes[0].camp, capes[1].camp
        if a.tipus == b.tipus and a.unitat == b.unitat:
            return "comparativa"
    if nivell == "municipi" and len(capes[0].valors) >= MIN_CALOR:
        return "calor"
    if capes[0].camp.tipus == "enter":
        return "extrusio"
    return "coropleta"


_MOTIUS: dict[ModeMapa, str] = {
    "comparativa": "Codis territorials i dues mesures comparables: mapa comparatiu",
    "calor": "Molts municipis amb valor: mapa de calor",
    "extrusio": "Codis territorials i una mesura absoluta: mapa en relleu",
    "coropleta": "Codis territorials i una mesura: mapa de colors",
}
_TERRITORIS: dict[Nivell, str] = {
    "comarca": "comarques",
    "municipi": "municipis",
    "provincia": "províncies",
    "ccaa": "comunitats autònomes",
}


# ---------------------------------------------------------------- montaje


@dataclass
class _Mapa:
    nivell: Nivell
    ambit: Ambit
    camp_geo: Camp
    nom: Camp | None
    capes: list[_Capa]
    etiquetes: dict[str, str]
    territoris: list[str]
    mode: ModeMapa
    subtitol: str | None

    def geo(self) -> Geo:
        return Geo(
            nivell=self.nivell,
            # Sin `ambit` es Catalunya (contrato v1.1): solo se escribe para España.
            ambit="espanya" if self.ambit == "espanya" else None,
            camp_codi=self.camp_geo.camp,
            capes=[c.a_model() for c in self.capes],
            etiquetes=self.etiquetes,
        )

    def spec(self, titol: str, motiu: str | None, puntuacio: float) -> ChartSpec:
        columnes = [self.camp_geo] + ([self.nom] if self.nom else []) + [c.camp for c in self.capes]
        files: list[Fila] = []
        for codi in self.territoris[:MAX_FILES]:
            fila: Fila = {self.camp_geo.camp: codi}
            if self.nom is not None:
                fila[self.nom.camp] = self.etiquetes.get(codi)
            for c in self.capes:
                fila[c.camp.camp] = c.originals.get(codi)
            files.append(fila)
        n = len(self.territoris)
        return ChartSpec(
            id="c_mapa",
            tipus="mapa",
            titol=titol,
            subtitol=self.subtitol,
            puntuacio=round(min(max(puntuacio, 0.0), 1.0), 2),
            motiu=motiu or f"{_MOTIUS[self.mode]} ({n} {_TERRITORIS[self.nivell]})",
            codificacio=Codificacio(x=self.nom or self.camp_geo, y=[c.camp for c in self.capes]),
            opcions=OpcionsGrafic(mode_mapa=self.mode),
            dades=Dades(columnes=columnes, files=files),
            geo=self.geo(),
        )


def _muntar(
    resultat: Resultat,
    camp_codi: Camp,
    nivell: Nivell,
    ambit: Ambit,
    files: list[tuple[str, Fila]],
    geos: set[str],
    mesures: list[Camp],
) -> _Mapa | None:
    """Capas, nombres y modo a partir de las filas con código ya normalizado."""
    nom = _columna_nom(resultat, nivell, geos)
    temps = next((c for c in resultat.columnes if _es_temps(c) and c.camp not in geos), None)
    mesures = [m for m in mesures if temps is None or m.camp != temps.camp]
    if not mesures or not files:
        return None

    subtitol: str | None = None
    if temps is not None and len(mesures) == 1:
        capes, subtitol = _capes_per_periode(mesures[0], temps, files)
    else:
        if temps is not None:
            ultim = max((f.get(temps.camp) for _, f in files), key=_clau_periode)
            files = [(codi, f) for codi, f in files if f.get(temps.camp) == ultim]
            subtitol = f"{temps.etiqueta}: {_etiqueta_periode(ultim)}"
        capes = [c for m in mesures[:2] if (c := _capa(m, files)) is not None]
    if not capes:
        return None

    territoris = set().union(*(c.valors.keys() for c in capes))
    if len(territoris) < MIN_TERRITORIS:
        return None

    etiquetes: dict[str, str] = {}
    if nom is not None:
        for codi, f in files:
            v = f.get(nom.camp)
            if v is not None and codi in territoris:
                etiquetes.setdefault(codi, str(v))

    camp_geo = Camp(camp=camp_codi.camp, etiqueta=camp_codi.etiqueta, tipus="codi_geo", unitat=None)
    return _Mapa(
        nivell=nivell,
        ambit=ambit,
        camp_geo=camp_geo,
        nom=nom,
        capes=capes,
        etiquetes=etiquetes,
        territoris=sorted(territoris),
        mode=_mode(capes, nivell),
        subtitol=subtitol,
    )


def _geos_del_resultat(resultat: Resultat) -> set[str]:
    return {
        c.camp
        for c in resultat.columnes
        if c.tipus == "codi_geo" or (c.camp.lower().startswith("codi_") and _nivell_per_nom(c.camp))
    }


def _mapa_proposat(resultat: Resultat, camp_codi: str, camps_valor: list[str]) -> _Mapa | None:
    """Mapa con la columna de código y las medidas que propone el agente."""
    columnes = {c.camp: c for c in resultat.columnes}
    codi = columnes.get(camp_codi)
    if codi is None or not resultat.files:
        return None
    nivell = _nivell_per_nom(codi.camp) or _nivell_per_valors(
        [f.get(codi.camp) for f in resultat.files]
    )
    if nivell is None:
        return None
    ambit = ambit_de(nivell, [f.get(codi.camp) for f in resultat.files])

    files: list[tuple[str, Fila]] = []
    for f in resultat.files:
        normalitzat = normalitzar_codi(f.get(codi.camp), nivell, ambit)
        if normalitzat is not None:
            files.append((normalitzat, f))
    # Se toleran filas sin código (totales), pero no un resultado mayoritariamente no territorial.
    if len(files) * 2 < len(resultat.files):
        return None

    geos = _geos_del_resultat(resultat) | {codi.camp}
    mesures = [
        columnes[n]
        for n in dict.fromkeys(camps_valor)
        if n in columnes and n not in geos and _es_valor(columnes[n])
    ][:2]
    return _muntar(resultat, codi, nivell, ambit, files, geos, mesures)


# ---------------------------------------------------------------- API pública


def construir_geo(resultat: Resultat, camp_codi: str, camps_valor: list[str]) -> Geo | None:
    """Bloque `geo` validado para 1–2 capas; None si el resultado no se puede pintar como mapa.

    - `camp_codi`: columna con códigos Idescat (Catalunya) o INE (España); se normalizan con ceros.
    - `camps_valor`: medidas numéricas propuestas (se usan las 2 primeras válidas). Con una
      sola medida y 2 periodos en el resultado sale una capa por periodo (comparativa).
    """
    mapa = _mapa_proposat(resultat, camp_codi, camps_valor)
    return mapa.geo() if mapa else None


def spec_mapa(
    resultat: Resultat,
    camp_codi: str,
    camps_valor: list[str],
    titol: str = "",
    motiu: str | None = None,
    puntuacio: float = 0.9,
) -> ChartSpec | None:
    """`ChartSpec` de tipo `mapa` listo para el evento `resultat`; None si no es un mapa."""
    mapa = _mapa_proposat(resultat, camp_codi, camps_valor)
    return mapa.spec(titol, motiu, puntuacio) if mapa else None


def puntuar_mapa(perfil: Perfil, resultat: Resultat, titol: str = "") -> ChartSpec | None:
    """Spec de mapa si hay una columna `codi_geo` y una medida; si no, None (motor D14)."""
    if not resultat.files:
        return None
    geo = _triar_geo(perfil, resultat)
    if geo is None:
        return None
    camp_codi, nivell, codis = geo

    geos = {c.camp for c, _ in _columnes_geo(perfil, resultat)}
    mesures = [c for c in resultat.columnes if _es_valor(c) and c.camp not in geos]
    files = [(codis[i], f) for i, f in enumerate(resultat.files)]
    ambit = ambit_de(nivell, [f.get(camp_codi.camp) for f in resultat.files])
    mapa = _muntar(resultat, camp_codi, nivell, ambit, files, geos, mesures)
    if mapa is None:
        return None

    puntuacio = 0.8
    if len(mapa.territoris) >= 10:
        puntuacio += 0.1
    if mapa.mode == "comparativa":
        puntuacio += 0.05
    return mapa.spec(titol, None, puntuacio)
