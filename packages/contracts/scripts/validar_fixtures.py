"""Valida los fixtures contra openapi.yaml.

Uso: python packages/contracts/scripts/validar_fixtures.py packages/contracts
Requiere: pyyaml, jsonschema (>= 4.18).
"""

import json
import sys
from pathlib import Path

import jsonschema
import yaml
from referencing import Registry, Resource
from referencing.jsonschema import DRAFT202012

ROOT = Path(sys.argv[1] if len(sys.argv) > 1 else "packages/contracts")
spec = yaml.safe_load((ROOT / "openapi.yaml").read_text(encoding="utf-8"))
registry = Registry().with_resource("urn:api", Resource.from_contents(spec, default_specification=DRAFT202012))


def validar(esquema: str, dades: object) -> None:
    ref = {"$ref": f"urn:api#/components/schemas/{esquema}"}
    jsonschema.Draft202012Validator(ref, registry=registry).validate(dades)


FX = ROOT / "fixtures"

# Fichero JSON → esquema (los arrays se validan elemento a elemento)
MAPA = {
    "resposta_*.json": "Resposta",
    "frases_pont.json": "FrasePont",
    "converses.json": "ConversaResum",
}
EVENTS = {
    "transcripcio": "EventTranscripcio",
    "estat": "EventEstat",
    "audio": "EventAudio",
    "resultat": "EventResultat",
    "fi": "EventFi",
    "error": "EventError",
}

errors = 0
for patro, esquema in MAPA.items():
    for f in sorted(FX.glob(patro)):
        dades = json.loads(f.read_text(encoding="utf-8"))
        try:
            for item in dades if isinstance(dades, list) else [dades]:
                validar(esquema, item)
            print(f"ok    {f.name}")
        except jsonschema.ValidationError as e:
            errors += 1
            print(f"ERROR {f.name}: {e.message} (en {list(e.absolute_path)})")

for f in sorted(FX.glob("*.sse")):
    for bloc in f.read_text(encoding="utf-8").strip().split("\n\n"):
        linies = dict(l.split(": ", 1) for l in bloc.splitlines())
        try:
            validar(EVENTS[linies["event"]], json.loads(linies["data"]))
        except jsonschema.ValidationError as e:
            errors += 1
            print(f"ERROR {f.name} [{linies['event']}]: {e.message}")
    print(f"ok    {f.name}")

sys.exit(1 if errors else 0)
