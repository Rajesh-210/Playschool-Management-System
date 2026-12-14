"""FastAPI application entrypoint for LittleBloom Playschool Management System."""

from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text

from app.config import get_settings
from app.database import Base, SessionLocal, engine
from app.routers import (
    announcements,
    attendance,
    auth,
    children,
    classrooms,
    daily_logs,
    dashboard,
    fees,
    leaves,
    users,
)
from app.seed import seed_database

settings = get_settings()


@asynccontextmanager
async def lifespan(_: FastAPI):
    """Initialize schema and seed demo data on startup."""
    Base.metadata.create_all(bind=engine)
    if settings.seed_on_startup:
        with SessionLocal() as db:
            seed_database(db)
    yield


app = FastAPI(
    title=settings.app_name,
    version="1.0.0",
    description="Fullstack Playschool Management System API (INR billing, daily logs, attendance, admissions).",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health", tags=["Health"])
def health_check() -> dict[str, str]:
    """Liveness & database readiness probe for Docker / Kubernetes."""
    with SessionLocal() as db:
        db.execute(text("SELECT 1"))
    return {"status": "healthy", "database": "connected"}


api_prefix = settings.api_v1_prefix
app.include_router(auth.router, prefix=api_prefix)
app.include_router(dashboard.router, prefix=api_prefix)
app.include_router(users.router, prefix=api_prefix)
app.include_router(classrooms.router, prefix=api_prefix)
app.include_router(children.router, prefix=api_prefix)
app.include_router(attendance.router, prefix=api_prefix)
app.include_router(daily_logs.router, prefix=api_prefix)
app.include_router(fees.router, prefix=api_prefix)
app.include_router(announcements.router, prefix=api_prefix)
app.include_router(leaves.router, prefix=api_prefix)
