"""School Activities, Media Gallery (Photos & Videos) & Promotion Showcase API."""

from collections import Counter
from datetime import date
import json
import mimetypes
from pathlib import Path
import re
import uuid
from fastapi import APIRouter, Depends, File, Form, Header, HTTPException, Query, Request, UploadFile, status
from fastapi.responses import FileResponse, StreamingResponse
from sqlalchemy import or_, select
from sqlalchemy.orm import Session, joinedload

from app.auth import get_current_user, require_roles
from app.config import get_settings
from app.database import get_db
from app.models import ActivityMedia, Announcement, Child, Classroom, SchoolActivity, User
from app.schemas import (
    ActivityApprovalRequest,
    ActivityCreate,
    ActivityDashboardOut,
    ActivityMediaOut,
    ActivityMediaUpdate,
    ActivityOut,
    ActivityUpdate,
    CategoryCountOut,
    ParentActivitiesPortalOut,
    ParentActivityAnnouncementOut,
    ParentActivityChildSummary,
    PromoStudioSaveRequest,
    PromoTemplateOut,
)
from app.security import decode_access_token

router = APIRouter(prefix="/activities", tags=["School Activities & Gallery"])

ACTIVITY_CATEGORIES = [
    "Drawing and Colouring Activities",
    "Dance and Music",
    "Rhymes and Storytelling",
    "Fancy Dress Competition",
    "Annual Day Celebrations",
    "Sports Day",
    "Independence Day Celebrations",
    "Republic Day Celebrations",
    "Festivals and Cultural Events",
    "Classroom Activities",
    "Art and Craft",
    "Fun Learning Activities",
    "Outdoor Games",
    "Birthday Celebrations",
    "Graduation Day",
]

IMAGE_EXTS = {".png", ".jpg", ".jpeg", ".webp", ".gif"}
VIDEO_EXTS = {".mp4", ".webm", ".mov", ".m4v", ".ogg"}
MAX_UPLOAD_BYTES = 50 * 1024 * 1024  # 50 MB per uploaded file
SAFE_FILE_RE = re.compile(r"^[a-f0-9]{32}\.[a-z0-9]{2,5}$")

ILLUSTRATIVE_SAMPLE_CATALOG = [
    {
        "title": "Little Artists · Watercolour & Crayon Studio",
        "category": "Drawing and Colouring Activities",
        "description": "3D animated illustrative preschool scene showcasing creative painting, finger-colouring, and guided art exploration.",
        "activity_date": date(2026, 12, 10),
        "file_url": "/samples/art-craft.jpg",
        "caption": "AI-generated 3D preschool illustrative scene · Creative Art Corner",
        "is_featured": True,
    },
    {
        "title": "Joyful Rhythms · Dance, Music & Action Rhymes",
        "category": "Dance and Music",
        "description": "3D animated illustrative scene celebrating group rhythm, rainbow ribbon movement, and joyful music sessions.",
        "activity_date": date(2026, 12, 9),
        "file_url": "/samples/dance-music.jpg",
        "caption": "AI-generated 3D preschool illustrative scene · Music & Movement",
        "is_featured": True,
    },
    {
        "title": "ABC & 123 Interactive Classroom Discovery",
        "category": "Classroom Activities",
        "description": "3D animated illustrative scene depicting warm guided literacy, phonics, and early numeracy circle time.",
        "activity_date": date(2026, 12, 8),
        "file_url": "/samples/classroom-learning.jpg",
        "caption": "AI-generated 3D preschool illustrative scene · Alphabet & Number Circle",
        "is_featured": True,
    },
    {
        "title": "Montessori Wooden Blocks & Brain-Booster Toys",
        "category": "Fun Learning Activities",
        "description": "3D animated illustrative scene featuring tactile building blocks, shape sorters, and joyful STEM play.",
        "activity_date": date(2026, 12, 7),
        "file_url": "/samples/educational-toys.jpg",
        "caption": "AI-generated 3D preschool illustrative scene · Tactile Play & STEM",
        "is_featured": False,
    },
    {
        "title": "Puppet Theatre & Enchanted Story Corner",
        "category": "Rhymes and Storytelling",
        "description": "3D animated illustrative scene showcasing expressive storytelling with plush hand puppets and picture books.",
        "activity_date": date(2026, 12, 6),
        "file_url": "/samples/storytelling.jpg",
        "caption": "AI-generated 3D preschool illustrative scene · Cozy Story Time",
        "is_featured": False,
    },
    {
        "title": "Sunny Playground · Outdoor Games & Sports Fun",
        "category": "Outdoor Games",
        "description": "3D animated illustrative scene highlighting balance hoops, team ball games, and safe outdoor physical fitness.",
        "activity_date": date(2026, 12, 5),
        "file_url": "/samples/outdoor-sports.jpg",
        "caption": "AI-generated 3D preschool illustrative scene · Playground & Sports",
        "is_featured": True,
    },
    {
        "title": "Festivals of India · Marigold & Cultural Joy",
        "category": "Festivals and Cultural Events",
        "description": "3D animated illustrative scene celebrating cultural heritage, traditional attire, garlands, and campus festivities.",
        "activity_date": date(2026, 12, 4),
        "file_url": "/samples/festival-celebrations.jpg",
        "caption": "AI-generated 3D preschool illustrative scene · Cultural Stage",
        "is_featured": True,
    },
    {
        "title": "Fancy Dress Parade & Tiny Graduates Stage",
        "category": "Graduation Day",
        "description": "3D animated illustrative scene featuring adorable kindergarten graduation caps and imaginative fancy dress costumes.",
        "activity_date": date(2026, 12, 3),
        "media_type": "PHOTO",
        "file_url": "/samples/graduation-fancydress.jpg",
        "thumbnail_url": "/samples/graduation-fancydress.jpg",
        "mime_type": "image/jpeg",
        "caption": "AI-generated 3D preschool illustrative scene · Stage Celebration",
        "is_featured": False,
    },
    {
        "title": "Creative Kids Animated Reel · Art & Discovery",
        "category": "Art and Craft",
        "description": "Animated 3D cartoon showcase featuring Little Artists watercolour play, classroom ABC circle time, and Montessori wooden toys.",
        "activity_date": date(2026, 12, 11),
        "media_type": "VIDEO",
        "file_url": "animated://reel/little-artists-studio",
        "thumbnail_url": "/samples/art-craft.jpg",
        "mime_type": "video/animated-reel",
        "caption": "AI-generated 3D animated preschool video reel · Branded Showcase",
        "is_featured": True,
    },
    {
        "title": "Joyful Rhythms & Story Corner Animated Video",
        "category": "Dance and Music",
        "description": "Animated preschool video bringing action rhymes, music ribbons, and interactive puppet storytelling to life.",
        "activity_date": date(2026, 12, 10),
        "media_type": "VIDEO",
        "file_url": "animated://reel/happy-rhythms-story",
        "thumbnail_url": "/samples/dance-music.jpg",
        "mime_type": "video/animated-reel",
        "caption": "AI-generated 3D animated preschool video reel · Rhymes & Stories",
        "is_featured": True,
    },
    {
        "title": "Happy Playground & Outdoor Sports Animated Highlight",
        "category": "Sports Day",
        "description": "Animated campus reel showing sunny outdoor games, sensory play, and cheerful physical fitness activities.",
        "activity_date": date(2026, 12, 9),
        "media_type": "VIDEO",
        "file_url": "animated://reel/playful-campus-sports",
        "thumbnail_url": "/samples/outdoor-sports.jpg",
        "mime_type": "video/animated-reel",
        "caption": "AI-generated 3D animated preschool video reel · Sports & Play",
        "is_featured": False,
    },
    {
        "title": "Festivals, Annual Day & Graduation Animated Showcase",
        "category": "Annual Day Celebrations",
        "description": "Animated celebration reel capturing cultural stage festivities, fancy dress parade, and mini-graduation milestones.",
        "activity_date": date(2026, 12, 8),
        "media_type": "VIDEO",
        "file_url": "animated://reel/festivals-graduation-joy",
        "thumbnail_url": "/samples/festival-celebrations.jpg",
        "mime_type": "video/animated-reel",
        "caption": "AI-generated 3D animated preschool video reel · Celebrations",
        "is_featured": True,
    },
]

