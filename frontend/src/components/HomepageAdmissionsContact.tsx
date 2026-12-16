import React, { useEffect, useState } from "react";
import {
  ArrowRight,
  CalendarHeart,
  CheckCircle2,
  Clock,
  ExternalLink,
  Instagram,
  LogIn,
  Mail,
  MapPin,
  Phone,
  Send,
  Sparkles,
  Star,
} from "lucide-react";
import { apiRequest } from "../api/client";
import { PUBLIC_NAV_LINKS } from "./PublicNavbar";
import { SCHOOL_INFO } from "../constants/school";
import type { HomepageConfigItem, PublicClassroomCard } from "../types";
import { validateTenDigitPhone } from "../utils/validation";
import { TiltGlassCard } from "./TiltGlassCard";

interface HomepageAdmissionsContactProps {
  config: HomepageConfigItem | null;
  classes: PublicClassroomCard[];
  preselectedProgram: string;
  enquiryTriggerCount: number;
  creatorVisible?: boolean;
  onOpenLogin: () => void;
}

export const HomepageAdmissionsContact: React.FC<HomepageAdmissionsContactProps> = ({
  config,
  classes,
  preselectedProgram,
  enquiryTriggerCount,
  creatorVisible = false,
  onOpenLogin,
}) => {
  const brandName = config?.school_name || SCHOOL_INFO.name;
  const brandLogo = config?.logo_url || SCHOOL_INFO.logoUrl;
  const brandTagline = config?.tagline || SCHOOL_INFO.tagline;
  const brandAddress = config?.address || SCHOOL_INFO.address;
  const brandPhones = config?.phones || SCHOOL_INFO.phones;
  const brandEmail = config?.contact_email || "admissions@eduvedha.edu";
  const brandTimings = config?.school_timings || "Mon – Sat · 8:45 AM – 3:30 PM";
  const mapUrl =
    config?.map_embed_url ||
    "https://www.google.com/maps?q=Edu+Vedha+International+Play+School+Vanasthalipuram+Hyderabad&output=embed";

  const [showEnquiryForm, setShowEnquiryForm] = useState(true);
  const [enquirySuccess, setEnquirySuccess] = useState("");
  const [enquiryError, setEnquiryError] = useState("");
  const [submittingEnquiry, setSubmittingEnquiry] = useState(false);

  const [form, setForm] = useState({
    child_name: "",
    date_of_birth: "2023-06-01",
    program_level: preselectedProgram || "Nursery",
    parent_name: "",
    parent_phone: "",
    parent_email: "",
    preferred_visit_date: "2026-12-22",
    notes: "",
  });

  useEffect(() => {
    if (enquiryTriggerCount > 0) {
      setShowEnquiryForm(true);
      setForm((prev) => ({ ...prev, program_level: preselectedProgram || prev.program_level }));
    }
  }, [preselectedProgram, enquiryTriggerCount]);

  // Separate quick contact message form (persisted cleanly into admissions/enquiry desk)
  const [contactForm, setContactForm] = useState({
    parent_name: "",
    parent_phone: "",
    parent_email: "",
    message: "",
  });
  const [contactSuccess, setContactSuccess] = useState("");
  const [contactError, setContactError] = useState("");
  const [submittingContact, setSubmittingContact] = useState(false);

  const handleEnquirySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setEnquiryError("");
    setEnquirySuccess("");
    const phoneDigits = form.parent_phone.replace(/\D/g, "");
    const phoneErr = validateTenDigitPhone(phoneDigits);
    if (phoneErr) {
      setEnquiryError(phoneErr);
      return;
    }
    setSubmittingEnquiry(true);
    try {
      await apiRequest("/enquiries", {
        method: "POST",
        body: JSON.stringify({
          ...form,
          parent_phone: `+91-${phoneDigits}`,
        }),
      });
      setEnquirySuccess(
        `Thank you! Your admission enquiry for ${form.child_name} (${form.program_level}) has been submitted to ${brandName}.`
      );
      setForm({
        child_name: "",
        date_of_birth: "2023-06-01",
        program_level: "Nursery",
        parent_name: "",
        parent_phone: "",
        parent_email: "",
        preferred_visit_date: "2026-12-22",
        notes: "",
      });
    } catch (err) {
      setEnquiryError(err instanceof Error ? err.message : "Unable to submit admission enquiry");
    } finally {
      setSubmittingEnquiry(false);
    }
  };

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setContactError("");
    setContactSuccess("");
    const phoneDigits = contactForm.parent_phone.replace(/\D/g, "");
    const phoneErr = validateTenDigitPhone(phoneDigits);
    if (phoneErr) {
      setContactError(phoneErr);
      return;
    }
    if (contactForm.message.trim().length < 5) {
      setContactError("Please enter a brief question or message for our school office.");
      return;
    }
    setSubmittingContact(true);
    try {
      await apiRequest("/enquiries", {
        method: "POST",
        body: JSON.stringify({
          child_name: `${contactForm.parent_name.trim()} (Callback)`,
          date_of_birth: "2023-06-01",
          program_level: "General Enquiry",
          parent_name: contactForm.parent_name.trim(),
          parent_phone: `+91-${phoneDigits}`,
          parent_email: contactForm.parent_email.trim(),
          notes: `Contact Form Message: ${contactForm.message.trim()}`,
        }),
      });
      setContactSuccess("Message sent! Our school coordinator will contact you shortly.");
      setContactForm({ parent_name: "", parent_phone: "", parent_email: "", message: "" });
    } catch (err) {
      setContactError(err instanceof Error ? err.message : "Failed to send contact message");
    } finally {
      setSubmittingContact(false);
    }
  };

  const availablePrograms =
    classes.length > 0 ? classes.map((c) => c.program_level) : SCHOOL_INFO.programs;

  const scrollToSection = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="space-y-16">
      {/* ============================================================
          SECTION 11: ADMISSIONS SECTION
         ============================================================ */}
      <section id="admissions" className="gsap-reveal-section scroll-mt-24">
        <div className="liquid-spatial-card rounded-[2.4rem] p-6 sm:p-10 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              {config?.admissions_open !== false && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 border border-emerald-200 px-3.5 py-1 text-xs font-extrabold text-emerald-900">
                  <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
                  {config?.admissions_announcement ||
                    "Admissions Open 2026–27 · Limited Seats Available"}
                </span>
              )}
              <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900">
                Give Your Child the Best Start!
              </h2>
              <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                Visit our Vanasthalipuram campus to meet our teachers, tour the classrooms &amp; play
                spaces, and explore transparent 3-term fee plans from Playgroup to 5th Standard.
              </p>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {availablePrograms.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => {
                      setShowEnquiryForm(true);
                      setForm((prev) => ({ ...prev, program_level: p }));
                    }}
                    className={`rounded-full px-3 py-1 text-xs font-extrabold border transition ${
                      form.program_level === p
                        ? "bg-blue-600 text-white border-blue-600 shadow-xs"
                        : "bg-white/80 text-blue-950 border-white hover:bg-white"
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => setShowEnquiryForm((s) => !s)}
                className="liquid-login-btn inline-flex items-center gap-2 rounded-2xl px-5 py-3 text-sm font-extrabold"
              >
                <CalendarHeart className="h-4 w-4" />
                {showEnquiryForm ? "Admission Enquiry Form" : "Open Admission Enquiry"}
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          {showEnquiryForm && (
            <form
              onSubmit={handleEnquirySubmit}
              className="liquid-hero-chip rounded-[2rem] p-5 sm:p-6 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-base font-extrabold text-slate-900">
                  Book a Campus Visit &amp; Submit Admission Enquiry
                </h3>
                <span className="text-[11px] font-bold text-sky-800 flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" /> {SCHOOL_INFO.shortAddress}
                </span>
              </div>

              {enquiryError && (
                <div className="rounded-2xl bg-rose-500/15 border border-rose-300 px-4 py-2 text-xs font-bold text-rose-900">
                  {enquiryError}
                </div>
              )}
              {enquirySuccess && (
                <div className="rounded-2xl bg-emerald-500/15 border border-emerald-300 px-4 py-2.5 text-xs font-bold text-emerald-950 flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                  <span>{enquirySuccess}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <input
                  required
                  placeholder="Child Full Name *"
                  value={form.child_name}
                  onChange={(e) => setForm({ ...form, child_name: e.target.value })}
                  className="liquid-glass-input rounded-2xl px-3.5 py-2.5 text-xs sm:text-sm"
                />
                <div>
                  <input
                    required
                    type="date"
                    title="Child Date of Birth"
                    value={form.date_of_birth}
                    onChange={(e) => setForm({ ...form, date_of_birth: e.target.value })}
                    className="liquid-glass-input w-full rounded-2xl px-3.5 py-2.5 text-xs sm:text-sm"
                  />
                </div>
                <select
                  value={form.program_level}
                  onChange={(e) => setForm({ ...form, program_level: e.target.value })}
                  className="liquid-glass-input rounded-2xl px-3.5 py-2.5 text-xs sm:text-sm font-semibold"
                >
                  {availablePrograms.map((p) => (
                    <option key={p} value={p}>
                      Class: {p}
                    </option>
                  ))}
                </select>
                <input
                  type="date"
                  title="Preferred Campus Visit Date"
                  value={form.preferred_visit_date}
                  onChange={(e) => setForm({ ...form, preferred_visit_date: e.target.value })}
                  className="liquid-glass-input rounded-2xl px-3.5 py-2.5 text-xs sm:text-sm"
                />
                <input
                  required
                  placeholder="Parent / Guardian Name *"
                  value={form.parent_name}
                  onChange={(e) => setForm({ ...form, parent_name: e.target.value })}
                  className="liquid-glass-input rounded-2xl px-3.5 py-2.5 text-xs sm:text-sm"
                />
                <input
                  required
                  inputMode="numeric"
                  maxLength={10}
                  placeholder="10-Digit Mobile Number *"
                  value={form.parent_phone}
                  onChange={(e) =>
                    setForm({ ...form, parent_phone: e.target.value.replace(/\D/g, "").slice(0, 10) })
                  }
                  className="liquid-glass-input rounded-2xl px-3.5 py-2.5 text-xs sm:text-sm"
                />
                <input
                  required
                  type="email"
                  placeholder="Parent Email *"
                  value={form.parent_email}
                  onChange={(e) => setForm({ ...form, parent_email: e.target.value })}
                  className="liquid-glass-input rounded-2xl px-3.5 py-2.5 text-xs sm:text-sm sm:col-span-2"
                />
              </div>
              <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
                <input
                  placeholder="Questions or preferred visit timing (optional)..."
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  className="liquid-glass-input flex-1 rounded-2xl px-3.5 py-2.5 text-xs sm:text-sm"
                />
                <button
                  type="submit"
                  disabled={submittingEnquiry}
                  className="liquid-login-btn rounded-2xl px-6 py-2.5 text-xs sm:text-sm font-extrabold disabled:opacity-50 shrink-0"
                >
                  {submittingEnquiry ? "Submitting..." : "Submit Admission Enquiry"}
                </button>
              </div>
            </form>
          )}
        </div>
      </section>

      {/* ============================================================
          SECTION 12: CONTACT US (Details, Google Maps & Contact Form)
         ============================================================ */}
      <section id="contact" className="gsap-reveal-section scroll-mt-24 space-y-6">
        <div className="text-center max-w-2xl mx-auto space-y-1.5">
          <span className="liquid-hero-chip inline-flex items-center gap-1.5 rounded-full px-4 py-1 text-xs font-extrabold text-blue-950">
            <Phone className="h-3.5 w-3.5 text-sky-600" />
            Visit or Connect With Us
          </span>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900">Contact Us</h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* Left: School Details + Interactive Map */}
          <TiltGlassCard maxTilt={3} className="lg:col-span-7 rounded-[2.2rem] p-6 space-y-4 flex flex-col justify-between">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="liquid-hero-chip rounded-2xl p-3.5 space-y-1">
                <p className="font-extrabold text-sky-900 uppercase text-[10px]">Campus Address</p>
                <p className="font-bold text-slate-900">{brandName}</p>
                <p className="text-slate-700 leading-snug">{brandAddress}</p>
              </div>
              <div className="liquid-hero-chip rounded-2xl p-3.5 space-y-1.5">
                <p className="font-extrabold text-sky-900 uppercase text-[10px]">
                  Phones, Email &amp; Timings
                </p>
                <div className="flex flex-wrap gap-2">
                  {brandPhones.map((ph) => (
                    <a key={ph} href={`tel:${ph}`} className="font-extrabold text-blue-800 hover:underline">
                      +91 {ph}
                    </a>
                  ))}
                </div>
                <a
                  href={`mailto:${brandEmail}`}
                  className="flex items-center gap-1.5 text-slate-700 hover:text-blue-800 font-semibold"
                >
                  <Mail className="h-3.5 w-3.5 text-sky-600" /> {brandEmail}
                </a>
                <p className="flex items-center gap-1.5 text-slate-700 font-semibold">
                  <Clock className="h-3.5 w-3.5 text-emerald-600" /> {brandTimings}
                </p>
              </div>
            </div>

            <div className="rounded-2xl overflow-hidden border border-white shadow-inner h-60 bg-sky-50">
              <iframe
                title={`${brandName} Location Map`}
                src={mapUrl}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                className="w-full h-full border-0"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2.5 text-xs">
              <a
                href={config?.instagram_url || SCHOOL_INFO.instagramUrl}
                target="_blank"
                rel="noreferrer"
                className="liquid-hero-chip inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-extrabold text-pink-700 hover:bg-white transition"
              >
                <Instagram className="h-3.5 w-3.5" /> {SCHOOL_INFO.instagramHandle}
                <ExternalLink className="h-3 w-3" />
              </a>
              <a
                href={config?.justdial_url || SCHOOL_INFO.justdialUrl}
                target="_blank"
                rel="noreferrer"
                className="liquid-hero-chip inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-extrabold text-amber-900 hover:bg-white transition"
              >
                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                {config?.rating_text || SCHOOL_INFO.rating} Rated on Justdial
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </TiltGlassCard>

          {/* Right: Direct Contact Message Form */}
          <TiltGlassCard maxTilt={3} className="lg:col-span-5 rounded-[2.2rem] p-6 flex flex-col justify-between">
            <form onSubmit={handleContactSubmit} className="space-y-3.5">
              <div>
                <h3 className="text-lg font-extrabold text-slate-900">Send Us a Message</h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  Questions about admissions, timings, or school tour? Message our front desk directly.
                </p>
              </div>

              {contactError && (
                <div className="rounded-2xl bg-rose-500/15 border border-rose-300 px-3.5 py-2 text-xs font-bold text-rose-900">
                  {contactError}
                </div>
              )}
              {contactSuccess && (
                <div className="rounded-2xl bg-emerald-500/15 border border-emerald-300 px-3.5 py-2 text-xs font-bold text-emerald-950">
                  {contactSuccess}
                </div>
              )}

              <input
                required
                placeholder="Your Full Name *"
                value={contactForm.parent_name}
                onChange={(e) => setContactForm({ ...contactForm, parent_name: e.target.value })}
                className="liquid-glass-input w-full rounded-2xl px-3.5 py-2.5 text-xs sm:text-sm"
              />
              <input
                required
                inputMode="numeric"
                maxLength={10}
                placeholder="10-Digit Mobile Number *"
                value={contactForm.parent_phone}
                onChange={(e) =>
                  setContactForm({
                    ...contactForm,
                    parent_phone: e.target.value.replace(/\D/g, "").slice(0, 10),
                  })
                }
                className="liquid-glass-input w-full rounded-2xl px-3.5 py-2.5 text-xs sm:text-sm"
              />
              <input
                required
                type="email"
                placeholder="Email Address *"
                value={contactForm.parent_email}
                onChange={(e) => setContactForm({ ...contactForm, parent_email: e.target.value })}
                className="liquid-glass-input w-full rounded-2xl px-3.5 py-2.5 text-xs sm:text-sm"
              />
              <textarea
                required
                rows={4}
                placeholder="Write your message or question..."
                value={contactForm.message}
                onChange={(e) => setContactForm({ ...contactForm, message: e.target.value })}
                className="liquid-glass-input w-full rounded-2xl px-3.5 py-2.5 text-xs sm:text-sm"
              />
              <button
                type="submit"
                disabled={submittingContact}
                className="w-full liquid-login-btn inline-flex items-center justify-center gap-2 rounded-2xl py-3 text-xs sm:text-sm font-extrabold disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
                {submittingContact ? "Sending..." : "Send Message"}
              </button>
            </form>
          </TiltGlassCard>
        </div>
      </section>

      {/* ============================================================
          SECTION 14: PREMIUM SCHOOL FOOTER
         ============================================================ */}
      <footer className="liquid-nav-pill rounded-[2.2rem] p-6 sm:p-8 space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 text-xs">
          {/* Brand Description */}
          <div className="md:col-span-5 space-y-3">
            <div className="flex items-center gap-3">
              <div className="logo-3d-medallion h-12 w-12 rounded-full p-0.5 overflow-hidden shrink-0">
                <img src={brandLogo} alt={brandName} className="h-full w-full rounded-full object-cover" />
              </div>
              <div>
                <p className="school-brand-font text-2xl text-blue-950 leading-none">{brandName}</p>
                <p className="text-[11px] font-bold text-sky-800 mt-1">{brandTagline}</p>
              </div>
            </div>
            <p className="text-slate-600 leading-relaxed max-w-md">
              A joyful preschool &amp; primary campus combining warm mentorship, 3D experiential learning,
              rich co-curricular activities, and live parent partnership.
            </p>
            <button
              type="button"
              onClick={onOpenLogin}
              className="liquid-login-btn inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-extrabold"
            >
              <LogIn className="h-3.5 w-3.5" /> Portal Login (Admin / Teacher / Parent)
            </button>
          </div>

          {/* Quick Navigation */}
          <div className="md:col-span-2 space-y-2">
            <p className="font-extrabold uppercase tracking-wider text-blue-950 text-[11px]">
              Quick Links
            </p>
            <ul className="space-y-1.5">
              {PUBLIC_NAV_LINKS.map((link) => (
                <li key={link.id}>
                  <button
                    type="button"
                    onClick={() => scrollToSection(link.id)}
                    className="font-semibold text-slate-600 hover:text-blue-800 transition"
                  >
                    {link.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Classes */}
          <div className="md:col-span-2 space-y-2">
            <p className="font-extrabold uppercase tracking-wider text-blue-950 text-[11px]">
              Our Classes
            </p>
            <ul className="space-y-1 text-slate-600 font-semibold">
              {availablePrograms.slice(0, 6).map((prog) => (
                <li key={prog}>{prog}</li>
              ))}
              {availablePrograms.length > 6 && (
                <li className="text-sky-800 font-bold">+ {availablePrograms.length - 6} more</li>
              )}
            </ul>
          </div>

          {/* Contact */}
          <div className="md:col-span-3 space-y-2">
            <p className="font-extrabold uppercase tracking-wider text-blue-950 text-[11px]">
              Campus Contact
            </p>
            <p className="text-slate-600 leading-relaxed flex items-start gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-sky-600 shrink-0 mt-0.5" />
              <span>{brandAddress}</span>
            </p>
            <p className="font-bold text-slate-800">
              {brandPhones.map((p) => `+91 ${p}`).join(" / ")}
            </p>
            <p className="text-slate-600 font-semibold">{brandEmail}</p>
            <p className="text-slate-600 font-semibold">{brandTimings}</p>
          </div>
        </div>

        <div className="pt-4 border-t border-white/80 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
          <p>
            © {new Date().getFullYear()} <strong>{brandName}</strong>. All rights reserved.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <p className="font-semibold text-sky-900">
              Safe Campus · Playgroup to 5th Standard (Scalable to 12th)
            </p>
            {creatorVisible && (
              <button
                type="button"
                onClick={() => scrollToSection("creator")}
                className="rounded-full bg-slate-900 text-cyan-300 px-3 py-1 text-[10px] font-extrabold hover:bg-slate-800 transition"
              >
                Meet the Creator · Rajesh Chilukuri →
              </button>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
};
