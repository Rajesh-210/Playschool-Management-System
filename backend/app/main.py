"""FastAPI application entrypoint for Edu Vedha International Play School."""

from contextlib import asynccontextmanager
from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from prometheus_fastapi_instrumentator import Instrumentator
from sqlalchemy import text

from app.config import get_settings
from app.database import SessionLocal
from app.migrate import run_migrations
from app.reset_db import ensure_minimal_admin_and_classrooms
from app.routers import (
    academics,
    activities,
    announcements,
    attendance,
    auth,
    children,
    classrooms,
    creator,
    daily_logs,
    dashboard,
    enquiries,
    feedback,
    fees,
    holidays,
    homepage,
    leaves,
    marks,
    scorecards,
    teacher_attendance,
    users,
)
from app.seed import seed_database

settings = get_settings()


@asynccontextmanager
async def lifespan(_: FastAPI):
    """Run Alembic migrations and initialize either demo seed or clean Admin + classrooms."""
    run_migrations()
    with SessionLocal() as db:
        if settings.seed_on_startup:
            seed_database(db)
        else:
            ensure_minimal_admin_and_classrooms(db)
    yield


app = FastAPI(
    title=settings.app_name,
    version="2.0.0",
    description="Edu Vedha International Play School Management System API (INR billing, daily logs, attendance, admissions).",
    swagger_ui_parameters={"docExpansion": "list", "defaultModelsExpandDepth": -1},
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def add_security_headers(request: Request, call_next) -> Response:
    """Attach standard HTTP security headers to every API response."""
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "SAMEORIGIN"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    return response


Instrumentator(should_group_status_codes=True).instrument(app).expose(
    app, endpoint="/metrics", include_in_schema=False
)


@app.get("/health", tags=["Health"])
def health_check() -> dict[str, str]:
    """Liveness & database readiness probe for Docker / Kubernetes."""
    with SessionLocal() as db:
        db.execute(text("SELECT 1"))
    return {"status": "healthy", "database": "connected"}


@app.get(f"{settings.api_v1_prefix}/school-info", tags=["School Info"])
def get_school_info() -> dict[str, object]:
    """Return official school profile, address, contacts, and links."""
    with SessionLocal() as db:
        cfg = homepage.ensure_homepage_config(db)
        phones = [p.strip() for p in cfg.contact_phones.split(",") if p.strip()]
        return {
            "name": cfg.school_name,
            "short_name": cfg.short_name,
            "logo_url": cfg.logo_url,
            "tagline": cfg.tagline,
            "address": cfg.address,
            "phones": phones,
            "contact_email": cfg.contact_email,
            "school_timings": cfg.school_timings,
            "instagram_url": cfg.instagram_url,
            "justdial_url": cfg.justdial_url,
            "rating": cfg.rating_text,
            "programs": [
                "Playgroup",
                "Nursery",
                "LKG",
                "UKG",
                "1st Std",
                "2nd Std",
                "3rd Std",
                "4th Std",
                "5th Std",
            ],
            "max_supported_standard": "12th Std",
        }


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
app.include_router(enquiries.router, prefix=api_prefix)
app.include_router(feedback.router, prefix=api_prefix)
app.include_router(teacher_attendance.router, prefix=api_prefix)
app.include_router(holidays.router, prefix=api_prefix)
app.include_router(academics.router, prefix=api_prefix)
app.include_router(marks.router, prefix=api_prefix)
app.include_router(scorecards.router, prefix=api_prefix)
app.include_router(activities.router, prefix=api_prefix)
app.include_router(homepage.router, prefix=api_prefix)
app.include_router(creator.router, prefix=api_prefix)
