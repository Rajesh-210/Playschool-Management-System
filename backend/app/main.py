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
    enquiries,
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


@app.get("/health", tags=["Health"])
def health_check() -> dict[str, str]:
    """Liveness & database readiness probe for Docker / Kubernetes."""
    with SessionLocal() as db:
        db.execute(text("SELECT 1"))
    return {"status": "healthy", "database": "connected"}


@app.get(f"{settings.api_v1_prefix}/school-info", tags=["School Info"])
def get_school_info() -> dict[str, object]:
    """Return official school profile, address, contacts, and links."""
    return {
        "name": "Edu Vedha International Play School",
        "tagline": "Inspiring Minds, Shaping the Future",
        "address": "Sama Nagar, Saheb Nagar, Kalan, Vanasthalipuram, Hyderabad-500070, Telangana",
        "phones": ["9666464601", "9666464689"],
        "instagram_url": "https://www.instagram.com/edu_vedha/",
        "justdial_url": "https://www.justdial.com/Hyderabad/Edu-Vedha-International-Play-School-Vanasthalipuram/040PXX40-XX40-260508184104-N6P7_BZDET",
        "rating": "4.8",
        "programs": ["Playgroup", "Nursery", "LKG", "UKG"],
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
