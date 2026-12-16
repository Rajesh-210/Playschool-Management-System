"""Meet the Creator (Rajesh Chilukuri) profile API & persistent photo storage."""

import json
import mimetypes
from pathlib import Path
import re
import uuid
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.auth import require_roles
from app.config import get_settings
from app.database import get_db
from app.models import CreatorProfile, User
from app.schemas import CreatorProfileOut, CreatorProfileUpdate, CreatorSkillGroup

router = APIRouter(prefix="/creator", tags=["Meet the Creator"])

IMAGE_EXTS = {".png", ".jpg", ".jpeg", ".webp"}
MAX_PHOTO_BYTES = 10 * 1024 * 1024  # 10 MB
SAFE_FILE_RE = re.compile(r"^creator_[a-f0-9]{32}\.[a-z0-9]{2,5}$")

DEFAULT_SKILL_GROUPS = [
    {
        "category": "DevOps & Automation",
        "skills": [
            {"name": "Docker", "description": "Multi-stage containerization for backend, frontend & proxy services."},
            {"name": "Kubernetes", "description": "Scalable container orchestration, health probes & rolling deployments."},
            {"name": "Jenkins", "description": "Automated build, lint, pytest & Trivy security CI/CD pipelines."},
            {"name": "CI/CD Pipelines", "description": "End-to-end automated testing, image tagging & zero-downtime delivery."},
            {"name": "Git & GitHub", "description": "Version control, branching workflows & automated SCM webhooks."},
        ],
    },
    {
        "category": "Cloud & Infrastructure",
        "skills": [
            {"name": "AWS", "description": "EC2 provisioning, security groups, networking & cloud hosting."},
            {"name": "Linux", "description": "Server administration, shell automation, systemd & container hosts."},
            {"name": "Cloud Infrastructure", "description": "Resilient multi-service topologies with automated TLS termination."},
            {"name": "Server Management", "description": "Reverse proxies, resource tuning, logging & uptime monitoring."},
            {"name": "Terraform", "description": "Declarative infrastructure-as-code for reproducible cloud stacks."},
            {"name": "Infrastructure Automation", "description": "Repeatable provisioning and configuration pipelines."},
        ],
    },
    {
        "category": "Application Development & Architecture",
        "skills": [
            {"name": "Application Architecture", "description": "Clean modular APIs, role-based access control & spatial UI design."},
            {"name": "API Integration", "description": "RESTful FastAPI endpoints, OpenAPI contracts & interactive UI clients."},
            {"name": "Database Integration", "description": "PostgreSQL schemas, Alembic migrations & reliable data integrity."},
            {"name": "Deployment & Hosting", "description": "Production Docker Compose stacks with Caddy automatic HTTPS."},
            {"name": "Performance Optimization", "description": "Code splitting, byte-range media streaming & responsive UI tuning."},
        ],
    },
]

DEFAULT_PROJECT_MODULES = [
    "Student Management",
    "Parent Portal",
    "Teacher Portal",
    "Admin Dashboard",
    "Fee Management",
    "Subjects & Class Management",
    "Examination Management",
    "Exam Timetables",
    "Student Scorecards",
    "Activities & Media Gallery",
    "Public School Website",
]

DEFAULT_INTRO = (
    "I am Rajesh Chilukuri, a DevOps Engineer passionate about technology, innovation and transforming ideas into meaningful digital experiences.\n\n"
    "I believe every great application starts with an idea. My approach combines creative thinking, technical knowledge, problem-solving and modern engineering practices to turn concepts into reliable, scalable and user-friendly applications.\n\n"
    "From understanding an idea and designing its architecture to developing features, automating workflows and deploying applications to the cloud, I enjoy bringing technology and creativity together.\n\n"
    "I don't just focus on writing code. I focus on building solutions that solve real-world problems."
)


def _media_root() -> Path:
    root = Path(get_settings().media_dir).resolve()
    root.mkdir(parents=True, exist_ok=True)
    return root