PROMO_STUDIO_TEMPLATES: list[dict[str, object]] = [
    {
        "id": "welcome-to-school",
        "name": "Welcome to Our School",
        "category": "Classroom Activities",
        "recommended_channel": "Instagram Reels",
        "recommended_aspect": "9:16",
        "palette": "aurora-blue",
        "music_style": "marimba",
        "headline": "Welcome to a Joyful World of Early Learning!",
        "subheadline": "Safe, caring & vibrant preschool classrooms for curious little minds",
        "cta_text": "Visit Our Campus · Playgroup to 5th Std",
        "description": "Warm welcome tour introducing caring teachers, colourful classrooms, and joyful learning spaces.",
        "scenes": [
            {
                "image_url": "/samples/classroom-learning.jpg",
                "caption": "Bright, Safe & Welcoming Preschool Classrooms",
                "badge": "Welcome",
                "stickers": ["🏫", "🌟", "😊"],
            },
            {
                "image_url": "/samples/educational-toys.jpg",
                "caption": "Play-Based Montessori Corners Built for Wonder",
                "badge": "Warm Spaces",
                "stickers": ["🧸", "🧩", "✨"],
            },
            {
                "image_url": "/samples/outdoor-sports.jpg",
                "caption": "Smiles, Friendship & Happy Campus Mornings",
                "badge": "Our Campus",
                "stickers": ["☀️", "🌈", "🎈"],
            },
        ],
    },
    {
        "id": "fun-learning",
        "name": "Fun Learning at Our School",
        "category": "Fun Learning Activities",
        "recommended_channel": "YouTube Shorts",
        "recommended_aspect": "9:16",
        "palette": "mint-emerald",
        "music_style": "xylophone",
        "headline": "Every Child Discovers the Joy of Learning!",
        "subheadline": "Interactive phonics, Montessori STEM toys & storytelling circle time",
        "cta_text": "Explore Fun Learning · Book a Trial Session",
        "description": "Energetic reel spotlighting hands-on alphabet circle time, educational toys, and joyful discovery.",
        "scenes": [
            {
                "image_url": "/samples/classroom-learning.jpg",
                "caption": "Interactive ABC Phonics & Number Games",
                "badge": "Phonics & Math",
                "stickers": ["🔤", "🔢", "⭐"],
            },
            {
                "image_url": "/samples/educational-toys.jpg",
                "caption": "Hands-On Montessori Wooden Blocks & Puzzles",
                "badge": "STEM Play",
                "stickers": ["🧱", "🧩", "💡"],
            },
            {
                "image_url": "/samples/storytelling.jpg",
                "caption": "Engaging Puppet Stories That Build Vocabulary",
                "badge": "Story Corner",
                "stickers": ["📚", "🦁", "💫"],
            },
        ],
    },
    {
        "id": "little-artists",
        "name": "Little Artists and Creative Minds",
        "category": "Drawing and Colouring Activities",
        "recommended_channel": "Instagram Reels",
        "recommended_aspect": "9:16",
        "palette": "sunny-coral",
        "music_style": "marimba",
        "headline": "Little Artists · Big Imaginations!",
        "subheadline": "Nurturing creativity with painting, drawing & colourful crafts",
        "cta_text": "Unleash Creativity · Join Our Art Studio",
        "description": "Showcase colourful drawing, finger painting, craft creations, and imaginative expression.",
        "scenes": [
            {
                "image_url": "/samples/art-craft.jpg",
                "caption": "Watercolours, Crayons & Expressive Little Hands",
                "badge": "Art Studio",
                "stickers": ["🎨", "🖌️", "🌈"],
            },
            {
                "image_url": "/samples/dance-music.jpg",
                "caption": "Creative Movement, Music & Rhythm Expression",
                "badge": "Music & Dance",
                "stickers": ["🎶", "💃", "✨"],
            },
            {
                "image_url": "/samples/graduation-fancydress.jpg",
                "caption": "Imaginative Stage Roles & Proud Young Creators",
                "badge": "Creative Minds",
                "stickers": ["🎭", "🌟", "🏆"],
            },
        ],
    },
    {
        "id": "happy-kids",
        "name": "Happy Kids, Happy School",
        "category": "Outdoor Games",
        "recommended_channel": "WhatsApp Status",
        "recommended_aspect": "9:16",
        "palette": "sunny-coral",
        "music_style": "xylophone",
        "headline": "Happy Kids, Happy Hearts, Happy School!",
        "subheadline": "Where giggles, friendship & gentle care bloom every single day",
        "cta_text": "See Happy Smiles in Person · Schedule a Visit",
        "description": "Heartwarming WhatsApp & Reels montage of joyful playground play, music, and friendships.",
        "scenes": [
            {
                "image_url": "/samples/outdoor-sports.jpg",
                "caption": "Active Outdoor Play & Bright Morning Laughter",
                "badge": "Happy Play",
                "stickers": ["⚽", "☀️", "😊"],
            },
            {
                "image_url": "/samples/dance-music.jpg",
                "caption": "Singing Action Rhymes Together with Friends",
                "badge": "Joyful Music",
                "stickers": ["🎵", "🌈", "🎉"],
            },
            {
                "image_url": "/samples/storytelling.jpg",
                "caption": "Gentle Care & Cheerful Classroom Bonding",
                "badge": "Happy Hearts",
                "stickers": ["💛", "🧸", "🌟"],
            },
        ],
    },
    {
        "id": "admissions-open",
        "name": "Admissions Open",
        "category": "Classroom Activities",
        "recommended_channel": "School Admission Campaigns",
        "recommended_aspect": "16:9",
        "palette": "aurora-blue",
        "music_style": "marimba",
        "headline": "Admissions Open 2026–27 · Limited Seats!",
        "subheadline": "Playgroup, Nursery, LKG, UKG & 1st to 5th Standard · Holistic Early Education",
        "cta_text": "Enroll Today · Walk In or Call Campus Desk",
        "description": "High-impact admission campaign highlighting holistic academics, creativity, sports, and care.",
        "scenes": [
            {
                "image_url": "/samples/classroom-learning.jpg",
                "caption": "Playgroup to 5th Std · Strong Academic & Phonics Base",
                "badge": "Admissions Open",
                "stickers": ["🎓", "📚", "⭐"],
            },
            {
                "image_url": "/samples/art-craft.jpg",
                "caption": "Art, Music, Dance, Taekwondo & Weekly Enrichment",
                "badge": "All-Round Growth",
                "stickers": ["🎨", "🎶", "🥋"],
            },
            {
                "image_url": "/samples/outdoor-sports.jpg",
                "caption": "Safe Campus, Caring Mentors & Live Parent Updates",
                "badge": "Enroll Now",
                "stickers": ["🏫", "✅", "🌟"],
            },
        ],
    },
    {
        "id": "our-school-activities",
        "name": "Our School Activities",
        "category": "Art and Craft",
        "recommended_channel": "Facebook Posts",
        "recommended_aspect": "16:9",
        "palette": "mint-emerald",
        "music_style": "xylophone",
        "headline": "Vibrant Co-Curricular Life Every Week!",
        "subheadline": "Art, Dance, Taekwondo, Storytelling, Sports Day & Celebrations",
        "cta_text": "Discover Every Activity · Join Our Community",
        "description": "Widescreen campus highlight reel showcasing our full range of preschool & primary activities.",
        "scenes": [
            {
                "image_url": "/samples/art-craft.jpg",
                "caption": "Drawing, Colouring & Hands-On Art Workshops",
                "badge": "Art & Craft",
                "stickers": ["🎨", "✂️", "🌈"],
            },
            {
                "image_url": "/samples/dance-music.jpg",
                "caption": "Dance, Music & Confident Stage Performances",
                "badge": "Performing Arts",
                "stickers": ["💃", "🎵", "⭐"],
            },
            {
                "image_url": "/samples/outdoor-sports.jpg",
                "caption": "Outdoor Games, Fitness & Sports Day Energy",
                "badge": "Sports & Yoga",
                "stickers": ["⚽", "🏃", "🏆"],
            },
        ],
    },
    {
        "id": "festival-celebrations",
        "name": "Festival Celebrations",
        "category": "Festivals and Cultural Events",
        "recommended_channel": "WhatsApp Status",
        "recommended_aspect": "9:16",
        "palette": "royal-violet",
        "music_style": "chimes",
        "headline": "Celebrating Culture, Values & Joy Together!",
        "subheadline": "Festivals, Fancy Dress, Independence Day & Annual Day Traditions",
        "cta_text": "Warm Festive Wishes from Our School Family",
        "description": "Festive celebration showcase blending cultural attire, floral decor, and proud stage moments.",
        "scenes": [
            {
                "image_url": "/samples/festival-celebrations.jpg",
                "caption": "Festivals of India · Traditional Attire & Marigolds",
                "badge": "Festive Spirit",
                "stickers": ["🪔", "🌼", "🎉"],
            },
            {
                "image_url": "/samples/graduation-fancydress.jpg",
                "caption": "Fancy Dress Parade & Annual Day Celebrations",
                "badge": "Cultural Stage",
                "stickers": ["👑", "🎭", "✨"],
            },
            {
                "image_url": "/samples/dance-music.jpg",
                "caption": "Music, Rhythms & Joyful Family Memories",
                "badge": "Together We Shine",
                "stickers": ["🎶", "💛", "🌟"],
            },
        ],
    },
    {
        "id": "day-at-preschool",
        "name": "A Day at Preschool",
        "category": "Rhymes and Storytelling",
        "recommended_channel": "Instagram Reels",
        "recommended_aspect": "9:16",
        "palette": "aurora-blue",
        "music_style": "chimes",
        "headline": "A Joyful Day at Preschool — Morning to Home Time!",
        "subheadline": "Circle time, creative crafts, outdoor play & enchanted stories",
        "cta_text": "Experience a Day With Us · Book Campus Visit",
        "description": "Step-by-step daily journey showing children arriving with smiles, learning, playing, and storytelling.",
        "scenes": [
            {
                "image_url": "/samples/classroom-learning.jpg",
                "caption": "09:00 AM · Morning Circle Time, Prayers & Phonics",
                "badge": "Morning Start",
                "stickers": ["☀️", "🔤", "🎵"],
            },
            {
                "image_url": "/samples/art-craft.jpg",
                "caption": "11:00 AM · Creative Painting & Montessori Play",
                "badge": "Mid-Day Spark",
                "stickers": ["🎨", "🧩", "🌈"],
            },
            {
                "image_url": "/samples/outdoor-sports.jpg",
                "caption": "03:00 PM · Outdoor Games, Snacks & Story Corner",
                "badge": "Happy Playtime",
                "stickers": ["⚽", "📚", "😊"],
            },
        ],
    },
]


