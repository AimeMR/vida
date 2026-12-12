"""Comprovacions de la ingesta (Aimé, P3-1).

La descàrrega i la càrrega són un procés offline (`adapters/inbound/cli/`); aquí queda la
regla que no depèn de la tecnologia: el catàleg i la base de dades han de quadrar, perquè
l'agent només veu el que diu el catàleg i la guarda només deixa passar aquestes taules.
"""

from vida.domain.models import TaulaCataleg


def validar_cataleg(cataleg: dict[str, TaulaCataleg], esquema_db: dict[str, set[str]]) -> list[str]:
    """Problemes trobats (buit = tot bé). `esquema_db`: taula → columnes."""
    problemes = []
    for nom, taula in cataleg.items():
        if nom not in esquema_db:
            problemes.append(f"{nom}: és al catàleg però no a la base de dades")
            continue
        if taula.cobertura is None:
            problemes.append(f"{nom}: falta el bloc «cobertura» al catàleg")
        sobren = {c.camp for c in taula.columnes} - esquema_db[nom]
        if sobren:
            problemes.append(f"{nom}: columnes del catàleg que no hi són: {sorted(sobren)}")
    for nom in sorted(set(esquema_db) - set(cataleg)):
        problemes.append(f"{nom}: és a la base de dades però no al catàleg (l'agent no la veurà)")
    return problemes
