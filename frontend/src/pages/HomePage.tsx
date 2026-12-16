import React, { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  ArrowRight,
  Compass,
  ExternalLink,
  Film,
  GraduationCap,
  HeartHandshake,
  LogIn,
  ShieldCheck,
  Sparkles,
  Star,
} from "lucide-react";
import { apiRequest } from "../api/client";
import {
  AnimatedPreschoolVideoPlayer,
  type AnimatedSceneSpec,
} from "../components/AnimatedPreschoolVideoPlayer";
import { HomepageAdmissionsContact } from "../components/HomepageAdmissionsContact";
import { HomepageShowcaseSections } from "../components/HomepageShowcaseSections";
import { MeetTheCreatorSection } from "../components/MeetTheCreatorSection";
import { PublicNavbar } from "../components/PublicNavbar";
import { SpatialHero3D } from "../components/SpatialHero3D";
import { SCHOOL_INFO } from "../constants/school";
import type {
  ActivityMediaItem,
  CreatorProfileItem,
  HomepageConfigItem,
  ParentTestimonialItem,
  PublicClassroomCard,
  PublicHomepageResponse,
  SchoolProfileInfo,
} from "../types";

interface HomePageProps {
  onOpenLogin: () => void;
}

const INTRO_VIDEO_SCENES: AnimatedSceneSpec[] = [
  {
    imageUrl: "/samples/classroom-learning.jpg",
    caption: "Colourful Classrooms & Morning Circle Time",
    badge: "Classrooms",
    stickers: ["🏫", "🔤", "⭐"],
  },
  {
    imageUrl: "/samples/educational-toys.jpg",
    caption: "Learning Alphabets, Numbers & Montessori STEM Toys",
    badge: "ABC & 123",
    stickers: ["🧩", "🔢", "💡"],
  },
  {
    imageUrl: "/samples/art-craft.jpg",
    caption: "Teachers Guiding Drawing, Painting & Finger Art",
    badge: "Little Artists",
    stickers: ["🎨", "🖌️", "🌈"],
  },
  {
    imageUrl: "/samples/dance-music.jpg",
    caption: "Joyful Dance, Music Rhythms & Rhymes Sessions",
    badge: "Dance & Music",
    stickers: ["🎶", "💃", "🎵"],
  },
  {
    imageUrl: "/samples/storytelling.jpg",
    caption: "Puppet Theatre & Enchanted Story Corner",
    badge: "Story Time",
    stickers: ["📚", "🦁", "💫"],
  },
  {
    imageUrl: "/samples/outdoor-sports.jpg",
    caption: "Sunny Outdoor Playground & Team Games",
    badge: "Outdoor Play",
    stickers: ["⚽", "🏃", "☀️"],
  },
  {
    imageUrl: "/samples/festival-celebrations.jpg",
    caption: "Festivals, Traditions & Joyful Cultural Celebrations",
    badge: "Celebrations",
    stickers: ["🪔", "🌼", "🎉"],
  },
  {
    imageUrl: "/samples/graduation-fancydress.jpg",
    caption: "Fun Learning Milestones, Fancy Dress & Graduation Day",
    badge: "Happy Milestones",
    stickers: ["🎓", "🎭", "🏆"],
  },
];