def _media_root() -> Path:
    settings = get_settings()
    root = Path(settings.media_dir).resolve()
    root.mkdir(parents=True, exist_ok=True)
    return root


def _resolve_parent_room_scope(
    db: Session,
    parent_id: int,
    child_id: int | None = None,
) -> tuple[list[Child], list[int]]:
    children = list(
        db.scalars(
            select(Child)
            .options(joinedload(Child.classroom))
            .where(Child.parent_id == parent_id, Child.status == "ACTIVE")
            .order_by(Child.id.asc())
        ).all()
    )
    if child_id is not None:
        selected = next((c for c in children if c.id == child_id), None)
        if not selected:
            raise HTTPException(
                status_code=403,
                detail="Access restricted to your own registered children",
            )
        return children, [selected.classroom_id]
    return children, sorted({c.classroom_id for c in children})


def _parent_child_room_ids(db: Session, parent_id: int) -> list[int]:
    _, room_ids = _resolve_parent_room_scope(db, parent_id, None)
    return room_ids


def _teacher_room_ids(db: Session, teacher_id: int) -> list[int]:
    return sorted(
        set(
            db.scalars(
                select(Classroom.id).where(Classroom.lead_teacher_id == teacher_id)
            ).all()
        )
    )


def _ensure_default_illustrative_samples(db: Session) -> None:
    """Populate illustrative 3D cartoon preschool sample photos and animated video reels idempotently."""
    existing_keys = set(
        db.execute(
            select(ActivityMedia.title, ActivityMedia.media_type).where(
                ActivityMedia.is_sample_illustrative.is_(True)
            )
        ).all()
    )

    added = False
    for item in ILLUSTRATIVE_SAMPLE_CATALOG:
        m_type = str(item.get("media_type", "PHOTO"))
        m_title = str(item["title"])
        if (m_title, m_type) in existing_keys:
            continue
        act = SchoolActivity(
            title=m_title,
            category=str(item["category"]),
            description=str(item["description"]),
            activity_date=item["activity_date"],  # type: ignore[arg-type]
            classroom_id=None,
            visibility="PUBLIC_PROMO",
            approval_status="APPROVED",
            is_featured=bool(item["is_featured"]),
            is_published=True,
            is_sample_illustrative=True,
        )
        db.add(act)
        db.flush()
        f_url = str(item["file_url"])
        t_url = str(item.get("thumbnail_url", f_url))
        db.add(
            ActivityMedia(
                activity_id=act.id,
                media_type=m_type,
                title=m_title,
                caption=str(item["caption"]),
                file_url=f_url,
                thumbnail_url=t_url,
                mime_type=str(item.get("mime_type", "image/jpeg")),
                file_size_bytes=0,
                visibility="PUBLIC_PROMO",
                approval_status="APPROVED",
                is_featured=bool(item["is_featured"]),
                is_published=True,
                is_sample_illustrative=True,
            )
        )
        existing_keys.add((m_title, m_type))
        added = True
    if added:
        db.commit()


