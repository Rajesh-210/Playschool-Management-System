import React, { useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Award,
  BookOpen,
  Camera,
  Compass,
  Eye,
  GraduationCap,
  Heart,
  Lightbulb,
  Maximize2,
  Palette,
  Play,
  Puzzle,
  Quote,
  ShieldCheck,
  Sparkles,
  Star,
  Target,
  Users,
  Video,
  X,
} from "lucide-react";
import { SCHOOL_INFO } from "../constants/school";
import type {
  ActivityMediaItem,
  HomepageConfigItem,
  ParentTestimonialItem,
  PublicClassroomCard,
} from "../types";
import { AnimatedPreschoolVideoPlayer } from "./AnimatedPreschoolVideoPlayer";
import { parsePromoConfig, resolvePromoScenesForPlayer } from "./PromotionStudioPanel";
import { TiltGlassCard } from "./TiltGlassCard";

interface HomepageShowcaseSectionsProps {
  config: HomepageConfigItem | null;
  classes: PublicClassroomCard[];
  showcase: ActivityMediaItem[];
  testimonials: ParentTestimonialItem[];
  onEnquireForClass: (programLevel: string) => void;
  onOpenLogin: () => void;
}

const WHY_CHOOSE_ITEMS = [
  {
    title: "Safe & Secure Environment",
    desc: "Authorized-guardian pickup verification, medical & allergy alerts, and child-safe padded learning zones.",
    gradient: "from-emerald-400 to-teal-500",
    chipBg: "bg-emerald-50 text-emerald-800",
    icon: ShieldCheck,
  },
  {
    title: "Experienced & Caring Teachers",
    desc: "Warm, Montessori-trained educators who greet every child with patience, empathy, and personal encouragement.",
    gradient: "from-sky-400 to-blue-600",
    chipBg: "bg-sky-50 text-sky-800",
    icon: Users,
  },
  {
    title: "Play-Based Learning",
    desc: "Sensory wooden toys, action rhymes, puppet theatre, and joyful discovery build lifelong curiosity naturally.",
    gradient: "from-amber-400 to-orange-500",
    chipBg: "bg-amber-50 text-amber-800",
    icon: Puzzle,
  },
  {
    title: "Creative Activities",
    desc: "Daily watercolour art, origami, classical & freestyle dance, Taekwondo, cultural festivals, and stage confidence.",
    gradient: "from-rose-400 to-pink-600",
    chipBg: "bg-rose-50 text-rose-800",
    icon: Palette,
  },
  {
    title: "Individual Attention",
    desc: "Small teacher-to-student ratios with individualized milestone remarks, skill scorecards, and parent diaries.",
    gradient: "from-violet-400 to-purple-600",
    chipBg: "bg-violet-50 text-violet-800",
    icon: Heart,
  },
  {
    title: "Fun & Interactive Education",
    desc: "Blending interactive phonics, early numeracy, computer literacy & primary foundation up to 5th Standard.",
    gradient: "from-cyan-400 to-indigo-600",
    chipBg: "bg-cyan-50 text-cyan-800",
    icon: Lightbulb,
  },
];

const CLASS_VISUAL_META: Record<string, { img: string; desc: string; badge: string }> = {
  Playgroup: {
    img: "/samples/educational-toys.jpg",
    desc: "Gentle sensory play, motor skills, rhymes, colours & joyful social bonding.",
    badge: "Sensory Start",
  },
  Nursery: {
    img: "/samples/art-craft.jpg",
    desc: "Phonics sounds, finger painting, shape recognition & musical storytelling.",
    badge: "Creative Spark",
  },
  LKG: {
    img: "/samples/classroom-learning.jpg",
    desc: "Pre-writing fluency, bilingual vocabulary, number sense & cooperative games.",
    badge: "Early Literacy",
  },
  UKG: {
    img: "/samples/storytelling.jpg",
    desc: "Confident reading, addition/subtraction basics, nature awareness & stage poise.",
    badge: "Primary Prep",
  },
  "1st Std": {
    img: "/samples/classroom-learning.jpg",
    desc: "Structured English, Telugu, Hindi, Mathematics, EVS & computer fundamentals.",
    badge: "Primary Core",
  },
  "2nd Std": {
    img: "/samples/educational-toys.jpg",
    desc: "Fluent comprehension, mental math puzzles, science curiosity & group projects.",
    badge: "Skill Builder",
  },
  "3rd Std": {
    img: "/samples/art-craft.jpg",
    desc: "Analytical problem-solving, Science & Social Studies discovery + arts.",
    badge: "Concept Depth",
  },
  "4th Std": {
    img: "/samples/outdoor-sports.jpg",
    desc: "Scientific inquiry, creative writing, leadership games & Taekwondo discipline.",
    badge: "Active Explorer",
  },
  "5th Std": {
    img: "/samples/graduation-fancydress.jpg",
    desc: "Comprehensive upper-primary mastery, quizzes, Olympiad readiness & presentations.",
    badge: "Future Ready",
  },
};

