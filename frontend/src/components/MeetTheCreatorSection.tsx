import React, { useState } from "react";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Boxes,
  CheckCircle2,
  Cloud,
  Code2,
  Container,
  Cpu,
  ExternalLink,
  GitBranch,
  Globe,
  Layers,
  Lightbulb,
  Linkedin,
  Mail,
  Monitor,
  Network,
  Phone,
  Rocket,
  Send,
  Server,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Tablet,
  Terminal,
  Wrench,
  Workflow,
  X,
} from "lucide-react";
import { apiRequest } from "../api/client";
import type { CreatorProfileItem } from "../types";
import { CreatorUniverse3D } from "./CreatorUniverse3D";

interface MeetTheCreatorSectionProps {
  profile: CreatorProfileItem | null;
}

const WORKFLOW_STAGES = [
  {
    step: "01",
    label: "IDEATE",
    title: "01 – IDEATE",
    desc: "Understand the problem, identify requirements, explore possibilities and develop the right solution.",
    icon: Lightbulb,
    glow: "from-sky-400 to-cyan-400",
  },
  {
    step: "02",
    label: "DESIGN",
    title: "02 – DESIGN",
    desc: "Plan the architecture, user experience, application structure and technology stack.",
    icon: Layers,
    glow: "from-cyan-400 to-blue-500",
  },
  {
    step: "03",
    label: "DEVELOP",
    title: "03 – DEVELOP",
    desc: "Build responsive applications, integrate APIs and databases, and implement functional features.",
    icon: Code2,
    glow: "from-blue-500 to-indigo-500",
  },
  {
    step: "04",
    label: "AUTOMATE",
    title: "04 – AUTOMATE",
    desc: "Use DevOps practices, CI/CD pipelines, containers and infrastructure automation to improve delivery.",
    icon: Workflow,
    glow: "from-indigo-500 to-violet-500",
  },
  {
    step: "05",
    label: "DEPLOY",
    title: "05 – DEPLOY",
    desc: "Deploy applications to cloud infrastructure with attention to scalability, reliability, security and performance.",
    icon: Rocket,
    glow: "from-violet-500 to-fuchsia-500",
  },
];

const WHY_WORK_WITH_ME = [
  {
    title: "Creative Thinking",
    desc: "I look beyond conventional approaches to discover better ways to solve problems.",
    icon: Sparkles,
    accent: "text-sky-300",
  },
  {
    title: "Problem Solving",
    desc: "I focus on understanding the root cause and building practical, reliable solutions.",
    icon: Wrench,
    accent: "text-cyan-300",
  },
  {
    title: "Technology & Automation",
    desc: "I use modern tools and engineering practices to make applications more efficient and scalable.",
    icon: Cpu,
    accent: "text-violet-300",
  },
  {
    title: "End-to-End Execution",
    desc: "From the initial idea to implementation and deployment, I focus on delivering a complete solution.",
    icon: Rocket,
    accent: "text-indigo-300",
  },
];

const SKILL_ICON_BY_NAME: Record<string, React.ComponentType<{ className?: string }>> = {
  Docker: Container,
  Kubernetes: Boxes,
  Jenkins: Workflow,
  "CI/CD Pipelines": GitBranch,
  "Git & GitHub": GitBranch,
  AWS: Cloud,
  Linux: Terminal,
  "Cloud Infrastructure": Cloud,
  "Server Management": Server,
  Terraform: Layers,
  "Infrastructure Automation": Network,
  "Application Architecture": Cpu,
  "API Integration": Network,
  "Database Integration": Server,
  "Deployment & Hosting": Globe,
  "Performance Optimization": Sparkles,
};