def _to_media_out(media: ActivityMedia) -> ActivityMediaOut:
    act = media.activity
    return ActivityMediaOut(
        id=media.id,
        activity_id=media.activity_id,
        activity_title=act.title if act else "",
        category=act.category if act else "",
        activity_date=act.activity_date if act else None,
        classroom_id=act.classroom_id if act else None,
        classroom_name=act.classroom.name if act and act.classroom else "School-Wide",
        program_level=act.classroom.program_level if act and act.classroom else "All Standards",
        media_type=media.media_type,  # type: ignore[arg-type]
        title=media.title,
        caption=media.caption,
        file_url=media.file_url,
        thumbnail_url=media.thumbnail_url,
        mime_type=media.mime_type,
        file_size_bytes=media.file_size_bytes,
        promo_config=media.promo_config or "",
        visibility=media.visibility,  # type: ignore[arg-type]
        approval_status=media.approval_status,  # type: ignore[arg-type]
        is_featured=media.is_featured,
        is_published=media.is_published,
        is_sample_illustrative=media.is_sample_illustrative,
        uploaded_by=media.uploaded_by,
        uploaded_by_name=media.uploaded_by_user.full_name if media.uploaded_by_user else None,
        created_at=media.created_at,
    )


def _to_activity_out(act: SchoolActivity, visible_media: list[ActivityMedia] | None = None) -> ActivityOut:
    items = visible_media if visible_media is not None else list(act.media_items or [])
    items_sorted = sorted(items, key=lambda m: (not m.is_featured, -m.id))
    return ActivityOut(
        id=act.id,
        title=act.title,
        category=act.category,
        description=act.description,
        activity_date=act.activity_date,
        classroom_id=act.classroom_id,
        classroom_name=act.classroom.name if act.classroom else "School-Wide",
        program_level=act.classroom.program_level if act.classroom else "All Standards",
        visibility=act.visibility,  # type: ignore[arg-type]
        approval_status=act.approval_status,  # type: ignore[arg-type]
        is_featured=act.is_featured,
        is_published=act.is_published,
        is_sample_illustrative=act.is_sample_illustrative,
        review_note=act.review_note,
        created_by=act.created_by,
        created_by_name=act.created_by_user.full_name if act.created_by_user else None,
        approved_by=act.approved_by,
        photo_count=sum(1 for m in items_sorted if m.media_type == "PHOTO"),
        video_count=sum(1 for m in items_sorted if m.media_type == "VIDEO"),
        media_items=[_to_media_out(m) for m in items_sorted],
        created_at=act.created_at,
        updated_at=act.updated_at,
    )


def _delete_stored_file(stored_filename: str) -> None:
    if not stored_filename or not SAFE_FILE_RE.match(stored_filename):
        return
    target = (_media_root() / stored_filename).resolve()
    if target.parent == _media_root() and target.is_file():
        target.unlink(missing_ok=True)


def _delete_media_files(media: ActivityMedia) -> None:
    _delete_stored_file(media.stored_filename)
    if media.thumbnail_url and media.thumbnail_url.startswith("/api/v1/activities/files/"):
        thumb_name = media.thumbnail_url.rsplit("/", 1)[-1]
        if thumb_name != media.stored_filename:
            _delete_stored_file(thumb_name)


def _scope_activities_for_user(
    db: Session,
    current_user: User,
    gallery_scope: str,
    parent_room_ids: list[int] | None = None,
) -> list[SchoolActivity]:
    stmt = (
        select(SchoolActivity)
        .options(
            joinedload(SchoolActivity.classroom),
            joinedload(SchoolActivity.created_by_user),
            joinedload(SchoolActivity.media_items).joinedload(ActivityMedia.uploaded_by_user),
        )
        .order_by(SchoolActivity.activity_date.desc(), SchoolActivity.id.desc())
    )
    if gallery_scope == "PARENT_REAL":
        stmt = stmt.where(SchoolActivity.is_sample_illustrative.is_(False))
    elif gallery_scope == "PROMO_SAMPLES":
        stmt = stmt.where(
            or_(
                SchoolActivity.is_sample_illustrative.is_(True),
                SchoolActivity.visibility == "PUBLIC_PROMO",
            )
        )

    if current_user.role == "PARENT":
        room_ids = (
            parent_room_ids
            if parent_room_ids is not None
            else _parent_child_room_ids(db, current_user.id)
        )
        stmt = stmt.where(
            SchoolActivity.approval_status == "APPROVED",
            SchoolActivity.is_published.is_(True),
        )
        if gallery_scope == "PROMO_SAMPLES":
            stmt = stmt.where(SchoolActivity.visibility == "PUBLIC_PROMO")
        else:
            stmt = stmt.where(
                SchoolActivity.is_sample_illustrative.is_(False),
                SchoolActivity.visibility.in_(["PARENTS", "PUBLIC_PROMO"]),
            )
            if room_ids:
                stmt = stmt.where(
                    or_(
                        SchoolActivity.classroom_id.is_(None),
                        SchoolActivity.classroom_id.in_(room_ids),
                    )
                )
            else:
                stmt = stmt.where(SchoolActivity.classroom_id.is_(None))
    elif current_user.role == "TEACHER":
        room_ids = _teacher_room_ids(db, current_user.id)
        stmt = stmt.where(
            or_(
                SchoolActivity.created_by == current_user.id,
                SchoolActivity.classroom_id.is_(None),
                SchoolActivity.classroom_id.in_(room_ids) if room_ids else False,
            )
        )

    return list(db.scalars(stmt).unique().all())


def _filter_media_for_user(
    act: SchoolActivity,
    current_user: User,
    gallery_scope: str = "ALL",
) -> list[ActivityMedia]:
    if current_user.role == "ADMIN":
        items = list(act.media_items or [])
    elif current_user.role == "TEACHER":
        items = [
            m
            for m in (act.media_items or [])
            if m.uploaded_by == current_user.id
            or (m.visibility != "ADMIN_ONLY" and m.approval_status == "APPROVED")
        ]
    else:
        items = [
            m
            for m in (act.media_items or [])
            if m.approval_status == "APPROVED"
            and m.is_published
            and m.visibility in ("PARENTS", "PUBLIC_PROMO")
        ]
    if gallery_scope == "PARENT_REAL":
        items = [m for m in items if m.mime_type != "video/promo-studio"]
    return items


@router.get("/public-showcase", response_model=list[ActivityMediaOut])
def list_public_showcase(
    media_type: str | None = Query(default=None),
    db: Session = Depends(get_db),
) -> list[ActivityMediaOut]:
    """Unauthenticated showcase endpoint returning only approved, published PUBLIC_PROMO media for homepage."""
    _ensure_default_illustrative_samples(db)
    stmt = (
        select(ActivityMedia)
        .join(SchoolActivity, ActivityMedia.activity_id == SchoolActivity.id)
        .options(
            joinedload(ActivityMedia.activity).joinedload(SchoolActivity.classroom),
            joinedload(ActivityMedia.uploaded_by_user),
        )
        .where(
            SchoolActivity.visibility == "PUBLIC_PROMO",
            SchoolActivity.approval_status == "APPROVED",
            SchoolActivity.is_published.is_(True),
            ActivityMedia.visibility == "PUBLIC_PROMO",
            ActivityMedia.approval_status == "APPROVED",
            ActivityMedia.is_published.is_(True),
        )
        .order_by(ActivityMedia.is_featured.desc(), ActivityMedia.id.desc())
    )
    if media_type in ("PHOTO", "VIDEO"):
        stmt = stmt.where(ActivityMedia.media_type == media_type)
    rows = db.scalars(stmt).unique().all()
    return [_to_media_out(m) for m in rows]


