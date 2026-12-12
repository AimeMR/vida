"""Historial de la demo (A12): tres conversaciones reales con Aina, en un historial aparte.

Arranca la API en el puerto 8001 con `SQLITE_PATH=data/vida_demo.sqlite` y
`TMP_DIR=data/demo_tmp` y deja el historial de demo en su estado preestablecido:

1. Borra las conversaciones que no son de `CONVERSES` (las de los ensayos).
2. En las de `CONVERSES`, quita las preguntas añadidas después (en directo) y conserva las
   respuestas originales: no se rehacen.
3. Crea las de `CONVERSES` que falten (se reconocen por el título, que es su primera pregunta).

Para añadir una conversación, se añade a `CONVERSES` y se vuelve a ejecutar; para rehacer
una, se borra desde la web y se vuelve a ejecutar.

Hace las preguntas contra Aina real y comprueba cada respuesta. Si una sale mal (estado,
gráfico, cifra o texto de respaldo), borra solo esa conversación nueva y la repite entera,
hasta 3 veces.

No es caché (D56): son respuestas reales guardadas en el historial, como las de
cualquier usuario. Se reabren desde el historial con `make demo`.

Uso: `make demo-historial` (necesita `apps/api/.env` con la clave de Aina).
"""

import json
import os
import sqlite3
import subprocess
import sys
import time
import urllib.error
import urllib.request
from dataclasses import dataclass, field
from pathlib import Path

ARREL = Path(__file__).resolve().parents[2]
API = ARREL / "apps" / "api"
SQLITE = ARREL / "data" / "vida_demo.sqlite"
TMP = ARREL / "data" / "demo_tmp"
PORT = 8001
BASE = f"http://127.0.0.1:{PORT}/api/v1"
INTENTS = 3
RESPATLLER = "valor més alt ("  # inicio del texto de respaldo (_text_des_de_fets)
PROHIBITS = ["dada nul·la"]  # textos que no deben salir en pantalla


@dataclass
class Pas:
    pregunta: str
    estat: str = "ok"
    tipus: str | None = None
    xifres: list[str] = field(default_factory=list)  # deben salir en el texto
    veredicte: str | None = None
    min_files: int = 0  # p. ej. 900 para un mapa por municipios (no por comarcas)
    forcar_tipus: bool = False  # envía `tipus` como `tipus_preferit`
    text_lliure: bool = False  # acepta el texto de respaldo (lo que importa es el gráfico)
    prohibits: list[str] = field(default_factory=list)  # textos que no deben salir
    cal_si: dict[str, str] = field(default_factory=dict)  # si sale la clave, ha de salir el valor
    mode: str | None = None


@dataclass
class Conversa:
    nom: str
    passos: list[Pas]
    intents: int = INTENTS  # intentos por conversación (o por pregunta si `independents`)
    # Cada pregunta en su propia conversación (sin el historial de las anteriores) y se
    # repite solo la que falla; al final se juntan todas en una. En una conversación
    # larga, las últimas preguntas salen peor y un fallo suelto obligaba a repetirlo todo.
    independents: bool = False


