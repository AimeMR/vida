"""Lectura de `packages/contracts/fixtures/` para los fakes."""

import json
from functools import cache
from pathlib import Path
from typing import Any

from vida.domain.models import Resposta

FIXTURES = Path(__file__).resolve().parents[7] / "packages" / "contracts" / "fixtures"


@cache
def json_fixture(nom: str) -> Any:
    return json.loads((FIXTURES / nom).read_text(encoding="utf-8"))


def resposta_fixture(nom: str = "resposta_barres.json") -> Resposta:
    return Resposta.model_validate(json_fixture(nom))