const ACTIVITY_PILLS = [
  "Drawing and Painting",
  "Dance and Music",
  "Art and Craft",
  "Sports and Games",
  "Storytelling",
  "Fancy Dress",
  "Festival Celebrations",
  "Annual Day",
  "Fun Learning Activities",
];

const ENVIRONMENT_SPACES = [
  {
    title: "Modern Classrooms",
    caption: "Sunlit, ventilated rooms with child-sized seating and interactive learning walls.",
    image: "/samples/classroom-learning.jpg",
    badge: "Bright Spaces",
  },
  {
    title: "Colourful Learning Spaces",
    caption: "Stimulating thematic corners crafted to make every lesson visual and exciting.",
    image: "/samples/dance-music.jpg",
    badge: "Visual Joy",
  },
  {
    title: "Educational Toys",
    caption: "Montessori wooden blocks, puzzles, and tactile STEM kits for hands-on thinking.",
    image: "/samples/educational-toys.jpg",
    badge: "Montessori Lab",
  },
  {
    title: "Reading Corners",
    caption: "Cozy story nooks with illustrated books and hand puppets for language love.",
    image: "/samples/storytelling.jpg",
    badge: "Story Nook",
  },
  {
    title: "Outdoor Play Areas",
    caption: "Safe, cushioned playground zones for balance hoops, races, and healthy teamwork.",
    image: "/samples/outdoor-sports.jpg",
    badge: "Sports & Fitness",
  },
  {
    title: "Creative Learning Environments",
    caption: "Dedicated easel, clay, music & celebration stages for budding artists and performers.",
    image: "/samples/festival-celebrations.jpg",
    badge: "Art & Stage",
  },
];

