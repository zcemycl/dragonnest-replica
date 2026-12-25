from fastapi import APIRouter

router = APIRouter(tags=["health"])

from routers.health import health as health  # noqa: E402, F401