@router.get("/dashboard", response_model=ActivityDashboardOut)
def get_activities_dashboard(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ActivityDashboardOut:
    """Return Activities & Gallery KPIs, popular categories, featured, and recent moments."""
    _ensure_default_illustrative_samples(db)
    scope = "PARENT_REAL" if current_user.role == "PARENT" else "ALL"
    activities = _scope_activities_for_user(db, current_user, scope)

    out_list: list[ActivityOut] = []
    cat_counter: Counter[str] = Counter()
    total_photos = 0
    total_videos = 0

    for act in activities:
        vis_media = _filter_media_for_user(act, current_user)
        out = _to_activity_out(act, vis_media)
        out_list.append(out)
        cat_counter[act.category] += 1
        total_photos += out.photo_count
        total_videos += out.video_count

    popular = [
        CategoryCountOut(category=cat, count=cnt)
        for cat, cnt in cat_counter.most_common(8)
    ]
    featured = [a for a in out_list if a.is_featured][:6]
    recent = out_list[:6]

    return ActivityDashboardOut(
        total_activities=len(out_list),
        total_photos=total_photos,
        total_videos=total_videos,
        real_activities_count=sum(1 for a in out_list if not a.is_sample_illustrative),
        sample_activities_count=sum(1 for a in out_list if a.is_sample_illustrative),
        featured_count=sum(1 for a in out_list if a.is_featured),
        pending_approval_count=sum(1 for a in out_list if a.approval_status == "PENDING"),
        popular_categories=popular,
        recent_activities=recent,
        featured_activities=featured,
        categories_catalog=ACTIVITY_CATEGORIES,
    )


@router.get("/promo/templates", response_model=list[PromoTemplateOut])
def list_promo_templates(
    _: User = Depends(get_current_user),
) -> list[PromoTemplateOut]:
    """Return all 8 School Promotion Studio templates for Reels, Shorts, Status & Admission campaigns."""
    return [PromoTemplateOut(**tpl) for tpl in PROMO_STUDIO_TEMPLATES]


@router.post("/promo/save", response_model=ActivityMediaOut, status_code=status.HTTP_201_CREATED)
def save_promo_studio_reel(
    payload: PromoStudioSaveRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("ADMIN", "TEACHER")),
) -> ActivityMediaOut:
    """Save a School Promotion Studio reel with template/aspect/branding config and approval workflow."""
    is_admin = current_user.role == "ADMIN"
    # Public promotion content always requires Admin approval before publication.
    approval_status = "APPROVED" if is_admin else "PENDING"
    is_published = (payload.publish_immediately and approval_status == "APPROVED") if is_admin else False
    is_featured = payload.is_featured if is_admin else False

    studio_slug = f"{payload.template_id}-{uuid.uuid4().hex[:8]}"
    config_json = json.dumps(
        {
            "template_id": payload.template_id,
            "channel": payload.channel,
            "aspect_ratio": payload.aspect_ratio,
            "headline": payload.headline.strip(),
            "subheadline": payload.subheadline.strip(),
            "cta_text": payload.cta_text.strip(),
            "music_style": payload.music_style,
            "color_palette": payload.color_palette,
            "show_watermark": payload.show_watermark,
            "scenes": [s.model_dump() for s in payload.scenes],
        }
    )

    desc = payload.description.strip() or (
        f"{payload.channel} ({payload.aspect_ratio}) promo video created from template '{payload.template_id}'."
    )
    act = SchoolActivity(
        title=payload.title.strip(),
        category=payload.category.strip(),
        description=desc,
        activity_date=date.today(),
        classroom_id=None,
        visibility=payload.visibility,
        approval_status=approval_status,
        is_featured=is_featured,
        is_published=is_published,
        is_sample_illustrative=payload.is_sample_illustrative,
        created_by=current_user.id,
        approved_by=current_user.id if is_admin else None,
    )
    db.add(act)
    db.flush()

    media = ActivityMedia(
        activity_id=act.id,
        media_type="VIDEO",
        title=payload.title.strip(),
        caption=f"{payload.channel} · {payload.aspect_ratio} · {payload.headline.strip()}",
        file_url=f"animated://studio/{studio_slug}",
        stored_filename="",
        thumbnail_url=payload.scenes[0].image_url,
        mime_type="video/promo-studio",
        file_size_bytes=0,
        promo_config=config_json,
        visibility=payload.visibility,
        approval_status=approval_status,
        is_featured=is_featured,
        is_published=is_published,
        is_sample_illustrative=payload.is_sample_illustrative,
        uploaded_by=current_user.id,
    )
    db.add(media)
    db.commit()

    loaded = db.scalar(
        select(ActivityMedia)
        .options(
            joinedload(ActivityMedia.activity).joinedload(SchoolActivity.classroom),
            joinedload(ActivityMedia.uploaded_by_user),
        )
        .where(ActivityMedia.id == media.id)
    )
    return _to_media_out(loaded)


ACTIVITY_ANNOUNCEMENT_KEYWORDS = (
    "activity",
    "activities",
    "event",
    "annual",
    "sports",
    "dance",
    "music",
    "drawing",
    "colouring",
    "art",
    "craft",
    "story",
    "rhyme",
    "festival",
    "celebrat",
    "fancy dress",
    "graduation",
    "picnic",
    "tour",
    "gallery",
    "photo",
    "video",
    "competition",
)


@router.get("/parent-portal", response_model=ParentActivitiesPortalOut)
def get_parent_activities_portal(
    child_id: int | None = Query(default=None),
    category: str | None = Query(default=None),
    date_from: date | None = Query(default=None),
    date_to: date | None = Query(default=None),
    search: str | None = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("PARENT", "ADMIN")),
) -> ParentActivitiesPortalOut:
    """Dedicated 'My Child's Activities' payload: approved class/school events, photos, videos & announcements."""
    _ensure_default_illustrative_samples(db)

    children: list[Child] = []
    room_ids: list[int] | None = None
    if current_user.role == "PARENT":
        children, room_ids = _resolve_parent_room_scope(db, current_user.id, child_id)
    elif child_id is not None:
        child = db.scalar(
            select(Child).options(joinedload(Child.classroom)).where(Child.id == child_id)
        )
        if child:
            children = [child]
            room_ids = [child.classroom_id]

    raw_real = _scope_activities_for_user(db, current_user, "PARENT_REAL", room_ids)
    q = (search or "").strip().lower()
    real_out: list[ActivityOut] = []
    photos_out: list[ActivityMediaOut] = []
    videos_out: list[ActivityMediaOut] = []

    for act in raw_real:
        if category and act.category != category:
            continue
        if date_from and act.activity_date < date_from:
            continue
        if date_to and act.activity_date > date_to:
            continue
        if q and q not in act.title.lower() and q not in act.description.lower() and q not in act.category.lower():
            continue

        vis_media = _filter_media_for_user(act, current_user, "PARENT_REAL")
        # Exclude empty marketing promo containers if all their media were filtered out
        if not vis_media and act.visibility == "PUBLIC_PROMO":
            continue
        act_out = _to_activity_out(act, vis_media)
        real_out.append(act_out)
        for m in vis_media:
            m_out = _to_media_out(m)
            if m.media_type == "PHOTO":
                photos_out.append(m_out)
            else:
                videos_out.append(m_out)

    # Separated approved Promo Showcase videos (never mixed into real child events)
    promo_acts = _scope_activities_for_user(db, current_user, "PROMO_SAMPLES", room_ids)
    approved_promos: list[ActivityMediaOut] = []
    for act in promo_acts:
        for m in _filter_media_for_user(act, current_user, "PROMO_SAMPLES"):
            if m.media_type == "VIDEO":
                approved_promos.append(_to_media_out(m))

    # Activity-related & classroom-scoped announcements
    ann_stmt = select(Announcement).order_by(Announcement.created_at.desc(), Announcement.id.desc())
    if current_user.role == "PARENT":
        if room_ids:
            ann_stmt = ann_stmt.where(
                or_(Announcement.classroom_id.is_(None), Announcement.classroom_id.in_(room_ids))
            )
        else:
            ann_stmt = ann_stmt.where(Announcement.classroom_id.is_(None))

    users_by_id = {u.id: u.full_name for u in db.scalars(select(User)).all()}
    ann_out: list[ParentActivityAnnouncementOut] = []
    for n in db.scalars(ann_stmt).all():
        haystack = f"{n.title} {n.message}".lower()
        is_act_rel = any(kw in haystack for kw in ACTIVITY_ANNOUNCEMENT_KEYWORDS)
        ann_out.append(
            ParentActivityAnnouncementOut(
                id=n.id,
                title=n.title,
                message=n.message,
                target_audience=n.target_audience,
                classroom_id=n.classroom_id,
                author_name=users_by_id.get(n.created_by, "Edu Vedha Staff"),
                created_at=n.created_at,
                is_activity_related=is_act_rel,
            )
        )
    # Show activity-related notices first, preserving chronological recency within group
    ann_out.sort(key=lambda a: (not a.is_activity_related, -a.id))

    child_summaries = [
        ParentActivityChildSummary(
            id=c.id,
            first_name=c.first_name,
            last_name=c.last_name,
            full_name=f"{c.first_name} {c.last_name}".strip(),
            classroom_id=c.classroom_id,
            classroom_name=c.classroom.name if c.classroom else "Classroom",
            program_level=c.classroom.program_level if c.classroom else c.program_level,
        )
        for c in children
    ]

    return ParentActivitiesPortalOut(
        children=child_summaries,
        selected_child_id=child_id,
        activities=real_out,
        photos=photos_out,
        videos=videos_out,
        approved_promos=approved_promos,
        activity_announcements=ann_out,
        categories_catalog=ACTIVITY_CATEGORIES,
    )