export const MeetTheCreatorSection: React.FC<MeetTheCreatorSectionProps> = ({ profile }) => {
  const [activeStage, setActiveStage] = useState(0);
  const [activeSkillCategory, setActiveSkillCategory] = useState<string>("ALL");
  const [activeDevice, setActiveDevice] = useState<"desktop" | "tablet" | "mobile">("desktop");
  const [activeModule, setActiveModule] = useState("Student Management");
  const [showInquiryModal, setShowInquiryModal] = useState(false);

  const [inqName, setInqName] = useState("");
  const [inqContact, setInqContact] = useState("");
  const [inqEmail, setInqEmail] = useState("");
  const [inqIdea, setInqIdea] = useState("");
  const [inqBusy, setInqBusy] = useState(false);
  const [inqSuccess, setInqSuccess] = useState("");
  const [inqError, setInqError] = useState("");

  if (!profile || !profile.is_visible) return null;

  const letters = profile.full_name.split("");
  const introParagraphs = profile.introduction
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  const visibleSkillGroups =
    activeSkillCategory === "ALL"
      ? profile.skill_groups
      : profile.skill_groups.filter((g) => g.category === activeSkillCategory);

  const hasVerifiedContact = Boolean(
    profile.contact_email || profile.contact_phone || profile.github_url || profile.linkedin_url
  );

  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleSubmitCreatorInquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    setInqError("");
    setInqSuccess("");
    if (inqName.trim().length < 2 || inqIdea.trim().length < 6) {
      setInqError("Please enter your name and a short summary of your project idea.");
      return;
    }
    setInqBusy(true);
    try {
      await apiRequest("/enquiries", {
        method: "POST",
        body: JSON.stringify({
          child_name: `${inqName.trim()} [Creator Project Inquiry]`,
          date_of_birth: "2023-06-01",
          program_level: "Project Inquiry",
          parent_name: inqName.trim(),
          parent_phone: inqContact.trim() || "Not provided",
          parent_email: inqEmail.trim() || "notprovided@creator.local",
          notes: `[Meet the Creator Inquiry for ${profile.full_name}] Idea: ${inqIdea.trim()}`,
        }),
      });
      setInqSuccess(
        `Thank you, ${inqName.trim()}! Your project collaboration note has been recorded.`
      );
      setInqName("");
      setInqContact("");
      setInqEmail("");
      setInqIdea("");
    } catch (err) {
      setInqError(err instanceof Error ? err.message : "Could not send project inquiry");
    } finally {
      setInqBusy(false);
    }
  };

  return (
    <section
      id="creator"
      className="creator-universe-stage scroll-mt-20 border-t border-cyan-400/25 overflow-hidden"
    >
      {/* Animated Digital Universe Three.js + Circuit Pattern Layer */}
      <CreatorUniverse3D />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 creator-circuit-grid opacity-50"
      />

      <div className="relative z-10 max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24 space-y-20">
        {/* ============================================================
            5. HERO SECTION – SIGNATURE 3D IDENTITY (Two Columns)
           ============================================================ */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          {/* Left Side: 3D Metallic Typography + Story + 3 Liquid Glass CTAs */}
          <div className="lg:col-span-7 space-y-5">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="inline-flex items-center gap-2 rounded-full bg-sky-500/15 border border-sky-400/40 px-4 py-1.5 text-[11px] font-extrabold tracking-widest uppercase text-cyan-300"
            >
              <Terminal className="h-3.5 w-3.5 text-cyan-400" />
              Meet the Creator · {profile.professional_title}
            </motion.div>

            {/* Letter-by-letter Metallic 3D Title */}
            <h2
              aria-label={profile.full_name}
              className="text-4xl sm:text-5xl xl:text-6xl font-black tracking-tight leading-none flex flex-wrap"
            >
              {letters.map((ch, idx) => (
                <motion.span
                  key={`${ch}-${idx}`}
                  initial={{ opacity: 0, y: 20, rotateX: -35 }}
                  whileInView={{ opacity: 1, y: 0, rotateX: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.4, delay: Math.min(0.6, idx * 0.025) }}
                  className={`creator-metallic-text inline-block ${ch === " " ? "w-3 sm:w-4" : ""}`}
                >
                  {ch}
                </motion.span>
              ))}
            </h2>

            <p className="text-xl sm:text-3xl font-extrabold text-white leading-snug">
              &ldquo;{profile.main_headline}&rdquo;
            </p>

            <div className="space-y-1">
              <p className="text-xs sm:text-sm font-bold text-cyan-300 tracking-wide">
                {profile.sub_tagline}
              </p>
              <p className="text-xs text-violet-200/85 italic">{profile.tagline}</p>
            </div>

            <div className="creator-glass-card rounded-3xl p-5 space-y-2.5 text-xs sm:text-sm text-slate-200/95 leading-relaxed">
              {introParagraphs.map((para, i) => (
                <p key={i}>{para}</p>
              ))}
            </div>

            {/* 3 Signature Liquid Glass CTAs */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => setShowInquiryModal(true)}
                className="creator-liquid-btn inline-flex items-center gap-2 rounded-2xl px-5 py-3 text-xs sm:text-sm font-extrabold"
              >
                <Sparkles className="h-4 w-4 text-cyan-300" />
                Let&apos;s Build Your Idea
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => scrollTo("creator-project")}
                className="creator-glass-card inline-flex items-center gap-2 rounded-2xl px-5 py-3 text-xs sm:text-sm font-extrabold text-slate-100 hover:text-cyan-300"
              >
                <Monitor className="h-4 w-4 text-sky-400" />
                Explore My Work
              </button>
              <button
                type="button"
                onClick={() => scrollTo("creator-connect")}
                className="creator-glass-card inline-flex items-center gap-2 rounded-2xl px-5 py-3 text-xs sm:text-sm font-extrabold text-slate-100 hover:text-violet-300"
              >
                <Network className="h-4 w-4 text-violet-400" />
                Connect With Me
              </button>
            </div>
          </div>

          {/* Right Side: Illuminated Glass Portrait Frame + Floating DevOps Nodes */}
          <div className="lg:col-span-5 flex flex-col items-center justify-center relative">
            <motion.div
              initial={{ opacity: 0, scale: 0.92 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true }}
              transition={{ duration: 0.65 }}
              className="relative w-full max-w-[390px]"
            >
              {/* Electric Blue & Neon Violet Halo behind Frame */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -inset-4 rounded-[2.8rem] bg-gradient-to-tr from-sky-500/35 via-cyan-400/20 to-violet-500/40 blur-2xl"
              />

              {/* Floating Organic Glass Portrait Bezel */}
              <div className="animate-float-slow relative creator-glass-card rounded-[2.4rem] p-3.5 shadow-[0_28px_64px_-16px_rgba(56,189,248,0.45)]">
                <div className="relative aspect-[4/5] w-full rounded-[1.9rem] overflow-hidden bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 border border-cyan-300/30 flex items-center justify-center">
                  {profile.photo_url ? (
                    <img
                      src={profile.photo_url}
                      alt={profile.full_name}
                      className="h-full w-full object-cover object-top"
                    />
                  ) : (
                    <div className="p-8 text-center space-y-4">
                      <div className="mx-auto h-28 w-28 rounded-full bg-gradient-to-br from-sky-500/30 via-cyan-400/20 to-violet-600/35 border-2 border-cyan-300/60 flex items-center justify-center shadow-[0_0_40px_rgba(56,189,248,0.4)]">
                        <span className="text-4xl font-black creator-metallic-text">RC</span>
                      </div>
                      <div className="space-y-1">
                        <p className="text-sm font-extrabold text-white">{profile.full_name}</p>
                        <p className="text-[11px] text-cyan-300 font-semibold">
                          DevOps Engineer &amp; Cloud Architect
                        </p>
                        <p className="text-[11px] text-slate-400 leading-relaxed pt-1">
                          Profile photograph slot ready — upload &amp; crop portrait via{" "}
                          <span className="text-sky-300 font-semibold">
                            Admin → Homepage CMS → Meet the Creator
                          </span>
                          .
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Subtle specular edge reflection ONLY around perimeter (never over face) */}
                  <div className="pointer-events-none absolute inset-0 rounded-[1.9rem] ring-1 ring-inset ring-white/25" />
                </div>

                {/* Portrait Footer Identity Plate */}
                <div className="mt-3 px-2 py-1 flex items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-black tracking-wide text-white">{profile.full_name}</p>
                    <p className="text-[10px] font-bold text-cyan-300">IDEA → AUTOMATE → DEPLOY</p>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 border border-emerald-400/40 px-2.5 py-0.5 text-[10px] font-bold text-emerald-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    Cloud Ready
                  </span>
                </div>
              </div>

              {/* Signature Technology Floating Chips */}
              <div className="hidden sm:flex creator-glass-card rounded-2xl px-3.5 py-2 items-center gap-2 absolute -top-4 -left-6">
                <Container className="h-4 w-4 text-sky-400" />
                <span className="text-[11px] font-extrabold text-white">Docker &amp; K8s</span>
              </div>
              <div className="hidden sm:flex creator-glass-card rounded-2xl px-3.5 py-2 items-center gap-2 absolute top-14 -right-7">
                <Cloud className="h-4 w-4 text-cyan-300" />
                <span className="text-[11px] font-extrabold text-white">AWS Cloud</span>
              </div>
              <div className="hidden sm:flex creator-glass-card rounded-2xl px-3.5 py-2 items-center gap-2 absolute -bottom-3 -left-5">
                <Workflow className="h-4 w-4 text-violet-400" />
                <span className="text-[11px] font-extrabold text-white">Jenkins CI/CD</span>
              </div>
            </motion.div>
          </div>
        </div>

        {/* ============================================================
            6. DEVELOPMENT PHILOSOPHY – IDEA TO DEPLOYMENT
           ============================================================ */}
        <div className="space-y-8">
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-violet-500/20 border border-violet-400/40 px-4 py-1 text-[11px] font-extrabold uppercase tracking-wider text-violet-200">
              My Development Philosophy
            </span>
            <h3 className="text-2xl sm:text-4xl font-black creator-metallic-text">
              IDEA → DESIGN → DEVELOP → AUTOMATE → DEPLOY
            </h3>
          </div>

          <div className="relative">
            {/* Animated Progress Rail (Desktop) */}
            <div className="hidden lg:block absolute top-14 left-[8%] right-[8%] h-0.5 bg-slate-800 overflow-hidden rounded-full">
              <div
                style={{ width: `${((activeStage + 1) / WORKFLOW_STAGES.length) * 100}%` }}
                className="h-full bg-gradient-to-r from-sky-400 via-cyan-400 to-violet-500 transition-all duration-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 relative z-10">
              {WORKFLOW_STAGES.map((st, idx) => {
                const Icon = st.icon;
                const isActive = activeStage === idx;
                return (
                  <button
                    key={st.step}
                    type="button"
                    onClick={() => setActiveStage(idx)}
                    onMouseEnter={() => setActiveStage(idx)}
                    className={`text-left creator-glass-card rounded-3xl p-5 space-y-3 transition ${
                      isActive ? "ring-2 ring-cyan-400/70 bg-slate-900/80" : ""
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div
                        className={`h-11 w-11 rounded-2xl bg-gradient-to-br ${st.glow} text-slate-950 flex items-center justify-center shadow-lg`}
                      >
                        <Icon className="h-5 w-5" />
                      </div>
                      <span className="font-mono text-xs font-black text-cyan-300">{st.step}</span>
                    </div>
                    <h4 className="text-sm font-black tracking-wide text-white">{st.title}</h4>
                    <p className="text-xs text-slate-300 leading-relaxed">{st.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* ============================================================
            7 & 10. TECHNICAL SKILLS SHOWCASE + SIGNATURE DEVOPS PIPELINE VISUAL
           ============================================================ */}
        <div className="space-y-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-1.5">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-500/20 border border-sky-400/40 px-3.5 py-1 text-[11px] font-extrabold uppercase text-sky-300">
                Engineering Stack
              </span>
              <h3 className="text-2xl sm:text-4xl font-black creator-metallic-text">
                Technical Skills &amp; Infrastructure Craft
              </h3>
            </div>

            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setActiveSkillCategory("ALL")}
                className={`rounded-full px-3.5 py-1.5 text-xs font-extrabold border transition ${
                  activeSkillCategory === "ALL"
                    ? "bg-sky-500 text-slate-950 border-sky-400"
                    : "bg-slate-900/70 text-slate-300 border-slate-700 hover:border-sky-400"
                }`}
              >
                All Domains
              </button>
              {profile.skill_groups.map((grp) => (
                <button
                  key={grp.category}
                  type="button"
                  onClick={() => setActiveSkillCategory(grp.category)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-extrabold border transition ${
                    activeSkillCategory === grp.category
                      ? "bg-sky-500 text-slate-950 border-sky-400"
                      : "bg-slate-900/70 text-slate-300 border-slate-700 hover:border-sky-400"
                  }`}
                >
                  {grp.category}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-8 space-y-6">
              {visibleSkillGroups.map((group) => (
                <div key={group.category} className="space-y-3">
                  <h4 className="text-sm font-extrabold uppercase tracking-wider text-cyan-300">
                    {group.category}
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                    {group.skills.map((sk) => {
                      const Icon = SKILL_ICON_BY_NAME[sk.name] || Cpu;
                      return (
                        <div
                          key={sk.name}
                          className="creator-glass-card rounded-2xl p-4 space-y-2"
                        >
                          <div className="flex items-center gap-2.5">
                            <div className="h-8 w-8 rounded-xl bg-sky-500/20 border border-sky-400/40 text-cyan-300 flex items-center justify-center shrink-0">
                              <Icon className="h-4 w-4" />
                            </div>
                            <span className="text-xs sm:text-sm font-extrabold text-white">
                              {sk.name}
                            </span>
                          </div>
                          {sk.description && (
                            <p className="text-[11px] text-slate-300 leading-relaxed">
                              {sk.description}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            {/* Section 10: Signature DevOps Terminal & Cloud Pipeline Architecture */}
            <div className="lg:col-span-4 creator-glass-card rounded-3xl p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-700/70 pb-3">
                <div className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                </div>
                <span className="font-mono text-[10px] text-cyan-300">
                  devops-pipeline · Jenkinsfile
                </span>
              </div>

              <pre className="font-mono text-[11px] text-slate-200 leading-relaxed overflow-x-auto">
{`stage('Build & Verify') {
  sh 'ruff check app && pytest -v'
  sh 'docker build -t backend .'
  sh 'trivy image --severity HIGH'
}
stage('Deploy AWS EC2') {
  sh 'docker compose up -d --build'
}`}
              </pre>

              <div className="space-y-2 pt-1">
                {[
                  { label: "Containers", value: "Docker Multi-Stage + PostgreSQL", icon: Container },
                  { label: "CI/CD + Scan", value: "Jenkins + Pytest + Trivy", icon: ShieldCheck },
                  { label: "Cloud Routing", value: "AWS EC2 + Caddy Auto-TLS", icon: Cloud },
                ].map((row) => {
                  const Icon = row.icon;
                  return (
                    <div
                      key={row.label}
                      className="rounded-2xl bg-slate-950/60 border border-slate-700/60 px-3 py-2 flex items-center justify-between gap-2 text-[11px]"
                    >
                      <span className="inline-flex items-center gap-1.5 font-bold text-cyan-300">
                        <Icon className="h-3.5 w-3.5" /> {row.label}
                      </span>
                      <span className="text-slate-300 font-semibold text-right">{row.value}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* ============================================================
            8. FEATURED PROJECT – SMART SCHOOL MANAGEMENT PLATFORM
           ============================================================ */}
        <div id="creator-project" className="scroll-mt-24 creator-glass-card rounded-[2.4rem] p-6 sm:p-10 space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-6 space-y-4">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-cyan-500/20 border border-cyan-400/40 px-3.5 py-1 text-[11px] font-extrabold uppercase text-cyan-300">
                Featured Production Platform
              </span>
              <h3 className="text-2xl sm:text-4xl font-black creator-metallic-text">
                {profile.project_title}
              </h3>
              <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                {profile.project_description}
              </p>

              <div className="space-y-2">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-violet-300">
                  Interactive Module Explorer ({profile.project_modules.length} Core Modules)
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {profile.project_modules.map((mod) => (
                    <button
                      key={mod}
                      type="button"
                      onClick={() => setActiveModule(mod)}
                      className={`rounded-xl px-3 py-1.5 text-xs font-bold border transition ${
                        activeModule === mod
                          ? "bg-gradient-to-r from-sky-400 to-violet-500 text-slate-950 border-white/60 shadow-md"
                          : "bg-slate-900/70 text-slate-200 border-slate-700 hover:border-cyan-400"
                      }`}
                    >
                      {mod}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl bg-slate-950/60 border border-cyan-400/30 p-3.5 text-xs text-slate-200">
                <span className="font-extrabold text-cyan-300">Selected Module: {activeModule}</span>
                <p className="text-slate-300 mt-1">
                  Engineered with FastAPI REST APIs, PostgreSQL + Alembic schema migrations, role-based JWT
                  authorization, React + TypeScript Spatial UI, and automated Jenkins + Docker deployment.
                </p>
              </div>
            </div>

            {/* Responsive Device Mockup showcasing live app asset */}
            <div className="lg:col-span-6 space-y-3">
              <div className="flex items-center justify-end gap-1.5">
                {(
                  [
                    { id: "desktop", icon: Monitor, label: "Desktop" },
                    { id: "tablet", icon: Tablet, label: "Tablet" },
                    { id: "mobile", icon: Smartphone, label: "Mobile" },
                  ] as const
                ).map((dev) => {
                  const Icon = dev.icon;
                  return (
                    <button
                      key={dev.id}
                      type="button"
                      onClick={() => setActiveDevice(dev.id)}
                      className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1 text-[11px] font-bold border transition ${
                        activeDevice === dev.id
                          ? "bg-sky-500 text-slate-950 border-sky-300"
                          : "bg-slate-900/70 text-slate-300 border-slate-700"
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" /> {dev.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex justify-center">
                <div
                  className={`rounded-3xl bg-slate-950/90 border border-cyan-400/40 shadow-[0_24px_56px_-14px_rgba(56,189,248,0.4)] overflow-hidden transition-all duration-300 ${
                    activeDevice === "desktop"
                      ? "w-full"
                      : activeDevice === "tablet"
                      ? "w-4/5"
                      : "w-64"
                  }`}
                >
                  <div className="flex items-center justify-between px-4 py-2 bg-slate-900 border-b border-slate-800 text-[10px] font-mono text-slate-400">
                    <span>edu-vedha · {activeModule}</span>
                    <span>HTTPS · Docker Stack</span>
                  </div>
                  <div className="relative h-64 sm:h-72 overflow-hidden">
                    <img
                      src="/edu-vedha-bg.jpg"
                      alt="Smart School Management Platform Campus View"
                      className="h-full w-full object-cover opacity-90"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/30 to-transparent" />
                    <div className="absolute top-3 left-3 flex items-center gap-2 rounded-full bg-white/90 px-3 py-1">
                      <img src="/edu-vedha-logo.png" alt="Edu Vedha" className="h-5 w-5 rounded-full object-cover" />
                      <span className="school-brand-font text-sm text-blue-950">Edu Vedha</span>
                    </div>
                    <div className="absolute bottom-4 left-4 right-4 creator-glass-card rounded-2xl p-3.5">
                      <p className="text-[10px] font-extrabold uppercase text-cyan-300">
                        Live Production Module · {activeModule}
                      </p>
                      <p className="text-xs font-bold text-white mt-0.5">
                        FastAPI + React + PostgreSQL + Docker + Jenkins CI/CD
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ============================================================
            9. WHY WORK WITH ME? (4 Animated Cards)
           ============================================================ */}
        <div className="space-y-6">
          <div className="text-center space-y-2">
            <h3 className="text-2xl sm:text-4xl font-black creator-metallic-text">
              Why Work With Me?
            </h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {WHY_WORK_WITH_ME.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="creator-glass-card rounded-3xl p-6 space-y-3">
                  <div className="h-11 w-11 rounded-2xl bg-slate-900/80 border border-cyan-400/40 flex items-center justify-center">
                    <Icon className={`h-5 w-5 ${item.accent}`} />
                  </div>
                  <h4 className="text-base font-extrabold text-white">{item.title}</h4>
                  <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>

        {/* ============================================================
            11 & 15. CONTACT & COLLABORATION + SIGNATURE STATEMENT
           ============================================================ */}
        <div
          id="creator-connect"
          className="scroll-mt-24 creator-glass-card rounded-[2.4rem] p-7 sm:p-12 text-center space-y-6"
        >
          <span className="inline-flex items-center gap-1.5 rounded-full bg-cyan-500/20 border border-cyan-400/40 px-4 py-1 text-[11px] font-extrabold uppercase text-cyan-300">
            Let&apos;s Collaborate
          </span>
          <h3 className="text-2xl sm:text-4xl font-black creator-metallic-text max-w-3xl mx-auto">
            Have an Idea? Let&apos;s Build Something Extraordinary.
          </h3>
          <p className="text-xs sm:text-base text-slate-300 max-w-2xl mx-auto leading-relaxed">
            Whether you have an application idea, need a modern digital platform, or want to automate
            your infrastructure, let&apos;s turn your vision into reality.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => setShowInquiryModal(true)}
              className="creator-liquid-btn inline-flex items-center gap-2 rounded-2xl px-6 py-3 text-sm font-extrabold"
            >
              <Send className="h-4 w-4 text-cyan-300" />
              Let&apos;s Discuss Your Project
            </button>
            {profile.github_url && (
              <a
                href={profile.github_url}
                target="_blank"
                rel="noreferrer"
                className="creator-glass-card inline-flex items-center gap-2 rounded-2xl px-5 py-3 text-sm font-bold text-white hover:text-cyan-300"
              >
                <GitBranch className="h-4 w-4 text-sky-400" />
                Connect on GitHub
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
            <button
              type="button"
              onClick={() => scrollTo("creator-project")}
              className="creator-glass-card inline-flex items-center gap-2 rounded-2xl px-5 py-3 text-sm font-bold text-white hover:text-violet-300"
            >
              <Monitor className="h-4 w-4 text-violet-400" />
              Explore My Work
            </button>
          </div>

          {hasVerifiedContact ? (
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2 text-xs">
              {profile.contact_email && (
                <a
                  href={`mailto:${profile.contact_email}`}
                  className="rounded-full bg-slate-900/80 border border-slate-700 px-4 py-1.5 text-cyan-300 font-bold inline-flex items-center gap-1.5 hover:border-cyan-400"
                >
                  <Mail className="h-3.5 w-3.5" /> {profile.contact_email}
                </a>
              )}
              {profile.contact_phone && (
                <a
                  href={`tel:${profile.contact_phone}`}
                  className="rounded-full bg-slate-900/80 border border-slate-700 px-4 py-1.5 text-cyan-300 font-bold inline-flex items-center gap-1.5 hover:border-cyan-400"
                >
                  <Phone className="h-3.5 w-3.5" /> {profile.contact_phone}
                </a>
              )}
              {profile.linkedin_url && (
                <a
                  href={profile.linkedin_url}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-full bg-slate-900/80 border border-slate-700 px-4 py-1.5 text-sky-300 font-bold inline-flex items-center gap-1.5 hover:border-sky-400"
                >
                  <Linkedin className="h-3.5 w-3.5" /> LinkedIn <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
          ) : (
            <p className="text-[11px] text-slate-400">
              Use &ldquo;Let&apos;s Discuss Your Project&rdquo; above, or configure direct email / phone /
              GitHub / LinkedIn links from Admin → Homepage CMS → Meet the Creator.
            </p>
          )}

          <div className="pt-5 border-t border-slate-700/60">
            <p className="text-sm sm:text-lg font-extrabold creator-metallic-text">
              &ldquo;{profile.signature_statement}&rdquo;
            </p>
            <p className="text-[11px] text-slate-400 mt-1">
              — {profile.full_name} · {profile.professional_title}
            </p>
          </div>
        </div>
      </div>

      {/* Project Discussion Modal */}
      {showInquiryModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4"
          onClick={() => setShowInquiryModal(false)}
        >
          <form
            onSubmit={handleSubmitCreatorInquiry}
            onClick={(e) => e.stopPropagation()}
            className="creator-glass-card rounded-3xl max-w-lg w-full p-6 space-y-4 bg-slate-950/95 border border-cyan-400/40"
          >
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-base font-black text-white">
                  Discuss Your Project with {profile.full_name}
                </h4>
                <p className="text-xs text-cyan-300">
                  Full-Stack Applications · Cloud Infrastructure · CI/CD Automation
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowInquiryModal(false)}
                className="rounded-full p-1 text-slate-400 hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {inqError && (
              <div className="rounded-xl bg-rose-500/20 border border-rose-400/40 px-3 py-2 text-xs font-bold text-rose-200">
                {inqError}
              </div>
            )}
            {inqSuccess && (
              <div className="rounded-xl bg-emerald-500/20 border border-emerald-400/40 px-3 py-2 text-xs font-bold text-emerald-200 flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{inqSuccess}</span>
              </div>
            )}

            <div className="space-y-3 text-xs">
              <input
                required
                placeholder="Your Full Name *"
                value={inqName}
                onChange={(e) => setInqName(e.target.value)}
                className="w-full rounded-2xl bg-slate-900/90 border border-slate-700 px-3.5 py-2.5 text-white placeholder:text-slate-400 focus:outline-none focus:border-cyan-400"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  placeholder="Phone / WhatsApp (optional)"
                  value={inqContact}
                  onChange={(e) => setInqContact(e.target.value)}
                  className="w-full rounded-2xl bg-slate-900/90 border border-slate-700 px-3.5 py-2.5 text-white placeholder:text-slate-400 focus:outline-none focus:border-cyan-400"
                />
                <input
                  type="email"
                  placeholder="Email Address (optional)"
                  value={inqEmail}
                  onChange={(e) => setInqEmail(e.target.value)}
                  className="w-full rounded-2xl bg-slate-900/90 border border-slate-700 px-3.5 py-2.5 text-white placeholder:text-slate-400 focus:outline-none focus:border-cyan-400"
                />
              </div>
              <textarea
                required
                rows={4}
                placeholder="Describe your application idea, cloud setup, or DevOps goals *"
                value={inqIdea}
                onChange={(e) => setInqIdea(e.target.value)}
                className="w-full rounded-2xl bg-slate-900/90 border border-slate-700 px-3.5 py-2.5 text-white placeholder:text-slate-400 focus:outline-none focus:border-cyan-400"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowInquiryModal(false)}
                className="rounded-xl border border-slate-700 px-4 py-2 text-xs font-bold text-slate-300"
              >
                Close
              </button>
              <button
                type="submit"
                disabled={inqBusy}
                className="creator-liquid-btn rounded-xl px-5 py-2 text-xs font-extrabold disabled:opacity-50"
              >
                {inqBusy ? "Sending..." : "Submit Project Inquiry"}
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
};
