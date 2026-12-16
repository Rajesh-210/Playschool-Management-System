import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Award,
  CalendarHeart,
  Camera,
  ExternalLink,
  GraduationCap,
  HeartHandshake,
  Instagram,
  LogIn,
  MapPin,
  Phone,
  ShieldCheck,
  Sparkles,
  Star,
} from "lucide-react";
import { apiRequest } from "../api/client";
import { PublicNavbar } from "../components/PublicNavbar";
import { SCHOOL_INFO } from "../constants/school";
import type { ActivityMediaItem, SchoolProfileInfo } from "../types";

interface HomePageProps {
  onOpenLogin: () => void;
}

const HIGHLIGHT_CARDS = [
  {
    title: "Playgroup to 5th Std",
    subtitle: "Structured Montessori & CBSE-aligned foundational stages (scalable to 12th)",
    tone: "from-sky-400/25 to-blue-400/15",
    icon: GraduationCap,
    iconColor: "text-blue-700",
  },
  {
    title: "Joyful Activity Learning",
    subtitle: "Art, Dance, Music, Story Corner, Taekwondo & Outdoor Sports",
    tone: "from-amber-400/25 to-orange-300/15",
    icon: Sparkles,
    iconColor: "text-amber-600",
  },
  {
    title: "Safe & Nurturing Campus",
    subtitle: "Verified pickup profiles, daily parent diary & caring mentors",
    tone: "from-emerald-400/25 to-teal-300/15",
    icon: ShieldCheck,
    iconColor: "text-emerald-700",
  },
  {
    title: "4.8★ Community Trust",
    subtitle: "Loved by families across Vanasthalipuram & Saheb Nagar",
    tone: "from-violet-400/25 to-purple-300/15",
    icon: HeartHandshake,
    iconColor: "text-violet-700",
  },
];

