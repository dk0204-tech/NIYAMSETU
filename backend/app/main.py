from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .api.router import router
from .config import get_settings
from .database import SessionLocal, init_db
from .seed import seed_demo_case, seed_reference_data

settings = get_settings()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    db = SessionLocal()
    try:
        seed_reference_data(db)
        seed_demo_case(db)
    finally:
        db.close()
    yield


app = FastAPI(
    title="NiyamSetu X API",
    description=(
        "AI-powered Regulatory Intelligence and Government Interface Navigator — deterministic demo backend. "
        "Fictional business data. Not an official FSSAI service. No government submissions are made."
    ),
    version="1.0.0",
    lifespan=lifespan,
    docs_url="/docs",
    openapi_url="/api/v1/openapi.json",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(router)


@app.get("/")
def root() -> dict[str, str]:
    return {
        "service": settings.app_name,
        "version": "1.0.0",
        "api": "/api/v1",
        "docs": "/docs",
        "notice": "Demonstration system. Fictional data. Not an official FSSAI service.",
    }