# Se crean en este orden; el historial las muestra de la más reciente a la más antigua.
CONVERSES = [
    Conversa(
        "1 · Conversa normal (on obrir una botiga)",
        [
            Pas("Taxa d'atur per municipis el 2024", tipus="mapa", min_files=900),
            Pas("Taxa d'atur de Sabadell el 2024", tipus="kpi", xifres=["10,3"]),
            Pas("Renda per habitant de Sabadell el 2023", tipus="kpi", xifres=["20.303"]),
        ],
    ),
    Conversa(
        "2 · Comprovació de dades (periodista)",
        [
            Pas(
                "Girona té més habitants que Sabadell",
                mode="comprovar",
                veredicte="fals",
                xifres=["108.352", "224.589"],
            ),
            Pas(
                "Barcelona té 2 milions d'habitants",
                mode="comprovar",
                veredicte="fals",
                xifres=["1.713.247"],
            ),
            Pas("Madrid té el doble d'habitants que Barcelona", mode="comprovar", veredicte="cert"),
        ],
    ),
    Conversa(
        "3 · Preguntes per a un informe (article sobre Barcelona)",
        [
            Pas("Evolució de la població de Barcelona 2015–2025", tipus="linia", xifres=["2015"]),
            Pas("Mostra un mapa de la població per comarques el 2024", tipus="mapa"),
            Pas("I el 2023?"),
            Pas("Taxa d'atur per comarques el 2024", tipus="mapa"),
        ],
    ),
    Conversa(
        "4 · Tots els tipus de gràfic",
        [
            Pas(q, tipus=t, forcar_tipus=True, text_lliure=True, **extra)
            for t, q, extra in [
                # Las delicadas primero: en una conversación larga, las últimas preguntas
                # salen peor (el mapa acaba en barras, la pirámide también).
                ("linia", "Evolució de la població de Catalunya 2009–2025", {}),
                ("mapa", "Població per comunitats autònomes el 2025", {"min_files": 19}),
                # Si habla del pico, que sea el grupo correcto (45-49)
                ("piramide", "Com és la piràmide d'edats de Girona?", {"cal_si": {"pic": "45-49"}}),
                (
                    "pastis",
                    "Repartiment de la població de Catalunya per províncies el 2025 "
                    "en un gràfic de pastís",
                    {},
                ),
                (
                    "bombolla",
                    "Relació entre la renda per habitant i l'índex de renda dels 20 municipis "
                    "amb més renda total el 2023, amb la renda total com a mida de la bombolla",
                    # la renda total va en milers d'euros: no són 43,3 milions sinó 43.278
                    {"prohibits": ["M€", "43,3 milions"]},
                ),
                (
                    "dispersio",
                    "Relació entre la població i la taxa d'atur dels municipis el 2024",
                    {},
                ),
                ("histograma", "Histograma de la taxa d'atur dels municipis el 2024", {}),
                ("treemap", "Treemap de la població per comarques el 2024", {}),
                ("kpi", "Quants habitants té Catalunya el 2025?", {}),
                (
                    "area",
                    "Evolució dels homes i les dones a Catalunya 2009–2025 "
                    "en un gràfic d'àrea apilada",
                    {},
                ),
                ("barres", "Gràfic de barres de les 10 comarques més poblades el 2024", {}),
                (
                    "barres_agrupades",
                    "Compara la taxa d'atur del 2023 i del 2024 per comarques",
                    {},
                ),
                (
                    "taula",
                    "Taula amb la població total, homes i dones dels municipis del Bages el 2024",
                    # el segon és Sant Joan de Vilatorrada (11.017), no Sant Fruitós
                    {"prohibits": ["Sant Fruitós"]},
                ),
            ]
        ],
        intents=6,
        independents=True,
    ),
]


def _crida(metode: str, cami: str, cos: dict | None = None) -> dict | list | None:
    dades = json.dumps(cos).encode() if cos is not None else None
    req = urllib.request.Request(
        BASE + cami, data=dades, method=metode, headers={"Content-Type": "application/json"}
    )
    with urllib.request.urlopen(req, timeout=60) as r:
        cos_r = r.read()
    return json.loads(cos_r) if cos_r else None