@router.get("", response_model=list[ActivityOut])
def list_activities(
    gallery_scope: str = Query(default="ALL"),
    category: str | None = Query(default=None),
    classroom_id: int | None = Query(default=None),
    child_id: int | None = Query(default=None),
    date_from: date | None = Query(default=None),
    date_to: date | None = Query(default=None),
    featured_only: bool = Query(default=False),
    approval_status: str | None = Query(default=None),
    search: str | None = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[ActivityOut]:
    """List school activities with separated Parent Real Gallery vs Promo/Sample Showcase scoping."""
    _ensure_default_illustrative_samples(db)
    parent_room_ids: list[int] | None = None
    if current_user.role == "PARENT":
        _, parent_room_ids = _resolve_parent_room_scope(db, current_user.id, child_id)
    activities = _scope_activities_for_user(db, current_user, gallery_scope, parent_room_ids)

    filtered: list[ActivityOut] = []
    q = (search or "").strip().lower()
    for act in activities:
        if category and act.category != category:
            continue
        if classroom_id is not None and act.classroom_id != classroom_id:
            continue
        if date_from and act.activity_date < date_from:
            continue
        if date_to and act.activity_date > date_to:
            continue
        if featured_only and not act.is_featured:
            continue
        if approval_status and current_user.role != "PARENT" and act.approval_status != approval_status:
            continue
        if q and q not in act.title.lower() and q not in act.description.lower() and q not in act.category.lower():
            continue
        vis_media = _filter_media_for_user(act, current_user, gallery_scope)
        filtered.append(_to_activity_out(act, vis_media))
    return filtered


@router.post("", response_model=ActivityOut, status_code=status.HTTP_201_CREATED)
def create_activity(
    payload: ActivityCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("ADMIN", "TEACHER")),
) -> ActivityOut:
    """Create a school activity event (TEACHER entries require ADMIN approval; PUBLIC_PROMO gated)."""
    if payload.classroom_id is not None and not db.get(Classroom, payload.classroom_id):
        raise HTTPException(status_code=404, detail="Classroom not found")

    is_admin = current_user.role == "ADMIN"
    approval_status = "APPROVED" if is_admin else "PENDING"
    is_published = payload.is_published if is_admin else False
    is_featured = payload.is_featured if is_admin else False
    if payload.visibility == "PUBLIC_PROMO" and approval_status != "APPROVED":
        is_published = False

    act = SchoolActivity(
        title=payload.title.strip(),
        category=payload.category.strip(),
        description=payload.description.strip(),
        activity_date=payload.activity_date,
        classroom_id=payload.classroom_id,
        visibility=payload.visibility,
        approval_status=approval_status,
        is_featured=is_featured,
        is_published=is_published,
        is_sample_illustrative=payload.is_sample_illustrative if is_admin else False,
        created_by=current_user.id,
        approved_by=current_user.id if is_admin else None,
    )
    db.add(act)
    db.commit()
    loaded = db.scalar(
        select(SchoolActivity)
        .options(
            joinedload(SchoolActivity.classroom),
            joinedload(SchoolActivity.created_by_user),
            joinedload(SchoolActivity.media_items).joinedload(ActivityMedia.uploaded_by_user),
        )
        .where(SchoolActivity.id == act.id)
    )
    return _to_activity_out(loaded)


@router.patch("/{activity_id}", response_model=ActivityOut)
def update_activity(
    activity_id: int,
    payload: ActivityUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("ADMIN", "TEACHER")),
) -> ActivityOut:
    """Edit activity details (TEACHER limited to own unapproved entries; cannot feature/publish)."""
    act = db.get(SchoolActivity, activity_id)
    if not act:
        raise HTTPException(status_code=404, detail="Activity not found")

    if current_user.role == "TEACHER":
        if act.created_by != current_user.id:
            raise HTTPException(status_code=403, detail="You can only edit activities you created")
        if act.approval_status == "APPROVED":
            raise HTTPException(status_code=403, detail="Approved activities can only be edited by Admin")
        if payload.is_featured is not None or payload.is_published is not None:
            raise HTTPException(status_code=403, detail="Only Admin can publish or feature activities")

    updates = payload.model_dump(exclude_unset=True)
    school_wide = updates.pop("school_wide", False)
    if school_wide:
        act.classroom_id = None
    elif "classroom_id" in updates and updates["classroom_id"] is not None:
        if not db.get(Classroom, updates["classroom_id"]):
            raise HTTPException(status_code=404, detail="Classroom not found")

    for field, value in updates.items():
        setattr(act, field, value.strip() if isinstance(value, str) else value)

    if act.visibility == "PUBLIC_PROMO" and act.approval_status != "APPROVED":
        act.is_published = False

    db.commit()
    loaded = db.scalar(
        select(SchoolActivity)
        .options(
            joinedload(SchoolActivity.classroom),
            joinedload(SchoolActivity.created_by_user),
            joinedload(SchoolActivity.media_items).joinedload(ActivityMedia.uploaded_by_user),
        )
        .where(SchoolActivity.id == act.id)
    )
    return _to_activity_out(loaded)


