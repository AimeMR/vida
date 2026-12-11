"""Rate limit por IP en los POST (docs/09).

Se aplica como dependencia de `api_router`, así cubre todos los routers sin decoradores.
No usamos `SlowAPIMiddleware`: con FastAPI >= 0.16x los routers incluidos no exponen
`endpoint`, el middleware no encuentra la ruta y nunca limita.
"""

from dataclasses import dataclass

from fastapi import Request
from limits import RateLimitItem, parse
from slowapi import Limiter
from slowapi.util import get_remote_address


class LimitPeticionsSuperat(Exception):
    """La IP ha superado `RATE_LIMIT`. `errors.py` la traduce a 429 `LIMIT_PETICIONS`."""


@dataclass(frozen=True)
class LimitPeticions:
    limiter: Limiter
    limit: RateLimitItem


def crear_limit(rate_limit: str) -> LimitPeticions:
    return LimitPeticions(limiter=Limiter(key_func=get_remote_address), limit=parse(rate_limit))


async def limitar_peticions(request: Request) -> None:
    if request.method != "POST":
        return
    lp: LimitPeticions = request.app.state.limit_peticions
    if not lp.limiter.limiter.hit(lp.limit, get_remote_address(request)):
        raise LimitPeticionsSuperat