export const HomePage: React.FC<HomePageProps> = ({ onOpenLogin }) => {
  const [schoolProfile, setSchoolProfile] = useState<SchoolProfileInfo | null>(null);
  const [showcase, setShowcase] = useState<ActivityMediaItem[]>([]);

  useEffect(() => {
    Promise.all([
      apiRequest<SchoolProfileInfo>("/school-info").catch(() => null),
      apiRequest<ActivityMediaItem[]>("/activities/public-showcase").catch(() => []),
    ]).then(([profile, items]) => {
      if (profile) setSchoolProfile(profile);
      setShowcase(items);
    });
  }, []);

  const brandName = schoolProfile?.name || SCHOOL_INFO.name;
  const brandLogo = schoolProfile?.logo_url || SCHOOL_INFO.logoUrl;
  const brandTagline = schoolProfile?.tagline || SCHOOL_INFO.tagline;
  const brandAddress = schoolProfile?.address || SCHOOL_INFO.address;
  const brandPhones = schoolProfile?.phones || SCHOOL_INFO.phones;

  const showcasePhotos = showcase.filter((m) => m.media_type === "PHOTO").slice(0, 4);

  const jumpTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="spatial-home-stage relative min-h-screen overflow-x-clip">
      {/* Soft Daytime Pastel Mesh Orbs for Liquid Glass Refraction */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="animate-float-slow absolute -top-24 -left-16 h-96 w-96 rounded-full bg-sky-300/40 blur-3xl" />
        <div className="animate-float-slow absolute top-1/4 -right-20 h-[26rem] w-[26rem] rounded-full bg-amber-200/45 blur-3xl" />
        <div className="animate-float-slow absolute bottom-10 left-1/3 h-80 w-80 rounded-full bg-purple-200/40 blur-3xl" />
        <div className="animate-float-slow absolute -bottom-20 right-1/4 h-72 w-72 rounded-full bg-emerald-200/45 blur-3xl" />
      </div>

      <PublicNavbar schoolProfile={schoolProfile} onOpenLogin={onOpenLogin} />

      <main className="relative z-10 max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 space-y-16 py-6 pb-16">
        {/* PHASE 1 SPATIAL HERO SHELL (Upgraded with live Three.js 3D world in Phase 2) */}
        <section id="home" className="scroll-mt-24 pt-2">
          <div className="liquid-spatial-card rounded-[2.4rem] p-6 sm:p-10 lg:p-12 overflow-hidden relative">
            {/* Subtle Liquid Glass Corner Droplets */}
            <div className="pointer-events-none hidden md:block liquid-droplet animate-float-slow h-16 w-16 rounded-full -top-4 right-24 absolute" />
            <div className="pointer-events-none hidden md:block liquid-droplet animate-float-slow h-12 w-12 rounded-2xl rotate-12 bottom-10 -left-4 absolute" />

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <motion.div
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6 }}
                className="lg:col-span-7 space-y-5"
              >
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="liquid-hero-chip inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-extrabold text-blue-950">
                    <Sparkles className="h-3.5 w-3.5 text-amber-500" />
                    Admissions Open 2026–27
                  </span>
                  <a
                    href={schoolProfile?.justdial_url || SCHOOL_INFO.justdialUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="liquid-hero-chip inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-extrabold text-amber-900 hover:bg-white transition"
                  >
                    <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                    {schoolProfile?.rating || SCHOOL_INFO.rating} Rated on Justdial
                    <ExternalLink className="h-3 w-3 text-slate-500" />
                  </a>
                </div>

                <h1 className="school-brand-font hero-3d-title text-4xl sm:text-6xl xl:text-[4.25rem] leading-[1.06] text-blue-950">
                  {brandName}
                </h1>

                <p className="text-sm sm:text-base font-semibold text-slate-700 max-w-2xl leading-relaxed">
                  <strong className="text-blue-900">{brandTagline}</strong> — A bright, warm, and
                  joyful preschool campus in Vanasthalipuram where curiosity blooms through{" "}
                  <span className="text-sky-800 font-bold">Playgroup to 5th Standard</span> academics,
                  3D storytelling, art studio, music, and outdoor play.
                </p>

                <div className="flex flex-wrap gap-2">
                  {SCHOOL_INFO.programs.map((prog) => (
                    <span
                      key={prog}
                      className="rounded-full bg-white/80 border border-white px-3.5 py-1 text-xs font-extrabold text-blue-900 shadow-xs"
                    >
                      {prog}
                    </span>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => jumpTo("admissions")}
                    className="liquid-login-btn inline-flex items-center gap-2 rounded-2xl px-6 py-3 text-sm font-extrabold"
                  >
                    <CalendarHeart className="h-4 w-4" />
                    Enquire for Admission
                    <ArrowRight className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={onOpenLogin}
                    className="liquid-hero-chip inline-flex items-center gap-2 rounded-2xl px-5 py-3 text-sm font-extrabold text-blue-950 hover:bg-white transition"
                  >
                    <LogIn className="h-4 w-4 text-blue-700" />
                    Parent / Teacher Login
                  </button>
                </div>
              </motion.div>

              {/* Right Spatial Stage Preview Card */}
              <motion.div
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.65, delay: 0.1 }}
                className="lg:col-span-5 space-y-3"
              >
                <div className="liquid-hero-chip rounded-[2rem] p-4 space-y-3 relative overflow-hidden">
                  <div className="relative h-64 sm:h-72 rounded-[1.5rem] overflow-hidden shadow-md">
                    <img
                      src="/samples/classroom-learning.jpg"
                      alt={brandName}
                      className="h-full w-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-sky-950/60 via-transparent to-transparent" />
                    <div className="absolute top-3 left-3 flex items-center gap-2 rounded-full bg-white/90 px-3 py-1 shadow-xs">
                      <img src={brandLogo} alt={brandName} className="h-6 w-6 rounded-full object-cover" />
                      <span className="school-brand-font text-base text-blue-950">
                        {schoolProfile?.short_name || SCHOOL_INFO.shortName}
                      </span>
                    </div>
                    <div className="absolute bottom-3 left-3 right-3 rounded-2xl bg-white/85 backdrop-blur-md border border-white p-3">
                      <p className="text-[10px] font-extrabold uppercase tracking-wider text-sky-800">
                        Vanasthalipuram · Hyderabad
                      </p>
                      <p className="text-xs sm:text-sm font-extrabold text-slate-900">
                        Interactive 3D Spatial Campus Stage Ready · Phase 2 adds live 3D WebGL world
                      </p>
                    </div>
                  </div>
                </div>
              </motion.div>
            </div>

            {/* Floating Spatial Glass Highlights Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 mt-8">
              {HIGHLIGHT_CARDS.map((card) => {
                const Icon = card.icon;
                return (
                  <div
                    key={card.title}
                    className={`rounded-2xl bg-gradient-to-br ${card.tone} backdrop-blur-md border border-white/85 p-4 shadow-xs`}
                  >
                    <Icon className={`h-5 w-5 ${card.iconColor} mb-1.5`} />
                    <p className="text-sm font-extrabold text-slate-900">{card.title}</p>
                    <p className="text-xs text-slate-700 mt-0.5 leading-snug">{card.subtitle}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* ABOUT FOUNDATION SECTION */}
        <section id="about" className="scroll-mt-24">
          <div className="liquid-spatial-card rounded-[2rem] p-6 sm:p-8 flex flex-wrap items-center justify-between gap-6">
            <div className="max-w-2xl space-y-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 text-sky-900 px-3 py-0.5 text-[11px] font-extrabold">
                <Award className="h-3.5 w-3.5" /> About Our Preschool
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                Building Confident, Happy Lifelong Learners
              </h2>
              <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                At <strong className="text-blue-950">{brandName}</strong>, every child receives warm
                personal care, phonics &amp; numeracy readiness, sensory Montessori play, cultural values,
                and live digital parent connectivity.
              </p>
            </div>
            <button
              type="button"
              onClick={() => jumpTo("classes")}
              className="liquid-hero-chip rounded-2xl px-4 py-2.5 text-xs font-extrabold text-blue-950 hover:bg-white transition inline-flex items-center gap-1.5"
            >
              Explore Our Classes <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </section>

        {/* CLASSES SECTION ANCHOR */}
        <section id="classes" className="scroll-mt-24">
          <div className="liquid-spatial-card rounded-[2rem] p-6 sm:p-8 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-2xl font-extrabold text-slate-900">Classes &amp; Standards</h2>
                <p className="text-xs text-slate-600">
                  Playgroup, Nursery, LKG, UKG &amp; 1st – 5th Standard (interactive 3D tilt cards in Phase 3)
                </p>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {SCHOOL_INFO.programs.map((prog) => (
                <div
                  key={prog}
                  className="liquid-hero-chip rounded-2xl p-4 text-center hover:-translate-y-1 transition"
                >
                  <p className="font-extrabold text-sm text-blue-950">{prog}</p>
                  <p className="text-[11px] text-slate-600 mt-1">Activity + Guided Learning</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ACTIVITIES GALLERY PREVIEW SECTION */}
        <section id="activities" className="scroll-mt-24">
          <div className="liquid-spatial-card rounded-[2rem] p-6 sm:p-8 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
                  <Camera className="h-5 w-5 text-sky-600" />
                  School Activities &amp; 3D Moments
                </h2>
                <p className="text-xs text-slate-600">
                  Curated preschool creative scenes &amp; approved campus showcase ({showcase.length} highlights)
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenLogin}
                className="liquid-hero-chip rounded-xl px-3.5 py-1.5 text-xs font-extrabold text-blue-900"
              >
                Parents: View Child Gallery →
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {showcasePhotos.map((item) => (
                <div key={item.id} className="liquid-hero-chip rounded-2xl overflow-hidden">
                  <img
                    src={item.file_url}
                    alt={item.title}
                    className="h-40 w-full object-cover"
                  />
                  <div className="p-3">
                    <p className="text-[10px] font-extrabold uppercase text-sky-800">{item.category}</p>
                    <p className="text-xs font-extrabold text-slate-900 truncate">{item.title}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ADMISSIONS & CONTACT FOUNDATION */}
        <section id="admissions" className="scroll-mt-24">
          <div className="liquid-spatial-card rounded-[2rem] p-6 sm:p-8 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-2xl font-extrabold text-slate-900">
                Admissions Open for Academic Year 2026–27
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 mt-1">
                Submit a campus visit enquiry or explore fee plans — inline interactive enquiry form opens in Phase 3 or via Portal Login now.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenLogin}
              className="liquid-login-btn rounded-2xl px-5 py-2.5 text-xs sm:text-sm font-extrabold"
            >
              Book Visit / Portal Access →
            </button>
          </div>
        </section>

        <section id="contact" className="scroll-mt-24">
          <footer className="liquid-nav-pill rounded-[2rem] p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4 text-xs">
            <div className="flex items-center gap-3">
              <img src={brandLogo} alt={brandName} className="h-10 w-10 rounded-full object-cover border border-white shadow-xs" />
              <div>
                <p className="school-brand-font text-xl text-blue-950 leading-none">{brandName}</p>
                <p className="text-[11px] text-slate-600 flex items-center gap-1 mt-1">
                  <MapPin className="h-3.5 w-3.5 text-sky-600 shrink-0" />
                  {brandAddress}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              {brandPhones.map((ph) => (
                <a
                  key={ph}
                  href={`tel:${ph}`}
                  className="liquid-hero-chip inline-flex items-center gap-1 rounded-full px-3.5 py-1.5 font-bold text-slate-800"
                >
                  <Phone className="h-3.5 w-3.5 text-sky-600" /> +91 {ph}
                </a>
              ))}
              <a
                href={schoolProfile?.instagram_url || SCHOOL_INFO.instagramUrl}
                target="_blank"
                rel="noreferrer"
                className="liquid-hero-chip inline-flex items-center gap-1 rounded-full px-3.5 py-1.5 font-bold text-pink-700"
              >
                <Instagram className="h-3.5 w-3.5" /> {SCHOOL_INFO.instagramHandle}
              </a>
            </div>
          </footer>
        </section>
      </main>
    </div>
  );
};
