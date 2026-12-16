"""Public Homepage CMS Configuration, Live Classrooms Feed & Testimonials API."""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth import require_roles
from app.database import get_db
from app.models import Classroom, HomepageConfig, ParentTestimonial, User
from app.schemas import (
    HomepageConfigOut,
    HomepageConfigUpdate,
    ParentTestimonialCreate,
    ParentTestimonialOut,
    ParentTestimonialUpdate,
    PublicClassroomCardOut,
    PublicHomepageResponse,
)

router = APIRouter(prefix="/homepage", tags=["Public Homepage CMS"])

DEFAULT_MAP_URL = (
    "https://www.google.com/maps?q=Edu+Vedha+International+Play+School+Vanasthalipuram+Hyderabad&output=embed"
)


def ensure_homepage_config(db: Session) -> HomepageConfig:
    """Return singleton homepage & school settings row, creating clean defaults if absent."""
    cfg = db.get(HomepageConfig, 1)
    if cfg is not None:
        return cfg

    cfg = HomepageConfig(
        id=1,
        school_name="Edu Vedha International Play School",
        short_name="Edu Vedha",
        tagline="Inspiring Minds, Shaping the Future",
        logo_url="/edu-vedha-logo.png",
        hero_badge="Admissions Open 2026–27 · Playgroup to 5th Standard",
        hero_subtitle=(
            "A bright, joyful, safe learning campus in Vanasthalipuram nurturing curious young minds "
            "through Montessori sensory play, phonics, art studio, music, sports & strong primary academics."
        ),
        hero_video_title="Welcome to Our Little World of Learning",
        hero_video_subtitle=(
            "Step inside colourful classrooms, creative art corners, joyful music & dance, and sunny campus play."
        ),
        about_heading="Where Little Minds Grow and Dreams Begin",
        about_intro=(
            "At Edu Vedha International Play School, early childhood is celebrated as a magical journey "
            "of wonder, confidence, and foundational skill building from Playgroup through 5th Standard."
        ),
        about_vision=(
            "To nurture happy, compassionate, and curious learners with strong moral values, joyful creativity, "
            "and academic readiness for a rapidly changing world."
        ),
        about_mission=(
            "To combine caring personalised mentorship, safe child-friendly infrastructure, play-based discovery, "
            "and structured primary curricula alongside transparent digital partnership with parents."
        ),
        about_philosophy=(
            "We believe every child learns best when they feel loved, safe, and inspired — blending Montessori "
            "tactile exploration, phonics, storytelling, Taekwondo, dance, and outdoor discovery every single day."
        ),
        learning_environment_summary=(
            "Bright ergonomic classrooms, age-appropriate Montessori wooden toys, dedicated reading & puppet "
            "corners, cushioned indoor activity zones, and a sunlit outdoor play arena."
        ),
        admissions_open=True,
        admissions_announcement="Admissions Open 2026–27 · Limited Seats for Playgroup, Nursery, LKG, UKG & 1st–5th Std",
        address="Sama Nagar, Saheb Nagar, Kalan, Vanasthalipuram, Hyderabad-500070, Telangana",
        contact_phones="9666464601, 9666464689",
        contact_email="admissions@eduvedha.edu",
        school_timings="Mon – Sat · 8:45 AM – 3:30 PM",
        map_embed_url=DEFAULT_MAP_URL,
        instagram_url="https://www.instagram.com/edu_vedha/",
        justdial_url=(
            "https://www.justdial.com/Hyderabad/Edu-Vedha-International-Play-School-Vanasthalipuram/"
            "040PXX40-XX40-260508184104-N6P7_BZDET"
        ),
        rating_text="4.8",
    )
    db.add(cfg)
    db.flush()

    if not db.scalars(select(ParentTestimonial)).first():
        db.add_all(
            [
                ParentTestimonial(
                    parent_name="Sample Parent Review (Nursery Family)",
                    student_class="Nursery",
                    quote=(
                        "Sample preview: Warm, attentive teachers and joyful daily art & storytelling activities. "
                        "Replace or add real parent testimonials anytime from the Admin Dashboard."
                    ),
                    rating=5,
                    is_sample=True,
                    is_approved=True,
                ),
                ParentTestimonial(
                    parent_name="Sample Parent Review (1st Std Family)",
                    student_class="1st Std",
                    quote=(
                        "Sample preview: Clear phonics progress, transparent parent updates, and balanced academics "
                        "with dance, games, and celebrations."
                    ),
                    rating=5,
                    is_sample=True,
                    is_approved=True,
                ),
            ]
        )

    db.commit()
    db.refresh(cfg)
    return cfg


