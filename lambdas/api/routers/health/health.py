from routers.health import router


@router.get("/health")
async def health():
    return {"status": "ok"}