@router.post("/{activity_id}/review", response_model=ActivityOut)
def review_activity(
    activity_id: int,
    payload: ActivityApprovalRequest,
    db: Session = Depends(get_db),
    admin: User = Depends(require_roles("ADMIN")),
) -> ActivityOut:
    """Approve or reject an activity and its pending media items (ADMIN only)."""
    act = db.scalar(
        select(SchoolActivity)
        .options(
            joinedload(SchoolActivity.classroom),
            joinedload(SchoolActivity.created_by_user),
            joinedload(SchoolActivity.media_items).joinedload(ActivityMedia.uploaded_by_user),
        )
        .where(SchoolActivity.id == activity_id)
    )
    if not act:
        raise HTTPException(status_code=404, detail="Activity not found")
    if payload.decision == "REJECTED" and not payload.review_note.strip():
        raise HTTPException(status_code=400, detail="Provide a review note when rejecting content")

    act.approval_status = payload.decision
    act.review_note = payload.review_note.strip()
    act.approved_by = admin.id
    if payload.decision == "APPROVED":
        act.is_published = True if payload.publish is None else payload.publish
        if payload.is_featured is not None:
            act.is_featured = payload.is_featured
    else:
        act.is_published = False

    for media in act.media_items:
        media.approval_status = payload.decision
        media.is_published = act.is_published

    db.commit()
    db.refresh(act)
    return _to_activity_out(act)


@router.delete("/{activity_id}")
def delete_activity(
    activity_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("ADMIN", "TEACHER")),
) -> dict[str, str]:
    """Delete an activity and remove uploaded files from disk."""
    act = db.scalar(
        select(SchoolActivity)
        .options(joinedload(SchoolActivity.media_items))
        .where(SchoolActivity.id == activity_id)
    )
    if not act:
        raise HTTPException(status_code=404, detail="Activity not found")
    if current_user.role == "TEACHER" and (
        act.created_by != current_user.id or act.approval_status == "APPROVED"
    ):
        raise HTTPException(status_code=403, detail="Only Admin can delete approved activities")

    for media in act.media_items:
        _delete_media_files(media)
    db.delete(act)
    db.commit()
    return {"message": "Activity deleted successfully"}


@router.post("/seed-samples", response_model=list[ActivityOut])
def seed_illustrative_samples(
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("ADMIN")),
) -> list[ActivityOut]:
    """Ensure all 8 unique 3D cartoon illustrative sample activities exist (ADMIN only)."""
    _ensure_default_illustrative_samples(db)
    rows = db.scalars(
        select(SchoolActivity)
        .options(
            joinedload(SchoolActivity.classroom),
            joinedload(SchoolActivity.created_by_user),
            joinedload(SchoolActivity.media_items).joinedload(ActivityMedia.uploaded_by_user),
        )
        .where(SchoolActivity.is_sample_illustrative.is_(True))
        .order_by(SchoolActivity.activity_date.desc())
    ).unique().all()
    return [_to_activity_out(a) for a in rows]


@router.post("/{activity_id}/upload", response_model=list[ActivityMediaOut], status_code=status.HTTP_201_CREATED)
async def upload_activity_media(
    activity_id: int,
    files: list[UploadFile] = File(...),
    thumbnail: UploadFile | None = File(default=None),
    title_prefix: str = Form(default=""),
    caption: str = Form(default=""),
    visibility: str = Form(default=""),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("ADMIN", "TEACHER")),
) -> list[ActivityMediaOut]:
    """Upload one or multiple photos/videos (with optional auto-captured video thumbnail)."""
    act = db.scalar(
        select(SchoolActivity)
        .options(joinedload(SchoolActivity.classroom))
        .where(SchoolActivity.id == activity_id)
    )
    if not act:
        raise HTTPException(status_code=404, detail="Activity not found")
    if not files:
        raise HTTPException(status_code=400, detail="Select at least one photo or video file")

    is_admin = current_user.role == "ADMIN"
    eff_visibility = visibility.strip() if visibility.strip() in {"ADMIN_ONLY", "PARENTS", "PUBLIC_PROMO"} else act.visibility
    approval = "APPROVED" if is_admin else "PENDING"
    published = (act.is_published and approval == "APPROVED") if is_admin else False

    created_ids: list[int] = []
    root = _media_root()

    uploaded_thumb_url = ""
    if thumbnail is not None and thumbnail.filename:
        t_ext = Path(thumbnail.filename).suffix.lower() or ".jpg"
        if t_ext in IMAGE_EXTS:
            t_bytes = await thumbnail.read()
            if 0 < len(t_bytes) <= 5 * 1024 * 1024:
                t_stored = f"{uuid.uuid4().hex}{t_ext}"
                t_dest = (root / t_stored).resolve()
                if t_dest.parent == root:
                    t_dest.write_bytes(t_bytes)
                    uploaded_thumb_url = f"/api/v1/activities/files/{t_stored}"

    for idx, up in enumerate(files, start=1):
        orig_name = up.filename or f"upload_{idx}"
        ext = Path(orig_name).suffix.lower()
        if ext in IMAGE_EXTS:
            media_type = "PHOTO"
            default_mime = mimetypes.guess_type(orig_name)[0] or "image/jpeg"
        elif ext in VIDEO_EXTS:
            media_type = "VIDEO"
            default_mime = mimetypes.guess_type(orig_name)[0] or "video/mp4"
        else:
            raise HTTPException(
                status_code=400,
                detail=f"Unsupported file format '{ext or orig_name}'. Allowed images: PNG/JPG/WebP/GIF; videos: MP4/WebM/MOV/OGG.",
            )

        data = await up.read()
        if len(data) == 0:
            raise HTTPException(status_code=400, detail=f"Uploaded file '{orig_name}' is empty")
        if len(data) > MAX_UPLOAD_BYTES:
            raise HTTPException(
                status_code=400,
                detail=f"File '{orig_name}' exceeds the 50 MB upload limit",
            )

        stored = f"{uuid.uuid4().hex}{ext}"
        dest = (root / stored).resolve()
        if dest.parent != root:
            raise HTTPException(status_code=400, detail="Invalid upload destination")
        dest.write_bytes(data)

        item_title = (
            f"{title_prefix.strip()} #{idx}".strip()
            if title_prefix.strip() and len(files) > 1
            else (title_prefix.strip() or Path(orig_name).stem.replace("_", " ").replace("-", " ")[:120] or act.title)
        )
        file_url = f"/api/v1/activities/files/{stored}"
        media = ActivityMedia(
            activity_id=act.id,
            media_type=media_type,
            title=item_title,
            caption=caption.strip(),
            file_url=file_url,
            stored_filename=stored,
            thumbnail_url=file_url if media_type == "PHOTO" else uploaded_thumb_url,
            mime_type=up.content_type or default_mime,
            file_size_bytes=len(data),
            visibility=eff_visibility,
            approval_status=approval,
            is_featured=False,
            is_published=published,
            is_sample_illustrative=False,
            uploaded_by=current_user.id,
        )
        db.add(media)
        db.flush()
        created_ids.append(media.id)

    db.commit()
    rows = db.scalars(
        select(ActivityMedia)
        .options(
            joinedload(ActivityMedia.activity).joinedload(SchoolActivity.classroom),
            joinedload(ActivityMedia.uploaded_by_user),
        )
        .where(ActivityMedia.id.in_(created_ids))
        .order_by(ActivityMedia.id.asc())
    ).unique().all()
    return [_to_media_out(m) for m in rows]