def to_config_out(cfg: HomepageConfig) -> HomepageConfigOut:
    phones = [p.strip() for p in cfg.contact_phones.split(",") if p.strip()]
    return HomepageConfigOut(
        id=cfg.id,
        school_name=cfg.school_name,
        short_name=cfg.short_name,
        tagline=cfg.tagline,
        logo_url=cfg.logo_url,
        hero_badge=cfg.hero_badge,
        hero_subtitle=cfg.hero_subtitle,
        hero_video_title=cfg.hero_video_title,
        hero_video_subtitle=cfg.hero_video_subtitle,
        about_heading=cfg.about_heading,
        about_intro=cfg.about_intro,
        about_vision=cfg.about_vision,
        about_mission=cfg.about_mission,
        about_philosophy=cfg.about_philosophy,
        learning_environment_summary=cfg.learning_environment_summary,
        admissions_open=cfg.admissions_open,
        admissions_announcement=cfg.admissions_announcement,
        address=cfg.address,
        contact_phones=cfg.contact_phones,
        phones=phones,
        contact_email=cfg.contact_email,
        school_timings=cfg.school_timings,
        map_embed_url=cfg.map_embed_url,
        instagram_url=cfg.instagram_url,
        justdial_url=cfg.justdial_url,
        rating_text=cfg.rating_text,
        updated_at=cfg.updated_at,
    )


@router.get("", response_model=PublicHomepageResponse)
def get_public_homepage(db: Session = Depends(get_db)) -> PublicHomepageResponse:
    """Public unauthenticated homepage payload reading live DB settings, classes & approved testimonials."""
    cfg = ensure_homepage_config(db)
    rooms = db.scalars(select(Classroom).order_by(Classroom.id.asc())).all()
    classes = [
        PublicClassroomCardOut(
            id=r.id,
            name=r.name,
            program_level=r.program_level,
            age_group=r.age_group,
            capacity=r.capacity,
        )
        for r in rooms
    ]
    approved_testimonials = db.scalars(
        select(ParentTestimonial)
        .where(ParentTestimonial.is_approved.is_(True))
        .order_by(ParentTestimonial.is_sample.asc(), ParentTestimonial.id.desc())
    ).all()
    return PublicHomepageResponse(
        config=to_config_out(cfg),
        classes=classes,
        testimonials=[ParentTestimonialOut.model_validate(t) for t in approved_testimonials],
    )


@router.put("", response_model=HomepageConfigOut)
def update_homepage_config(
    payload: HomepageConfigUpdate,
    db: Session = Depends(get_db),
    admin: User = Depends(require_roles("ADMIN")),
) -> HomepageConfigOut:
    """Update public school homepage sections, branding copy, admissions banner & contact settings (ADMIN only)."""
    cfg = ensure_homepage_config(db)
    updates = payload.model_dump(exclude_unset=True)
    for field, val in updates.items():
        setattr(cfg, field, val.strip() if isinstance(val, str) else val)
    cfg.updated_by = admin.id
    db.commit()
    db.refresh(cfg)
    return to_config_out(cfg)


@router.get("/testimonials", response_model=list[ParentTestimonialOut])
def list_all_testimonials(
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("ADMIN")),
) -> list[ParentTestimonialOut]:
    ensure_homepage_config(db)
    rows = db.scalars(select(ParentTestimonial).order_by(ParentTestimonial.id.desc())).all()
    return [ParentTestimonialOut.model_validate(r) for r in rows]


@router.post("/testimonials", response_model=ParentTestimonialOut, status_code=status.HTTP_201_CREATED)
def create_testimonial(
    payload: ParentTestimonialCreate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("ADMIN")),
) -> ParentTestimonialOut:
    ensure_homepage_config(db)
    item = ParentTestimonial(
        parent_name=payload.parent_name.strip(),
        student_class=payload.student_class.strip(),
        quote=payload.quote.strip(),
        rating=payload.rating,
        is_sample=payload.is_sample,
        is_approved=payload.is_approved,
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    return ParentTestimonialOut.model_validate(item)


@router.patch("/testimonials/{testimonial_id}", response_model=ParentTestimonialOut)
def update_testimonial(
    testimonial_id: int,
    payload: ParentTestimonialUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("ADMIN")),
) -> ParentTestimonialOut:
    item = db.get(ParentTestimonial, testimonial_id)
    if not item:
        raise HTTPException(status_code=404, detail="Testimonial not found")
    for field, val in payload.model_dump(exclude_unset=True).items():
        setattr(item, field, val.strip() if isinstance(val, str) else val)
    db.commit()
    db.refresh(item)
    return ParentTestimonialOut.model_validate(item)


@router.delete("/testimonials/{testimonial_id}")
def delete_testimonial(
    testimonial_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("ADMIN")),
) -> dict[str, str]:
    item = db.get(ParentTestimonial, testimonial_id)
    if not item:
        raise HTTPException(status_code=404, detail="Testimonial not found")
    db.delete(item)
    db.commit()
    return {"message": "Testimonial removed"}
