"""Rate limit per IP als POST (docs/09).

S'aplica com a dependència d'`api_router`, així cobreix tots els routers sense decoradors.
No fem servir `SlowAPIMiddleware`: amb FastAPI >= 0.16x els routers inclosos no exposen
`endpoint`, el middleware no troba la ruta i no limita mai.
"""

from dataclasses import dataclass

from fastapi import Request
from limits import RateLimitItem, parse
from slowapi import Limiter
from slowapi.util import get_remote_address


class LimitPeticionsSuperat(Exception):
    """La IP ha superat `RATE_LIMIT`. `errors.py` la tradueix a 429 `LIMIT_PETICIONS`."""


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