def _delete_photo_file(stored_filename: str) -> None:
    if not stored_filename or not SAFE_FILE_RE.match(stored_filename):
        return
    target = (_media_root() / stored_filename).resolve()
    if target.parent == _media_root() and target.is_file():
        target.unlink(missing_ok=True)


BUNDLED_PORTRAIT_PATH = Path(__file__).resolve().parents[1] / "assets" / "rajesh_creator_portrait.jpg"


def _seed_bundled_portrait(row: CreatorProfile) -> None:
    """Copy the cropped official creator portrait into persistent media_dir if untouched."""
    if not BUNDLED_PORTRAIT_PATH.is_file():
        return
    stored = f"creator_{uuid.uuid4().hex}.jpg"
    dest = (_media_root() / stored).resolve()
    if dest.parent != _media_root():
        return
    dest.write_bytes(BUNDLED_PORTRAIT_PATH.read_bytes())
    row.photo_stored_filename = stored
    row.photo_url = f"/api/v1/creator/photo/{stored}"


def ensure_creator_profile(db: Session) -> CreatorProfile:
    row = db.get(CreatorProfile, 1)
    if row is not None:
        if not row.photo_stored_filename and not row.photo_url and row.updated_by is None:
            _seed_bundled_portrait(row)
            if row.photo_stored_filename:
                db.commit()
                db.refresh(row)
        return row
    row = CreatorProfile(
        id=1,
        is_visible=True,
        full_name="RAJESH CHILUKURI",
        professional_title="DEVOPS ENGINEER | TECHNOLOGY INNOVATOR",
        main_headline="I Don't Just Imagine Technology. I Build It.",
        tagline="Think Beyond Possibilities. Design With Creativity. Build With Purpose. Deploy With Confidence.",
        sub_tagline="From Imagination to Implementation — I Make Technology Happen.",
        signature_statement="I Turn Ideas Into Digital Experiences. I Engineer Them. I Automate Them. I Bring Them to Life.",
        introduction=DEFAULT_INTRO,
        photo_url="",
        photo_stored_filename="",
        skills_json=json.dumps(DEFAULT_SKILL_GROUPS),
        project_title="Smart School Management Platform",
        project_description=(
            "A modern school management platform designed to simplify academic administration, "
            "improve communication between parents and teachers, and provide a seamless digital experience "
            "for school management."
        ),
        project_modules_json=json.dumps(DEFAULT_PROJECT_MODULES),
        contact_email="",
        contact_phone="",
        github_url="",
        linkedin_url="",
    )
    _seed_bundled_portrait(row)
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


def _to_out(row: CreatorProfile) -> CreatorProfileOut:
    try:
        groups = [CreatorSkillGroup(**g) for g in json.loads(row.skills_json)]
    except Exception:
        groups = [CreatorSkillGroup(**g) for g in DEFAULT_SKILL_GROUPS]
    try:
        modules = [str(m) for m in json.loads(row.project_modules_json)]
    except Exception:
        modules = list(DEFAULT_PROJECT_MODULES)

    return CreatorProfileOut(
        id=row.id,
        is_visible=row.is_visible,
        full_name=row.full_name,
        professional_title=row.professional_title,
        main_headline=row.main_headline,
        tagline=row.tagline,
        sub_tagline=row.sub_tagline,
        signature_statement=row.signature_statement,
        introduction=row.introduction,
        photo_url=row.photo_url,
        skill_groups=groups,
        project_title=row.project_title,
        project_description=row.project_description,
        project_modules=modules,
        contact_email=row.contact_email,
        contact_phone=row.contact_phone,
        github_url=row.github_url,
        linkedin_url=row.linkedin_url,
        updated_at=row.updated_at,
    )


@router.get("", response_model=CreatorProfileOut)
def get_creator_profile(db: Session = Depends(get_db)) -> CreatorProfileOut:
    """Public unauthenticated endpoint returning the Meet the Creator profile."""
    return _to_out(ensure_creator_profile(db))