def _preguntar(pas: Pas, conversa_id: str | None) -> dict:
    cos: dict = {"pregunta": pas.pregunta, "conversa_id": conversa_id, "preguntar_nivells": False}
    if pas.forcar_tipus:
        cos["tipus_preferit"] = pas.tipus
    if pas.mode:
        cos["mode"] = pas.mode
    creada = _crida("POST", "/consultes", cos)
    assert isinstance(creada, dict)
    url = BASE.removesuffix("/api/v1") + creada["events_url"]
    resultat: dict = {}
    with urllib.request.urlopen(url, timeout=150) as r:
        event = None
        for linia_b in r:
            linia = linia_b.decode("utf-8").strip()
            if linia.startswith("event:"):
                event = linia[6:].strip()
            elif linia.startswith("data:"):
                if event == "resultat":
                    resultat = json.loads(linia[5:])
                if event in ("fi", "error"):
                    break
    resultat.setdefault("conversa_id", creada["conversa_id"])
    return resultat


def _problema(pas: Pas, r: dict) -> str | None:
    text = r.get("text_resposta") or ""
    principal = (r.get("visualitzacio") or {}).get("principal") or {}
    if r.get("estat") != pas.estat:
        return f"estat {r.get('estat')}"
    if pas.tipus and principal.get("tipus") != pas.tipus:
        return f"gràfic {principal.get('tipus')}"
    files = (principal.get("dades") or {}).get("files") or []
    if len(files) < pas.min_files:
        return f"{len(files)} files (calen {pas.min_files})"
    if any(p in text for p in pas.prohibits):
        return f"text amb {pas.prohibits}"
    for clau, cal in pas.cal_si.items():
        if clau in text and cal not in text:
            return f"diu «{clau}» sense «{cal}»"
    if RESPATLLER in text and not pas.text_lliure:
        return "text de respaldo"
    if any(p in text for p in PROHIBITS):
        return "text amb dada nul·la"
    if pas.veredicte and (r.get("comprovacio") or {}).get("veredicte") != pas.veredicte:
        return f"veredicte {(r.get('comprovacio') or {}).get('veredicte')}"
    falten = [x for x in pas.xifres if x not in text]
    if falten:
        return f"falten {falten} al text"
    return None


def _fer_conversa(c: Conversa) -> bool:
    for intent in range(1, c.intents + 1):
        print(f"\n== {c.nom} (intent {intent})")
        conversa_id = None
        error = None
        for pas in c.passos:
            t0 = time.time()
            r = _preguntar(pas, conversa_id)
            conversa_id = r["conversa_id"]
            error = _problema(pas, r)
            marca = "MAL" if error else "OK "
            print(f"  {marca} {time.time() - t0:5.1f} s  {pas.pregunta}")
            print(f"        {(r.get('text_resposta') or '')[:160]}")
            if error:
                print(f"        → {error}")
                break
        if not error:
            return True
        if conversa_id:
            _crida("DELETE", f"/converses/{conversa_id}")
    return False


def _fer_independents(c: Conversa) -> bool:
    print(f"\n== {c.nom} (pregunta a pregunta)")
    fetes: list[tuple[str, str]] = []  # (conversa_id, consulta_id)
    for pas in c.passos:
        for intent in range(1, c.intents + 1):
            t0 = time.time()
            r = _preguntar(pas, None)
            error = _problema(pas, r)
            marca = "MAL" if error else "OK "
            print(f"  {marca} {time.time() - t0:5.1f} s  [{intent}] {pas.pregunta}")
            print(f"        {(r.get('text_resposta') or '')[:160]}")
            if not error:
                fetes.append((r["conversa_id"], r["consulta_id"]))
                break
            print(f"        → {error}")
            _crida("DELETE", f"/converses/{r['conversa_id']}")
        else:
            for conversa_id, _ in fetes:
                _crida("DELETE", f"/converses/{conversa_id}")
            return False
    _ajuntar(fetes)
    return True