export const HomePage: React.FC<HomePageProps> = ({ onOpenLogin }) => {
  const [homepageData, setHomepageData] = useState<PublicHomepageResponse | null>(null);
  const [schoolProfile, setSchoolProfile] = useState<SchoolProfileInfo | null>(null);
  const [showcase, setShowcase] = useState<ActivityMediaItem[]>([]);
  const [creatorProfile, setCreatorProfile] = useState<CreatorProfileItem | null>(null);
  const [preselectedProgram, setPreselectedProgram] = useState("Nursery");
  const [enquiryTriggerCount, setEnquiryTriggerCount] = useState(0);
  const stageRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    Promise.all([
      apiRequest<PublicHomepageResponse>("/homepage").catch(() => null),
      apiRequest<SchoolProfileInfo>("/school-info").catch(() => null),
      apiRequest<ActivityMediaItem[]>("/activities/public-showcase").catch(() => []),
      apiRequest<CreatorProfileItem>("/creator").catch(() => null),
    ]).then(([hp, profile, items, creator]) => {
      if (hp) setHomepageData(hp);
      if (profile) setSchoolProfile(profile);
      setShowcase(items);
      if (creator) setCreatorProfile(creator);
    });
  }, []);

  // GSAP ScrollTrigger cinematic section reveals & layered orb parallax
  useEffect(() => {
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }
    gsap.registerPlugin(ScrollTrigger);
    const ctx = gsap.context(() => {
      gsap.utils.toArray<HTMLElement>(".gsap-reveal-section").forEach((section) => {
        gsap.from(section, {
          opacity: 0,
          y: 34,
          scale: 0.985,
          duration: 0.72,
          ease: "power3.out",
          clearProps: "transform",
          scrollTrigger: {
            trigger: section,
            start: "top 86%",
            once: true,
          },
        });
      });

      gsap.to(".gsap-parallax-orb-a", {
        y: 90,
        ease: "none",
        scrollTrigger: { trigger: stageRef.current, start: "top top", end: "bottom bottom", scrub: 1.2 },
      });
      gsap.to(".gsap-parallax-orb-b", {
        y: -80,
        ease: "none",
        scrollTrigger: { trigger: stageRef.current, start: "top top", end: "bottom bottom", scrub: 1.4 },
      });
    }, stageRef);
    return () => ctx.revert();
  }, [homepageData !== null]);

  const cfg: HomepageConfigItem | null = homepageData?.config || null;
  const dbClasses: PublicClassroomCard[] = homepageData?.classes || [];
  const testimonials: ParentTestimonialItem[] = homepageData?.testimonials || [];

  const brandName = cfg?.school_name || schoolProfile?.name || SCHOOL_INFO.name;
  const brandShort = cfg?.short_name || schoolProfile?.short_name || SCHOOL_INFO.shortName;
  const brandLogo = cfg?.logo_url || schoolProfile?.logo_url || SCHOOL_INFO.logoUrl;
  const brandTagline = cfg?.tagline || schoolProfile?.tagline || SCHOOL_INFO.tagline;
  const brandAddress = cfg?.address || schoolProfile?.address || SCHOOL_INFO.address;
  const brandPhones = cfg?.phones || schoolProfile?.phones || SCHOOL_INFO.phones;
  const brandRating = cfg?.rating_text || schoolProfile?.rating || SCHOOL_INFO.rating;

  const jumpTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleEnquireForClass = (programLevel: string) => {
    setPreselectedProgram(programLevel);
    setEnquiryTriggerCount((c) => c + 1);
    jumpTo("admissions");
  };

  const titleWords = brandName.split(" ");

  return (
    <div ref={stageRef} className="spatial-home-stage relative min-h-screen overflow-x-clip">
      {/* Bright Daytime Pastel Refraction Orbs with Scroll Parallax */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="gsap-parallax-orb-a animate-float-slow absolute -top-24 -left-16 h-96 w-96 rounded-full bg-sky-300/45 blur-3xl" />
        <div className="gsap-parallax-orb-b animate-float-slow absolute top-1/4 -right-20 h-[26rem] w-[26rem] rounded-full bg-amber-200/45 blur-3xl" />
        <div className="gsap-parallax-orb-a animate-float-slow absolute bottom-10 left-1/3 h-80 w-80 rounded-full bg-purple-200/40 blur-3xl" />
        <div className="gsap-parallax-orb-b animate-float-slow absolute -bottom-20 right-1/4 h-72 w-72 rounded-full bg-emerald-200/45 blur-3xl" />
      </div>

      <PublicNavbar
        schoolProfile={schoolProfile}
        homepageConfig={cfg}
        onOpenLogin={onOpenLogin}
      />

      <main className="relative z-10 max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 space-y-16 py-6 pb-16">
        {/* ============================================================
            SECTION 2: CINEMATIC 3D SPATIAL HERO SECTION
           ============================================================ */}
        <section id="home" className="scroll-mt-24 pt-2">
          <div className="liquid-spatial-card rounded-[2.5rem] p-6 sm:p-10 lg:p-12 overflow-hidden relative">
            <div className="pointer-events-none hidden md:block liquid-droplet animate-float-slow h-16 w-16 rounded-full -top-4 right-24 absolute" />
            <div className="pointer-events-none hidden md:block liquid-droplet animate-float-slow h-12 w-12 rounded-2xl rotate-12 bottom-10 -left-4 absolute" />

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              {/* Left: Animated School Branding, 3D Display Typography & Primary CTAs */}
              <div className="lg:col-span-6 space-y-5">
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.45 }}
                  className="flex flex-wrap items-center gap-3"
                >
                  <div className="logo-3d-medallion h-16 w-16 sm:h-20 sm:w-20 rounded-full p-1 shrink-0 overflow-hidden">
                    <img
                      src={brandLogo}
                      alt={brandName}
                      className="h-full w-full rounded-full object-cover"
                    />
                  </div>
                  <div className="space-y-1.5">
                    {cfg?.admissions_open !== false && (
                      <span className="liquid-hero-chip inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-[11px] font-extrabold text-blue-950">
                        <Sparkles className="h-3.5 w-3.5 text-amber-500" />
                        {cfg?.hero_badge || "Admissions Open 2026–27 · Playgroup to 5th Std"}
                      </span>
                    )}
                    <div>
                      <a
                        href={cfg?.justdial_url || schoolProfile?.justdial_url || SCHOOL_INFO.justdialUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="liquid-hero-chip inline-flex items-center gap-1.5 rounded-full px-3 py-0.5 text-[11px] font-extrabold text-amber-900 hover:bg-white transition"
                      >
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                        {brandRating} Justdial Rating
                        <ExternalLink className="h-3 w-3 text-slate-500" />
                      </a>
                    </div>
                  </div>
                </motion.div>

                <h1 className="school-brand-font hero-3d-title text-4xl sm:text-6xl xl:text-[4.35rem] leading-[1.06] text-blue-950 flex flex-wrap gap-x-3 gap-y-1">
                  {titleWords.map((word, idx) => (
                    <motion.span
                      key={`${word}-${idx}`}
                      initial={{ opacity: 0, y: 26, rotateX: -24 }}
                      animate={{ opacity: 1, y: 0, rotateX: 0 }}
                      transition={{ duration: 0.55, delay: 0.08 * idx, ease: "easeOut" }}
                      className="inline-block"
                    >
                      {word}
                    </motion.span>
                  ))}
                </h1>

                <motion.p
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: 0.35 }}
                  className="text-base sm:text-lg font-extrabold text-sky-900"
                >
                  {brandTagline}
                </motion.p>

                <motion.p
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: 0.45 }}
                  className="text-xs sm:text-sm text-slate-700 max-w-xl leading-relaxed"
                >
                  {cfg?.hero_subtitle ||
                    "A bright, joyful, safe learning campus in Vanasthalipuram nurturing curious young minds through Montessori play, art studio, music, sports & strong primary academics."}
                </motion.p>

                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: 0.55 }}
                  className="flex flex-wrap items-center gap-3 pt-1"
                >
                  <button
                    type="button"
                    onClick={() => jumpTo("intro-video")}
                    className="liquid-login-btn inline-flex items-center gap-2 rounded-2xl px-6 py-3.5 text-sm font-extrabold"
                  >
                    <Compass className="h-4 w-4" />
                    Explore Our School
                    <ArrowRight className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={onOpenLogin}
                    className="liquid-hero-chip inline-flex items-center gap-2 rounded-2xl px-5 py-3.5 text-sm font-extrabold text-blue-950 hover:bg-white transition"
                  >
                    <LogIn className="h-4 w-4 text-blue-700" />
                    Parent / Teacher Login
                  </button>
                </motion.div>
              </div>

              {/* Right: Interactive Three.js 3D Preschool Campus */}
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.65, delay: 0.2 }}
                className="lg:col-span-6 relative"
              >
                <div className="liquid-hero-chip rounded-[2.2rem] p-3 shadow-xl relative">
                  <SpatialHero3D schoolShortName={brandShort} schoolLogoUrl={brandLogo} />

                  <div className="hidden sm:flex liquid-hero-chip rounded-2xl px-3.5 py-2 items-center gap-2 absolute -top-3 right-6 shadow-lg">
                    <GraduationCap className="h-4 w-4 text-blue-700" />
                    <span className="text-xs font-extrabold text-slate-900">
                      {dbClasses.length > 0 ? `${dbClasses.length} Standards Live` : "Playgroup – 5th Std"}
                    </span>
                  </div>
                  <div className="hidden sm:flex liquid-hero-chip rounded-2xl px-3.5 py-2 items-center gap-2 absolute -bottom-3 left-6 shadow-lg">
                    <ShieldCheck className="h-4 w-4 text-emerald-600" />
                    <span className="text-xs font-extrabold text-slate-900">
                      Safe Campus · Caring Teachers
                    </span>
                  </div>
                </div>
              </motion.div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 mt-9">
              {[
                {
                  title: "Playgroup to 5th Std",
                  desc: `${dbClasses.length || 9} joyful classrooms tailored by age`,
                  tone: "from-sky-400/25 to-blue-400/15",
                  icon: GraduationCap,
                  color: "text-blue-700",
                },
                {
                  title: "Art, Dance, Rhymes & Sports",
                  desc: "Daily Montessori play, music, storytelling & Taekwondo",
                  tone: "from-amber-400/25 to-orange-300/15",
                  icon: Sparkles,
                  color: "text-amber-600",
                },
                {
                  title: "Child Safety First",
                  desc: "Verified pickup profiles & real-time daily diary",
                  tone: "from-emerald-400/25 to-teal-300/15",
                  icon: ShieldCheck,
                  color: "text-emerald-700",
                },
                {
                  title: `${brandRating}★ Community Love`,
                  desc: "Trusted by families in Vanasthalipuram, Hyderabad",
                  tone: "from-violet-400/25 to-purple-300/15",
                  icon: HeartHandshake,
                  color: "text-violet-700",
                },
              ].map((card) => {
                const Icon = card.icon;
                return (
                  <div
                    key={card.title}
                    className={`rounded-2xl bg-gradient-to-br ${card.tone} backdrop-blur-md border border-white/85 p-4 shadow-xs`}
                  >
                    <Icon className={`h-5 w-5 ${card.color} mb-1.5`} />
                    <p className="text-sm font-extrabold text-slate-900">{card.title}</p>
                    <p className="text-xs text-slate-700 mt-0.5 leading-snug">{card.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* ============================================================
            SECTION 3: ANIMATED SCHOOL INTRODUCTION VIDEO
           ============================================================ */}
        <section id="intro-video" className="gsap-reveal-section scroll-mt-24">
          <div className="liquid-spatial-card rounded-[2.4rem] p-6 sm:p-8 lg:p-10 space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="space-y-1.5 max-w-2xl">
                <span className="liquid-hero-chip inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-[11px] font-extrabold text-blue-900">
                  <Film className="h-3.5 w-3.5 text-sky-600" />
                  Animated Campus Tour · 8 Scenes
                </span>
                <h2 className="text-2xl sm:text-4xl font-extrabold text-slate-900">
                  {cfg?.hero_video_title || "Welcome to Our Little World of Learning"}
                </h2>
                <p className="text-xs sm:text-sm text-slate-600">
                  {cfg?.hero_video_subtitle ||
                    "Step inside colourful classrooms, creative art corners, joyful music & dance, and sunny campus play."}
                </p>
              </div>
              <p className="text-[11px] font-bold text-slate-500">
                Click speaker icon for music · Fullscreen &amp; Download enabled
              </p>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-center">
              <div className="xl:col-span-8">
                <AnimatedPreschoolVideoPlayer
                  reelUrl="animated://reel/little-artists-studio"
                  title={cfg?.hero_video_title || "Welcome to Our Little World of Learning"}
                  customHeadline={cfg?.hero_video_title || "Welcome to Our Little World of Learning"}
                  customSubheadline={brandTagline}
                  customCta={`Admissions Open · ${SCHOOL_INFO.programsSummary}`}
                  customScenes={INTRO_VIDEO_SCENES}
                  aspect="16:9"
                  colorPalette="aurora-blue"
                  musicStyle="marimba"
                  showWatermark
                  schoolName={brandName}
                  schoolShortName={brandShort}
                  schoolLogoUrl={brandLogo}
                  schoolTagline={brandTagline}
                  schoolAddress={brandAddress}
                  schoolPhones={brandPhones}
                  isSampleIllustrative
                />
              </div>

              <div className="xl:col-span-4 space-y-2.5">
                <p className="text-xs font-extrabold uppercase tracking-wider text-sky-900 px-1">
                  Featured in This Film
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-1 gap-2 max-h-[430px] overflow-y-auto pr-1">
                  {INTRO_VIDEO_SCENES.map((sc, i) => (
                    <div
                      key={sc.badge}
                      className="liquid-hero-chip rounded-2xl p-2.5 flex items-center gap-3"
                    >
                      <img
                        src={sc.imageUrl}
                        alt={sc.caption}
                        className="h-12 w-16 rounded-xl object-cover shrink-0 border border-white"
                      />
                      <div className="min-w-0">
                        <p className="text-[10px] font-extrabold uppercase text-blue-700">
                          Scene {i + 1} · {sc.badge}
                        </p>
                        <p className="text-xs font-bold text-slate-800 line-clamp-2">
                          {sc.caption}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTIONS 4–10: About, Why Choose Us, Classes, Environment, Gallery, Testimonials */}
        <HomepageShowcaseSections
          config={cfg}
          classes={dbClasses}
          showcase={showcase}
          testimonials={testimonials}
          onEnquireForClass={handleEnquireForClass}
          onOpenLogin={onOpenLogin}
        />

        {/* SECTIONS 11–14: Admissions Enquiry, Contact & Map, Premium Footer */}
        <HomepageAdmissionsContact
          config={cfg}
          classes={dbClasses}
          preselectedProgram={preselectedProgram}
          enquiryTriggerCount={enquiryTriggerCount}
          creatorVisible={creatorProfile?.is_visible ?? false}
          onOpenLogin={onOpenLogin}
        />
      </main>

      {/* SECTION 15: MEET THE CREATOR – RAJESH CHILUKURI (Digital Universe) */}
      <MeetTheCreatorSection profile={creatorProfile} />
    </div>
  );
};