@router.put("", response_model=CreatorProfileOut)
def update_creator_profile(
    payload: CreatorProfileUpdate,
    db: Session = Depends(get_db),
    admin: User = Depends(require_roles("ADMIN")),
) -> CreatorProfileOut:
    """Update Meet the Creator text, visibility, editable skills, featured project & contact details (ADMIN only)."""
    row = ensure_creator_profile(db)
    updates = payload.model_dump(exclude_unset=True)
    if "skill_groups" in updates and updates["skill_groups"] is not None:
        row.skills_json = json.dumps(updates.pop("skill_groups"))
    if "project_modules" in updates and updates["project_modules"] is not None:
        row.project_modules_json = json.dumps([str(m).strip() for m in updates.pop("project_modules") if str(m).strip()])
    for field, val in updates.items():
        setattr(row, field, val.strip() if isinstance(val, str) else val)
    row.updated_by = admin.id
    db.commit()
    db.refresh(row)
    return _to_out(row)


@router.post("/photo", response_model=CreatorProfileOut)
async def upload_creator_photo(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    admin: User = Depends(require_roles("ADMIN")),
) -> CreatorProfileOut:
    """Upload or replace the creator profile portrait into persistent media storage (ADMIN only)."""
    row = ensure_creator_profile(db)
    orig = file.filename or "creator.jpg"
    ext = Path(orig).suffix.lower()
    if ext not in IMAGE_EXTS:
        raise HTTPException(
            status_code=400,
            detail="Unsupported image format. Please upload PNG, JPG, JPEG, or WebP.",
        )
    data = await file.read()
    if len(data) == 0:
        raise HTTPException(status_code=400, detail="Uploaded image file is empty")
    if len(data) > MAX_PHOTO_BYTES:
        raise HTTPException(status_code=400, detail="Profile image must be 10 MB or less")

    stored = f"creator_{uuid.uuid4().hex}{ext}"
    root = _media_root()
    dest = (root / stored).resolve()
    if dest.parent != root:
        raise HTTPException(status_code=400, detail="Invalid upload path")
    dest.write_bytes(data)

    if row.photo_stored_filename and row.photo_stored_filename != stored:
        _delete_photo_file(row.photo_stored_filename)

    row.photo_stored_filename = stored
    row.photo_url = f"/api/v1/creator/photo/{stored}"
    row.updated_by = admin.id
    db.commit()
    db.refresh(row)
    return _to_out(row)


@router.delete("/photo", response_model=CreatorProfileOut)
def delete_creator_photo(
    db: Session = Depends(get_db),
    admin: User = Depends(require_roles("ADMIN")),
) -> CreatorProfileOut:
    """Remove the stored creator profile photograph cleanly (ADMIN only)."""
    row = ensure_creator_profile(db)
    _delete_photo_file(row.photo_stored_filename)
    row.photo_stored_filename = ""
    row.photo_url = ""
    row.updated_by = admin.id
    db.commit()
    db.refresh(row)
    return _to_out(row)


@router.get("/photo/{stored_filename}")
def serve_creator_photo(stored_filename: str, db: Session = Depends(get_db)):
    """Serve the stored creator portrait publicly."""
    if not SAFE_FILE_RE.match(stored_filename):
        raise HTTPException(status_code=400, detail="Invalid photo filename")
    row = ensure_creator_profile(db)
    if row.photo_stored_filename != stored_filename:
        raise HTTPException(status_code=404, detail="Creator photograph not found")
    file_path = (_media_root() / stored_filename).resolve()
    if file_path.parent != _media_root() or not file_path.is_file():
        raise HTTPException(status_code=404, detail="Creator photograph missing from storage")
    mime = mimetypes.guess_type(str(file_path))[0] or "image/jpeg"
    return FileResponse(path=str(file_path), media_type=mime)
