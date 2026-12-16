import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { LogIn, Menu, Sparkles, X } from "lucide-react";
import { SCHOOL_INFO } from "../constants/school";
import type { HomepageConfigItem, SchoolProfileInfo } from "../types";

export interface PublicNavLink {
  id: string;
  label: string;
}

export const PUBLIC_NAV_LINKS: PublicNavLink[] = [
  { id: "home", label: "Home" },
  { id: "about", label: "About Us" },
  { id: "classes", label: "Our Classes" },
  { id: "activities", label: "Activities" },
  { id: "gallery", label: "Gallery" },
  { id: "admissions", label: "Admissions" },
  { id: "contact", label: "Contact Us" },
];

interface PublicNavbarProps {
  schoolProfile: SchoolProfileInfo | null;
  homepageConfig?: HomepageConfigItem | null;
  onOpenLogin: () => void;
}

export const PublicNavbar: React.FC<PublicNavbarProps> = ({
  schoolProfile,
  homepageConfig,
  onOpenLogin,
}) => {
  const brandName = homepageConfig?.school_name || schoolProfile?.name || SCHOOL_INFO.name;
  const brandShort = homepageConfig?.short_name || schoolProfile?.short_name || SCHOOL_INFO.shortName;
  const brandLogo = homepageConfig?.logo_url || schoolProfile?.logo_url || SCHOOL_INFO.logoUrl;

  const [activeId, setActiveId] = useState("home");
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const sections = PUBLIC_NAV_LINKS.map((l) => document.getElementById(l.id)).filter(
      Boolean
    ) as HTMLElement[];
    if (sections.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (visible?.target?.id) {
          setActiveId(visible.target.id);
        }
      },
      { rootMargin: "-25% 0px -55% 0px", threshold: [0.1, 0.35, 0.7] }
    );

    sections.forEach((s) => observer.observe(s));
    return () => observer.disconnect();
  }, []);

  const scrollToSection = (id: string) => {
    setActiveId(id);
    setMobileOpen(false);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  return (
    <header className="sticky top-3 z-50 px-3 sm:px-6 pt-2">
      <div className="max-w-[1440px] mx-auto">
        <nav
          aria-label="Primary Homepage Navigation"
          className="liquid-nav-pill rounded-full px-3 sm:px-5 py-2 flex items-center justify-between gap-2"
        >
          {/* Left: Real School Crest Logo + School Name */}
          <button
            type="button"
            onClick={() => scrollToSection("home")}
            className="flex items-center gap-2.5 text-left group min-w-0 shrink"
          >
            <div className="logo-3d-medallion h-10 w-10 sm:h-11 sm:w-11 rounded-full p-0.5 shrink-0 overflow-hidden transition-transform group-hover:scale-105">
              <img
                src={brandLogo}
                alt={brandName}
                className="h-full w-full rounded-full object-cover"
              />
            </div>
            <div className="min-w-0">
              <span className="school-brand-font text-lg sm:text-xl xl:text-2xl text-blue-950 leading-none block truncate">
                {brandName}
              </span>
              <span className="hidden 2xl:inline-flex items-center gap-1 text-[10px] font-bold text-sky-800/80">
                <Sparkles className="h-2.5 w-2.5 text-amber-500" />
                {SCHOOL_INFO.programsSummary}
              </span>
            </div>
          </button>

          {/* Center: Floating Frosted Pill Links (Desktop) */}
          <div className="hidden xl:flex items-center gap-0.5 rounded-full bg-white/45 border border-white/80 p-1 shadow-inner">
            {PUBLIC_NAV_LINKS.map((item) => {
              const isActive = activeId === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => scrollToSection(item.id)}
                  className={`relative px-3 py-1.5 rounded-full text-xs font-extrabold whitespace-nowrap transition-colors ${
                    isActive ? "text-blue-950" : "text-slate-600 hover:text-blue-900"
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="nav-liquid-pill"
                      transition={{ type: "spring", stiffness: 380, damping: 32 }}
                      className="absolute inset-0 rounded-full bg-white shadow-[0_6px_16px_-6px_rgba(14,165,233,0.45)] border border-sky-100"
                    />
                  )}
                  <span className="relative z-10">{item.label}</span>
                </button>
              );
            })}
          </div>

          {/* Right: Prominent Liquid-Glass Login CTA + Hamburger */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenLogin}
              className="liquid-login-btn inline-flex items-center gap-1.5 rounded-full px-4 sm:px-5 py-2 text-xs sm:text-sm font-extrabold"
            >
              <LogIn className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              <span>Login</span>
            </button>

            <button
              type="button"
              aria-label="Toggle Menu"
              onClick={() => setMobileOpen((o) => !o)}
              className="xl:hidden rounded-full bg-white/75 backdrop-blur-md border border-white p-2 text-blue-950 shadow-xs hover:bg-white transition"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </nav>

        {/* Mobile & Tablet Liquid-Glass Animated Drawer */}
        <AnimatePresence>
          {mobileOpen && (
            <motion.div
              initial={{ opacity: 0, y: -12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.98 }}
              transition={{ duration: 0.22 }}
              className="xl:hidden mt-2.5 liquid-nav-pill rounded-3xl p-4 space-y-2.5 shadow-2xl"
            >
              <div className="flex items-center justify-between px-2 pb-1.5 border-b border-white/70">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-sky-800">
                  {brandShort} Campus Menu
                </span>
                <span className="text-[10px] font-bold text-slate-500">Playgroup – 5th Std</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {PUBLIC_NAV_LINKS.map((item) => {
                  const isActive = activeId === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => scrollToSection(item.id)}
                      className={`rounded-2xl px-3.5 py-2.5 text-left text-xs font-extrabold transition ${
                        isActive
                          ? "bg-white text-blue-950 shadow-sm border border-sky-100"
                          : "text-slate-700 hover:bg-white/65"
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onOpenLogin();
                }}
                className="w-full liquid-login-btn rounded-2xl py-2.5 text-xs font-extrabold inline-flex items-center justify-center gap-2 mt-1"
              >
                <LogIn className="h-4 w-4" />
                Parent / Teacher / Admin Login
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </header>
  );
};
