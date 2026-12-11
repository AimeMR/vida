"""Text → text que matxa llegeix bé (Enric, P9-2).

Matxa ja llegeix bé els números en català (milers amb punt, decimals amb coma, %, anys):
comprovat amb whisper. Aquí només es neteja el que llegiria malament:
- markdown (`**negreta**`, `#`, vinyetes, enllaços, codi);
- símbols i abreviatures (`€`, `km²`, `hab.`, `p. ex.`…);
- gènere femení de 2 i 200…900 davant de noms femenins («2.000 persones» → «dues mil»).
"""

import re

_SIMBOLS = [
    (r"€", " euros"),
    (r"\bkm²|\bkm2\b", " quilòmetres quadrats"),
    (r"\bm²|\bm2\b", " metres quadrats"),
    (r"\bkm\b", " quilòmetres"),
    (r"\bhab\.?(?=\s|$|[,;:])", "habitants"),
    (r"\bp\. ?ex\.", "per exemple"),
    (r"\baprox\.", "aproximadament"),
    (r"\bpp\b|\bp\.p\.", "punts percentuals"),
    (r"\bvs\.?(?=\s)", "contra"),
    (r"\betc\.", "etcètera"),
    (r"&", " i "),
    (r"\+", " més "),
    (r"/", " "),
]

# Noms femenins habituals a les respostes de VIDA.
_FEMENINS = (
    "persones|dones|llars|famílies|empreses|hectàrees|comarques|vegades|hores|"
    "escoles|places|estacions|línies|setmanes|zones|regions|ciutats|universitats|"
    "persona|dona|llar|família|empresa|hectàrea|comarca|vegada|hora|escola|plaça|"
    "estació|línia|setmana|zona|regió|ciutat|universitat"
)
# 2 → dues, 200 → dues-centes… només quan el número va just davant d'un nom femení.
_NUM_FEMENI = re.compile(rf"\b(\d{{1,3}}(?:\.\d{{3}})*)(\s+(?:{_FEMENINS})\b)")


def normalitzar(text: str) -> str:
    t = text
    t = re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", t)  # [text](url) → text
    t = re.sub(r"`+([^`]*)`+", r"\1", t)  # `codi` → codi
    t = re.sub(r"(\*\*|__|\*|_|~~)", "", t)  # negreta, cursiva, ratllat
    t = re.sub(r"^\s*(#{1,6}|[-*•]|\d+\.)\s+", "", t, flags=re.MULTILINE)  # títols, vinyetes
    for patro, subst in _SIMBOLS:
        t = re.sub(patro, subst, t, flags=re.IGNORECASE)
    t = _NUM_FEMENI.sub(_femeni, t)
    t = re.sub(r"\s+([,.;:!?])", r"\1", t)
    return re.sub(r"\s+", " ", t).strip()


def _femeni(m: re.Match[str]) -> str:
    """Escriu el número en lletres en femení si acaba en 2 o té centenes (200-999)."""
    numero = int(m.group(1).replace(".", ""))
    if numero >= 1_000_000_000:
        return m.group(0)
    return f"{_en_lletres(numero, femeni=True)}{m.group(2)}"


_UNITATS = ["zero", "un", "dos", "tres", "quatre", "cinc", "sis", "set", "vuit", "nou",
            "deu", "onze", "dotze", "tretze", "catorze", "quinze", "setze", "disset",
            "divuit", "dinou"]  # fmt: skip
_DESENES = ["", "", "vint", "trenta", "quaranta", "cinquanta", "seixanta", "setanta",
            "vuitanta", "noranta"]  # fmt: skip


def _en_lletres(n: int, femeni: bool = False) -> str:
    if n < 20:
        if femeni and n == 1:
            return "una"
        if femeni and n == 2:
            return "dues"
        return _UNITATS[n]
    if n < 100:
        d, u = divmod(n, 10)
        if u == 0:
            return _DESENES[d]
        unitat = _en_lletres(u, femeni)
        return f"{_DESENES[d]}-i-{unitat}" if d == 2 else f"{_DESENES[d]}-{unitat}"
    if n < 1000:
        c, resta = divmod(n, 100)
        centenes = (
            "cent" if c == 1 else f"{_en_lletres(c, femeni)}-{'centes' if femeni else 'cents'}"
        )
        return centenes if resta == 0 else f"{centenes} {_en_lletres(resta, femeni)}"
    if n < 1_000_000:
        m, resta = divmod(n, 1000)
        milers = "mil" if m == 1 else f"{_en_lletres(m, femeni)} mil"
        return milers if resta == 0 else f"{milers} {_en_lletres(resta, femeni)}"
    mi, resta = divmod(n, 1_000_000)
    milions = "un milió" if mi == 1 else f"{_en_lletres(mi)} milions"
    return milions if resta == 0 else f"{milions} {_en_lletres(resta, femeni)}"