def _ajuntar(fetes: list[tuple[str, str]]) -> None:
    """Mueve las consultas a la primera conversación, en orden, y borra las demás."""
    desti = fetes[0][0]
    with sqlite3.connect(SQLITE) as db:
        for ordre, (conversa_id, consulta_id) in enumerate(fetes, start=1):
            db.execute(
                "UPDATE consultes SET conversa_id = ?, ordre = ?, "
                "resposta = json_set(resposta, '$.conversa_id', ?) WHERE consulta_id = ?",
                (desti, ordre, desti, consulta_id),
            )
            if conversa_id != desti:
                db.execute("DELETE FROM converses WHERE conversa_id = ?", (conversa_id,))
        db.execute(
            "UPDATE converses SET actualitzada = (SELECT MAX(creada) FROM consultes "
            "WHERE conversa_id = ?) WHERE conversa_id = ?",
            (desti, desti),
        )


def _esperar_api(proces: subprocess.Popen) -> None:
    for _ in range(60):
        if proces.poll() is not None:
            sys.exit("La API no ha arrencat.")
        try:
            salut = _crida("GET", "/salut")
            if isinstance(salut, dict) and salut.get("fakes"):
                sys.exit(f"La API té fakes actius ({salut['fakes']}): cal Aina real.")
            return
        except (urllib.error.URLError, ConnectionError):
            time.sleep(1)
    sys.exit("La API no respon.")


def _existents() -> set[str]:
    converses = _crida("GET", "/converses?limit=200")
    return {c["titol"] for c in converses} if isinstance(converses, list) else set()


def _restaurar() -> None:
    """Borra lo que se ha añadido al historial de demo desde que se creó."""
    per_titol = {c.passos[0].pregunta: c for c in CONVERSES}
    converses = _crida("GET", "/converses?limit=200")
    assert isinstance(converses, list)
    for cv in converses:
        c = per_titol.get(cv["titol"])
        if c is None:
            _crida("DELETE", f"/converses/{cv['conversa_id']}")
            print(f"== Esborrada (no és de la demo): {cv['titol'][:70]}")
            continue
        preguntes = [p.pregunta for p in c.passos]
        with sqlite3.connect(SQLITE) as db:
            files = db.execute(
                "SELECT consulta_id, ordre, json_extract(resposta, '$.pregunta') "
                "FROM consultes WHERE conversa_id = ? ORDER BY ordre",
                (cv["conversa_id"],),
            ).fetchall()
            sobren = [
                consulta_id
                for i, (consulta_id, _, pregunta) in enumerate(files)
                if i >= len(preguntes) or pregunta != preguntes[i]
            ]
            for consulta_id in sobren:
                db.execute("DELETE FROM consultes WHERE consulta_id = ?", (consulta_id,))
                (TMP / "resultats" / f"{consulta_id}.parquet").unlink(missing_ok=True)
        if sobren:
            print(f"== {c.nom}: tretes {len(sobren)} preguntes afegides")


def _crear_noves() -> list[str]:
    existents = _existents()
    fallades = []
    for c in CONVERSES:
        if c.passos[0].pregunta in existents:
            print(f"== {c.nom}: ja existeix, no es toca")
            continue
        if not (_fer_independents(c) if c.independents else _fer_conversa(c)):
            fallades.append(c.nom)
    return fallades


def main() -> None:
    sys.stdout.reconfigure(line_buffering=True)  # type: ignore[union-attr]
    entorn = {
        **os.environ,
        "SQLITE_PATH": str(SQLITE),
        "TMP_DIR": str(TMP),
        "USE_FAKES": "false",
        "PYTHONIOENCODING": "utf-8",
    }
    proces = subprocess.Popen(
        [sys.executable, "-m", "uvicorn", "vida.main:app", "--port", str(PORT)],
        cwd=API,
        env=entorn,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    try:
        _esperar_api(proces)
        _restaurar()
        fallades = _crear_noves()
    finally:
        proces.terminate()
        proces.wait(timeout=10)
    if fallades:
        sys.exit(f"\nNo han sortit bé: {fallades}. Torna-ho a provar o canvia la pregunta.")
    print(f"\nHistorial de la demo a {SQLITE.relative_to(ARREL)}. Obre'l amb `make demo`.")


if __name__ == "__main__":
    main()