export const HomepageShowcaseSections: React.FC<HomepageShowcaseSectionsProps> = ({
  config,
  classes,
  showcase,
  testimonials,
  onEnquireForClass,
  onOpenLogin,
}) => {
  const brandName = config?.school_name || SCHOOL_INFO.name;
  const brandShort = config?.short_name || SCHOOL_INFO.shortName;
  const brandLogo = config?.logo_url || SCHOOL_INFO.logoUrl;
  const brandTagline = config?.tagline || SCHOOL_INFO.tagline;
  const brandAddress = config?.address || SCHOOL_INFO.address;
  const brandPhones = config?.phones || SCHOOL_INFO.phones;

  const [galleryMediaFilter, setGalleryMediaFilter] = useState<"ALL" | "PHOTO" | "VIDEO" | "FEATURED">("ALL");
  const [galleryCategory, setGalleryCategory] = useState("ALL");
  const [lightboxPhoto, setLightboxPhoto] = useState<ActivityMediaItem | null>(null);
  const [activeVideo, setActiveVideo] = useState<ActivityMediaItem | null>(null);

  const galleryCategories = useMemo(
    () => Array.from(new Set(showcase.map((m) => m.category).filter(Boolean))),
    [showcase]
  );

  const filteredGallery = useMemo(() => {
    return showcase.filter((item) => {
      if (galleryMediaFilter === "PHOTO" && item.media_type !== "PHOTO") return false;
      if (galleryMediaFilter === "VIDEO" && item.media_type !== "VIDEO") return false;
      if (galleryMediaFilter === "FEATURED" && !item.is_featured) return false;
      if (galleryCategory !== "ALL" && item.category !== galleryCategory) return false;
      return true;
    });
  }, [showcase, galleryMediaFilter, galleryCategory]);

  const classCards = classes.length > 0
    ? classes
    : SCHOOL_INFO.programs.map((prog, idx) => ({
        id: idx + 1,
        name: prog,
        program_level: prog,
        age_group: "",
        capacity: 18,
      }));

  return (
    <div className="space-y-16">
      {/* ============================================================
          SECTION 4: ABOUT OUR SCHOOL
         ============================================================ */}
      <section id="about" className="gsap-reveal-section scroll-mt-24">
        <div className="space-y-6">
          <div className="text-center max-w-3xl mx-auto space-y-2">
            <span className="liquid-hero-chip inline-flex items-center gap-1.5 rounded-full px-4 py-1 text-xs font-extrabold text-blue-950">
              <Award className="h-3.5 w-3.5 text-amber-500" />
              About Our School
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900">
              {config?.about_heading || "Where Little Minds Grow and Dreams Begin"}
            </h2>
            <p className="text-sm text-slate-700 leading-relaxed">
              {config?.about_intro ||
                "At Edu Vedha International Play School, early childhood is celebrated as a magical journey of wonder, confidence, and joyful learning."}
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            {/* Left Illustrated Philosophy Feature */}
            <TiltGlassCard className="lg:col-span-5 rounded-[2rem] p-5 flex flex-col justify-between gap-4">
              <div className="relative h-56 rounded-[1.5rem] overflow-hidden shadow-md">
                <img
                  src="/samples/storytelling.jpg"
                  alt="Edu Vedha Child Development"
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/65 via-transparent to-transparent" />
                <div className="absolute top-3 left-3 flex items-center gap-2 rounded-full bg-white/90 px-3 py-1">
                  <img src={brandLogo} alt={brandShort} className="h-5 w-5 rounded-full object-cover" />
                  <span className="school-brand-font text-base text-blue-950">{brandShort}</span>
                </div>
                <div className="absolute bottom-3 left-3 right-3 text-white">
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-cyan-200">
                    Child Development Approach
                  </p>
                  <p className="text-sm font-extrabold">
                    Balanced Emotional, Social, Creative &amp; Cognitive Growth
                  </p>
                </div>
              </div>

              <div className="rounded-2xl bg-sky-50/75 border border-white p-4 space-y-1.5">
                <p className="text-xs font-extrabold uppercase text-sky-900 flex items-center gap-1.5">
                  <Compass className="h-3.5 w-3.5 text-sky-600" />
                  Our Learning Environment
                </p>
                <p className="text-xs text-slate-700 leading-relaxed">
                  {config?.learning_environment_summary ||
                    "Bright ergonomic classrooms, age-appropriate Montessori wooden toys, dedicated reading corners, and sunlit outdoor play zones."}
                </p>
              </div>
            </TiltGlassCard>

            {/* Right: Vision, Mission & Teaching Philosophy */}
            <div className="lg:col-span-7 grid grid-cols-1 gap-4">
              {[
                {
                  title: "Our Vision",
                  text:
                    config?.about_vision ||
                    "To nurture happy, compassionate, and curious learners with strong moral values, joyful creativity, and academic readiness.",
                  icon: Eye,
                  tone: "from-sky-400 to-blue-600",
                },
                {
                  title: "Our Mission",
                  text:
                    config?.about_mission ||
                    "To combine caring mentorship, safe child-friendly spaces, play-based discovery, and structured primary education alongside open parent communication.",
                  icon: Target,
                  tone: "from-emerald-400 to-teal-600",
                },
                {
                  title: "Our Teaching Philosophy",
                  text:
                    config?.about_philosophy ||
                    "Children learn best when they feel loved, safe, and inspired — blending Montessori tactile exploration, phonics, storytelling, art, dance, and outdoor play.",
                  icon: BookOpen,
                  tone: "from-violet-400 to-purple-600",
                },
              ].map((block) => {
                const Icon = block.icon;
                return (
                  <TiltGlassCard
                    key={block.title}
                    maxTilt={4}
                    className="rounded-[1.75rem] p-5 flex items-start gap-4"
                  >
                    <div
                      className={`h-11 w-11 rounded-2xl bg-gradient-to-br ${block.tone} text-white flex items-center justify-center shrink-0 shadow-md`}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <div className="space-y-1">
                      <h3 className="text-base font-extrabold text-slate-900">{block.title}</h3>
                      <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                        {block.text}
                      </p>
                    </div>
                  </TiltGlassCard>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================
          SECTION 5: WHY CHOOSE OUR SCHOOL (6 3D Feature Cards)
         ============================================================ */}
      <section className="space-y-6">
        <div className="text-center max-w-2xl mx-auto space-y-2">
          <span className="liquid-hero-chip inline-flex items-center gap-1.5 rounded-full px-4 py-1 text-xs font-extrabold text-blue-950">
            <Sparkles className="h-3.5 w-3.5 text-amber-500" />
            Why Families Trust {brandShort}
          </span>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900">
            Why Choose Our School?
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {WHY_CHOOSE_ITEMS.map((item, idx) => {
            const Icon = item.icon;
            return (
              <motion.div
                key={item.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.45, delay: idx * 0.06 }}
              >
                <TiltGlassCard className="h-full rounded-[2rem] p-6 space-y-3">
                  <div className="flex items-center justify-between">
                    <div
                      className={`h-12 w-12 rounded-2xl bg-gradient-to-br ${item.gradient} text-white flex items-center justify-center shadow-lg icon-3d-badge`}
                    >
                      <Icon className="h-6 w-6" />
                    </div>
                    <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${item.chipBg}`}>
                      0{idx + 1}
                    </span>
                  </div>
                  <h3 className="text-base font-extrabold text-slate-900">{item.title}</h3>
                  <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">{item.desc}</p>
                </TiltGlassCard>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* ============================================================
          SECTION 6: OUR CLASSES (Live DB Standards Playgroup–5th Std)
         ============================================================ */}
      <section id="classes" className="gsap-reveal-section scroll-mt-24 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1.5">
            <span className="liquid-hero-chip inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-extrabold text-blue-950">
              <GraduationCap className="h-3.5 w-3.5 text-blue-700" />
              Structured Early &amp; Primary Years
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900">Our Classes</h2>
            <p className="text-xs sm:text-sm text-slate-600">
              Explore all active programmes configured in {brandName} (Playgroup to 5th Standard)
            </p>
          </div>
          <button
            type="button"
            onClick={() => onEnquireForClass("Nursery")}
            className="liquid-login-btn rounded-2xl px-4 py-2 text-xs font-extrabold inline-flex items-center gap-1.5"
          >
            Admission Enquiry <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {classCards.map((cls) => {
            const meta = CLASS_VISUAL_META[cls.program_level] || {
              img: "/samples/classroom-learning.jpg",
              desc: "Age-appropriate holistic academics, activities & personal teacher guidance.",
              badge: "School Standard",
            };
            return (
              <TiltGlassCard key={cls.id} className="rounded-[2rem] overflow-hidden flex flex-col justify-between">
                <div>
                  <div className="relative h-40 overflow-hidden bg-sky-100">
                    <img
                      src={meta.img}
                      alt={cls.program_level}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/60 via-transparent to-transparent" />
                    <span className="absolute top-3 left-3 rounded-full bg-white/90 text-blue-950 px-3 py-0.5 text-[10px] font-extrabold">
                      {meta.badge}
                    </span>
                    {cls.age_group && (
                      <span className="absolute top-3 right-3 rounded-full bg-sky-600/90 text-white px-2.5 py-0.5 text-[10px] font-bold">
                        Age {cls.age_group}
                      </span>
                    )}
                    <div className="absolute bottom-2.5 left-3 text-white">
                      <p className="text-lg font-extrabold leading-tight">{cls.program_level}</p>
                      <p className="text-[11px] text-cyan-100 font-semibold">{cls.name}</p>
                    </div>
                  </div>
                  <div className="p-4">
                    <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">{meta.desc}</p>
                  </div>
                </div>
                <div className="px-4 pb-4 flex items-center justify-between border-t border-white/70 pt-2.5">
                  <span className="text-[11px] font-bold text-slate-500">
                    Classroom: {cls.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => onEnquireForClass(cls.program_level)}
                    className="rounded-xl bg-blue-50 border border-blue-200 px-3 py-1 text-xs font-extrabold text-blue-900 hover:bg-blue-100 transition"
                  >
                    Enquire →
                  </button>
                </div>
              </TiltGlassCard>
            );
          })}
        </div>
      </section>

      {/* ============================================================
          SECTION 7 & 8: SCHOOL ACTIVITIES + OUR LEARNING ENVIRONMENT
         ============================================================ */}
      <section id="activities" className="gsap-reveal-section scroll-mt-24 space-y-8">
        <div className="liquid-spatial-card rounded-[2.2rem] p-6 sm:p-8 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1.5 max-w-2xl">
              <span className="liquid-hero-chip inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-extrabold text-amber-900">
                <Sparkles className="h-3.5 w-3.5 text-amber-500" />
                School Activities &amp; Events
              </span>
              <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900">
                Every Day Is a New Adventure!
              </h2>
              <p className="text-xs sm:text-sm text-slate-600">
                Co-curricular joy thoughtfully woven into every week — nurturing creativity, rhythm,
                team spirit, and stage confidence.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenLogin}
              className="liquid-hero-chip rounded-2xl px-4 py-2 text-xs font-extrabold text-blue-950 hover:bg-white transition"
            >
              Parents: View Child Activities →
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            {ACTIVITY_PILLS.map((pill) => (
              <button
                key={pill}
                type="button"
                onClick={() => {
                  const matched = galleryCategories.find((c) =>
                    c.toLowerCase().includes(pill.split(" ")[0].toLowerCase())
                  );
                  if (matched) setGalleryCategory(matched);
                  document.getElementById("gallery")?.scrollIntoView({ behavior: "smooth" });
                }}
                className="liquid-hero-chip rounded-full px-4 py-1.5 text-xs font-extrabold text-blue-950 hover:bg-white transition"
              >
                {pill}
              </button>
            ))}
          </div>
        </div>

        {/* Section 8: Our Learning Environment (3D Parallax Depth Grid) */}
        <div className="space-y-5">
          <div className="text-center max-w-2xl mx-auto space-y-1.5">
            <span className="liquid-hero-chip inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-extrabold text-emerald-900">
              Our Learning Environment
            </span>
            <h3 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              Joyful Spaces Designed for Little Explorers
            </h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {ENVIRONMENT_SPACES.map((sp) => (
              <TiltGlassCard key={sp.title} maxTilt={7} className="rounded-[2rem] p-3.5 space-y-3">
                <div className="relative h-44 rounded-[1.4rem] overflow-hidden">
                  <img
                    src={sp.image}
                    alt={sp.title}
                    loading="lazy"
                    className="h-full w-full object-cover transition duration-500 hover:scale-105"
                  />
                  <span className="absolute top-2.5 left-2.5 rounded-full bg-white/90 px-2.5 py-0.5 text-[10px] font-extrabold text-blue-950">
                    {sp.badge}
                  </span>
                </div>
                <div className="px-1">
                  <h4 className="font-extrabold text-sm text-slate-900">{sp.title}</h4>
                  <p className="text-xs text-slate-600 mt-0.5">{sp.caption}</p>
                </div>
              </TiltGlassCard>
            ))}
          </div>
        </div>
      </section>

      {/* ============================================================
          SECTION 10: INTERACTIVE PUBLIC PHOTO & VIDEO GALLERY
         ============================================================ */}
      <section id="gallery" className="gsap-reveal-section scroll-mt-24 space-y-5">
        <div className="liquid-spatial-card rounded-[2.2rem] p-6 sm:p-8 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="liquid-hero-chip inline-flex items-center gap-1.5 rounded-full px-3 py-0.5 text-[11px] font-extrabold text-blue-950 mb-1.5">
                <Camera className="h-3.5 w-3.5 text-sky-600" />
                Approved Public Showcase
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                Photo &amp; Video Gallery
              </h2>
              <p className="text-xs text-slate-600">
                Interactive preschool gallery connected to approved school highlights ({filteredGallery.length} shown)
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-2xl bg-white/70 border border-white p-1 text-xs font-extrabold">
                {(["ALL", "PHOTO", "VIDEO", "FEATURED"] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setGalleryMediaFilter(tab)}
                    className={`rounded-xl px-3 py-1 transition ${
                      galleryMediaFilter === tab
                        ? "bg-blue-600 text-white shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {tab === "ALL" ? "All" : tab === "PHOTO" ? "Photos" : tab === "VIDEO" ? "Videos" : "Featured"}
                  </button>
                ))}
              </div>
              <select
                value={galleryCategory}
                onChange={(e) => setGalleryCategory(e.target.value)}
                className="liquid-glass-input rounded-2xl px-3 py-1.5 text-xs font-bold text-slate-800"
              >
                <option value="ALL">All Categories</option>
                {galleryCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {filteredGallery.map((item) => {
              const isVid = item.media_type === "VIDEO";
              const thumb = isVid ? item.thumbnail_url || "/samples/classroom-learning.jpg" : item.file_url;
              return (
                <TiltGlassCard key={item.id} maxTilt={5} className="rounded-3xl overflow-hidden">
                  <div
                    onClick={() => (isVid ? setActiveVideo(item) : setLightboxPhoto(item))}
                    className="relative h-44 bg-slate-900 cursor-pointer group overflow-hidden"
                  >
                    <img
                      src={thumb}
                      alt={item.title}
                      loading="lazy"
                      className="h-full w-full object-cover group-hover:scale-105 transition duration-300"
                    />
                    <div className="absolute top-2.5 left-2.5 flex items-center gap-1 rounded-full bg-white/90 px-2 py-0.5">
                      <img src={brandLogo} alt="" className="h-3.5 w-3.5 rounded-full object-cover" />
                      <span className="school-brand-font text-[11px] text-blue-950">{brandShort}</span>
                    </div>
                    {isVid ? (
                      <div className="absolute inset-0 flex items-center justify-center bg-slate-950/20">
                        <div className="h-11 w-11 rounded-full bg-white/95 text-blue-700 flex items-center justify-center shadow-lg group-hover:scale-110 transition">
                          <Play className="h-5 w-5 fill-current ml-0.5" />
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        className="absolute bottom-2.5 right-2.5 rounded-full bg-slate-900/70 p-1.5 text-white opacity-0 group-hover:opacity-100 transition"
                        title="Fullscreen Preview"
                      >
                        <Maximize2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                    {item.is_sample_illustrative && (
                      <span className="absolute top-2.5 right-2.5 rounded-full bg-amber-500/90 text-white px-2 py-0.5 text-[9px] font-extrabold">
                        Illustrative
                      </span>
                    )}
                  </div>
                  <div className="p-3 space-y-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[10px] font-extrabold uppercase text-sky-800 truncate">
                        {item.category}
                      </span>
                      {isVid && <Video className="h-3.5 w-3.5 text-indigo-600 shrink-0" />}
                    </div>
                    <h4 className="font-extrabold text-xs sm:text-sm text-slate-900 line-clamp-1">
                      {item.title}
                    </h4>
                  </div>
                </TiltGlassCard>
              );
            })}
          </div>
        </div>
      </section>

      {/* ============================================================
          SECTION 9: PARENT TESTIMONIALS
         ============================================================ */}
      {testimonials.length > 0 && (
        <section className="gsap-reveal-section space-y-6">
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <span className="liquid-hero-chip inline-flex items-center gap-1.5 rounded-full px-4 py-1 text-xs font-extrabold text-blue-950">
              <Quote className="h-3.5 w-3.5 text-sky-600" />
              Community Voices
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900">
              What Parents Say About Us
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {testimonials.map((t) => (
              <TiltGlassCard key={t.id} maxTilt={4} className="rounded-[2rem] p-6 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-0.5 text-amber-400">
                    {Array.from({ length: t.rating }).map((_, idx) => (
                      <Star key={idx} className="h-4 w-4 fill-current" />
                    ))}
                  </div>
                  {t.is_sample && (
                    <span className="rounded-full bg-amber-100 text-amber-900 px-2.5 py-0.5 text-[10px] font-extrabold">
                      Sample Preview
                    </span>
                  )}
                </div>
                <p className="text-xs sm:text-sm text-slate-700 leading-relaxed italic">
                  &ldquo;{t.quote}&rdquo;
                </p>
                <div className="pt-2 border-t border-white/80">
                  <p className="text-xs font-extrabold text-slate-900">{t.parent_name}</p>
                  {t.student_class && (
                    <p className="text-[11px] font-semibold text-sky-800">{t.student_class}</p>
                  )}
                </div>
              </TiltGlassCard>
            ))}
          </div>
        </section>
      )}

      {/* Fullscreen Photo Lightbox */}
      {lightboxPhoto && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4"
          onClick={() => setLightboxPhoto(null)}
        >
          <div
            className="glass-panel bg-white/95 rounded-3xl max-w-4xl w-full overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-3 border-b border-slate-200/70">
              <div className="flex items-center gap-2.5">
                <img src={brandLogo} alt={brandName} className="h-8 w-8 rounded-full object-cover" />
                <div>
                  <p className="school-brand-font text-lg text-blue-950 leading-none">{brandName}</p>
                  <p className="text-[11px] font-semibold text-slate-500">{lightboxPhoto.category}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setLightboxPhoto(null)}
                className="rounded-full p-1.5 text-slate-500 hover:bg-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="relative bg-slate-900 flex items-center justify-center max-h-[68vh] overflow-hidden">
              <img
                src={lightboxPhoto.file_url}
                alt={lightboxPhoto.title}
                className="max-h-[68vh] w-auto object-contain"
              />
              <img
                src={brandLogo}
                alt=""
                className="pointer-events-none absolute bottom-4 right-4 h-12 w-12 rounded-full object-cover opacity-80 border-2 border-white"
              />
            </div>
            <div className="p-4">
              <h4 className="font-extrabold text-slate-900">{lightboxPhoto.title}</h4>
              <p className="text-xs text-slate-600">{lightboxPhoto.caption}</p>
            </div>
          </div>
        </div>
      )}

      {/* Video Player Modal */}
      {activeVideo && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-md p-4"
          onClick={() => setActiveVideo(null)}
        >
          <div className="max-w-4xl w-full" onClick={(e) => e.stopPropagation()}>
            {activeVideo.file_url.startsWith("animated://") ? (
              (() => {
                const cfg = parsePromoConfig(activeVideo.promo_config);
                return (
                  <AnimatedPreschoolVideoPlayer
                    reelUrl={activeVideo.file_url}
                    title={activeVideo.title}
                    customHeadline={cfg?.headline}
                    customSubheadline={cfg?.subheadline}
                    customCta={cfg?.cta_text}
                    customScenes={cfg ? resolvePromoScenesForPlayer(cfg.scenes) : undefined}
                    aspect={cfg?.aspect_ratio || "16:9"}
                    colorPalette={cfg?.color_palette || "aurora-blue"}
                    musicStyle={cfg?.music_style || "marimba"}
                    showWatermark={cfg ? cfg.show_watermark : true}
                    schoolName={brandName}
                    schoolShortName={brandShort}
                    schoolLogoUrl={brandLogo}
                    schoolTagline={brandTagline}
                    schoolAddress={brandAddress}
                    schoolPhones={brandPhones}
                    isSampleIllustrative={activeVideo.is_sample_illustrative}
                    onClose={() => setActiveVideo(null)}
                  />
                );
              })()
            ) : (
              <div className="rounded-3xl bg-slate-950 text-white overflow-hidden shadow-2xl border border-white/15">
                <div className="flex items-center justify-between px-4 py-3 bg-slate-900 border-b border-white/10">
                  <div className="flex items-center gap-2">
                    <img src={brandLogo} alt="" className="h-7 w-7 rounded-full object-cover" />
                    <span className="text-xs font-extrabold">{activeVideo.title}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveVideo(null)}
                    className="rounded-full p-1 text-slate-300 hover:bg-white/10"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <video
                  src={activeVideo.file_url}
                  poster={activeVideo.thumbnail_url || undefined}
                  controls
                  autoPlay
                  playsInline
                  className="w-full max-h-[68vh] bg-black"
                />
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