@router.get("/media", response_model=list[ActivityMediaOut])
def list_gallery_media(
    media_type: str | None = Query(default=None),
    gallery_scope: str = Query(default="ALL"),
    category: str | None = Query(default=None),
    classroom_id: int | None = Query(default=None),
    child_id: int | None = Query(default=None),
    date_from: date | None = Query(default=None),
    date_to: date | None = Query(default=None),
    featured_only: bool = Query(default=False),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[ActivityMediaOut]:
    """Flat gallery feed for Photo Gallery, Video Gallery, Parent Gallery, and Promotion Showcase."""
    _ensure_default_illustrative_samples(db)
    parent_room_ids: list[int] | None = None
    if current_user.role == "PARENT":
        _, parent_room_ids = _resolve_parent_room_scope(db, current_user.id, child_id)
    activities = _scope_activities_for_user(db, current_user, gallery_scope, parent_room_ids)
    out: list[ActivityMediaOut] = []
    for act in activities:
        if category and act.category != category:
            continue
        if classroom_id is not None and act.classroom_id != classroom_id:
            continue
        if date_from and act.activity_date < date_from:
            continue
        if date_to and act.activity_date > date_to:
            continue
        for media in _filter_media_for_user(act, current_user, gallery_scope):
            if media_type and media.media_type != media_type:
                continue
            if featured_only and not (media.is_featured or act.is_featured):
                continue
            out.append(_to_media_out(media))
    return out


@router.patch("/media/{media_id}", response_model=ActivityMediaOut)
def update_media_item(
    media_id: int,
    payload: ActivityMediaUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("ADMIN", "TEACHER")),
) -> ActivityMediaOut:
    """Update photo/video title, caption, visibility, featured, or publish state."""
    media = db.scalar(
        select(ActivityMedia)
        .options(
            joinedload(ActivityMedia.activity).joinedload(SchoolActivity.classroom),
            joinedload(ActivityMedia.uploaded_by_user),
        )
        .where(ActivityMedia.id == media_id)
    )
    if not media:
        raise HTTPException(status_code=404, detail="Media item not found")

    if current_user.role == "TEACHER":
        if media.uploaded_by != current_user.id or media.approval_status == "APPROVED":
            raise HTTPException(status_code=403, detail="Only Admin can edit approved media items")
        if payload.is_featured is not None or payload.is_published is not None:
            raise HTTPException(status_code=403, detail="Only Admin can publish or feature media")

    updates = payload.model_dump(exclude_unset=True)
    for field, value in updates.items():
        setattr(media, field, value.strip() if isinstance(value, str) else value)

    if media.visibility == "PUBLIC_PROMO" and media.approval_status != "APPROVED":
        media.is_published = False

    db.commit()
    db.refresh(media)
    return _to_media_out(media)


@router.post("/media/{media_id}/review", response_model=ActivityMediaOut)
def review_media_item(
    media_id: int,
    payload: ActivityApprovalRequest,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("ADMIN")),
) -> ActivityMediaOut:
    """Approve or reject an individual photo or video upload (ADMIN only)."""
    media = db.scalar(
        select(ActivityMedia)
        .options(
            joinedload(ActivityMedia.activity).joinedload(SchoolActivity.classroom),
            joinedload(ActivityMedia.uploaded_by_user),
        )
        .where(ActivityMedia.id == media_id)
    )
    if not media:
        raise HTTPException(status_code=404, detail="Media item not found")

    media.approval_status = payload.decision
    if payload.decision == "APPROVED":
        media.is_published = True if payload.publish is None else payload.publish
        if payload.is_featured is not None:
            media.is_featured = payload.is_featured
    else:
        media.is_published = False

    db.commit()
    db.refresh(media)
    return _to_media_out(media)


@router.delete("/media/{media_id}")
def delete_media_item(
    media_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("ADMIN", "TEACHER")),
) -> dict[str, str]:
    """Delete an individual photo or video and unlink its file from disk."""
    media = db.get(ActivityMedia, media_id)
    if not media:
        raise HTTPException(status_code=404, detail="Media item not found")
    if current_user.role == "TEACHER" and (
        media.uploaded_by != current_user.id or media.approval_status == "APPROVED"
    ):
        raise HTTPException(status_code=403, detail="Only Admin can delete approved media")

    _delete_media_files(media)
    db.delete(media)
    db.commit()
    return {"message": "Media item deleted successfully"}


@router.get("/files/{stored_filename}")
def serve_activity_file(
    stored_filename: str,
    request: Request,
    token: str | None = Query(default=None),
    download: bool = Query(default=False),
    authorization: str | None = Header(default=None),
    db: Session = Depends(get_db),
):
    """Serve uploaded photos & stream MP4/WebM videos (with byte-range support and access control)."""
    if not SAFE_FILE_RE.match(stored_filename):
        raise HTTPException(status_code=400, detail="Invalid filename")

    media = db.scalar(
        select(ActivityMedia)
        .options(joinedload(ActivityMedia.activity))
        .where(
            or_(
                ActivityMedia.stored_filename == stored_filename,
                ActivityMedia.thumbnail_url.endswith(f"/{stored_filename}"),
            )
        )
    )
    if not media:
        raise HTTPException(status_code=404, detail="Media file not found")

    raw_token = token
    if not raw_token and authorization and authorization.lower().startswith("bearer "):
        raw_token = authorization.split(" ", 1)[1].strip()

    caller: User | None = None
    if raw_token:
        try:
            payload = decode_access_token(raw_token)
            uid = int(payload.get("sub", 0))
            caller = db.get(User, uid)
        except Exception:
            caller = None

    # Enforce access control on stored files
    if media.visibility == "ADMIN_ONLY":
        if not caller or caller.role != "ADMIN":
            raise HTTPException(status_code=403, detail="Admin access required for this media")
    elif media.approval_status != "APPROVED" or not media.is_published:
        if not caller or caller.role not in ("ADMIN", "TEACHER"):
            raise HTTPException(status_code=403, detail="Media is pending approval")
    elif media.visibility == "PARENTS":
        if not caller:
            raise HTTPException(status_code=401, detail="Authentication required")
        if caller.role == "PARENT" and media.activity and media.activity.classroom_id is not None:
            if media.activity.classroom_id not in _parent_child_room_ids(db, caller.id):
                raise HTTPException(status_code=403, detail="Media belongs to another classroom")

    file_path = (_media_root() / stored_filename).resolve()
    if file_path.parent != _media_root() or not file_path.is_file():
        raise HTTPException(status_code=404, detail="Media binary not found on disk")

    is_thumb = media.stored_filename != stored_filename
    mime = (
        (mimetypes.guess_type(str(file_path))[0] or "image/jpeg")
        if is_thumb
        else (media.mime_type or mimetypes.guess_type(str(file_path))[0] or "application/octet-stream")
    )
    range_header = request.headers.get("range")
    file_size = file_path.stat().st_size

    if range_header and range_header.startswith("bytes="):
        parts = range_header.replace("bytes=", "").split("-", 1)
        start = int(parts[0]) if parts[0] else 0
        end = int(parts[1]) if len(parts) > 1 and parts[1] else file_size - 1
        end = min(end, file_size - 1)
        if start > end or start >= file_size:
            raise HTTPException(status_code=416, detail="Requested range not satisfiable")
        chunk_len = (end - start) + 1

        def iter_file():
            with file_path.open("rb") as fh:
                fh.seek(start)
                remaining = chunk_len
                while remaining > 0:
                    buf = fh.read(min(65536, remaining))
                    if not buf:
                        break
                    remaining -= len(buf)
                    yield buf

        return StreamingResponse(
            iter_file(),
            status_code=206,
            media_type=mime,
            headers={
                "Content-Range": f"bytes {start}-{end}/{file_size}",
                "Accept-Ranges": "bytes",
                "Content-Length": str(chunk_len),
            },
        )

    resp_headers = {"Accept-Ranges": "bytes"}
    if download:
        safe_title = re.sub(r"[^A-Za-z0-9_-]+", "_", (media.title or "activity_media").strip()).strip("_") or "activity_media"
        resp_headers["Content-Disposition"] = f'attachment; filename="{safe_title}{file_path.suffix}"'

    return FileResponse(path=str(file_path), media_type=mime, headers=resp_headers)
