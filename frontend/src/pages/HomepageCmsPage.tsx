import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Globe,
  MessageSquareQuote,
  Plus,
  Save,
  Sparkles,
  Star,
  Trash2,
} from "lucide-react";
import { apiRequest } from "../api/client";
import { CreatorCmsTab } from "../components/CreatorCmsTab";
import type { NavTab } from "../components/Layout";
import { PageHeroBanner } from "../components/PageHeroBanner";
import type {
  HomepageConfigItem,
  ParentTestimonialItem,
  PublicHomepageResponse,
} from "../types";

interface HomepageCmsPageProps {
  onNavigate?: (tab: NavTab) => void;
}

export const HomepageCmsPage: React.FC<HomepageCmsPageProps> = ({ onNavigate }) => {
  const [cmsTab, setCmsTab] = useState<"school" | "creator">("school");
  const [config, setConfig] = useState<HomepageConfigItem | null>(null);
  const [testimonials, setTestimonials] = useState<ParentTestimonialItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [newTestimonial, setNewTestimonial] = useState({
    parent_name: "",
    student_class: "Nursery",
    quote: "",
    rating: 5,
    is_sample: false,
    is_approved: true,
  });

  const loadAll = async () => {
    setLoading(true);
    setError("");
    try {
      const [hp, allTests] = await Promise.all([
        apiRequest<PublicHomepageResponse>("/homepage"),
        apiRequest<ParentTestimonialItem[]>("/homepage/testimonials"),
      ]);
      setConfig(hp.config);
      setTestimonials(allTests);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load Homepage CMS settings");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!config) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const updated = await apiRequest<HomepageConfigItem>("/homepage", {
        method: "PUT",
        body: JSON.stringify({
          school_name: config.school_name,
          short_name: config.short_name,
          tagline: config.tagline,
          hero_badge: config.hero_badge,
          hero_subtitle: config.hero_subtitle,
          hero_video_title: config.hero_video_title,
          hero_video_subtitle: config.hero_video_subtitle,
          about_heading: config.about_heading,
          about_intro: config.about_intro,
          about_vision: config.about_vision,
          about_mission: config.about_mission,
          about_philosophy: config.about_philosophy,
          learning_environment_summary: config.learning_environment_summary,
          admissions_open: config.admissions_open,
          admissions_announcement: config.admissions_announcement,
          address: config.address,
          contact_phones: config.contact_phones,
          contact_email: config.contact_email,
          school_timings: config.school_timings,
          map_embed_url: config.map_embed_url,
          instagram_url: config.instagram_url,
          justdial_url: config.justdial_url,
          rating_text: config.rating_text,
        }),
      });
      setConfig(updated);
      setNotice("Public Homepage settings saved and published immediately.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update homepage configuration");
    } finally {
      setSaving(false);
    }
  };

  const handleAddTestimonial = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setNotice("");
    try {
      await apiRequest<ParentTestimonialItem>("/homepage/testimonials", {
        method: "POST",
        body: JSON.stringify(newTestimonial),
      });
      setNewTestimonial({
        parent_name: "",
        student_class: "Nursery",
        quote: "",
        rating: 5,
        is_sample: false,
        is_approved: true,
      });
      setNotice("Parent testimonial added.");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add testimonial");
    }
  };

  const handleToggleApprove = async (item: ParentTestimonialItem) => {
    setError("");
    try {
      await apiRequest<ParentTestimonialItem>(`/homepage/testimonials/${item.id}`, {
        method: "PATCH",
        body: JSON.stringify({ is_approved: !item.is_approved }),
      });
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update testimonial");
    }
  };

  const handleDeleteTestimonial = async (item: ParentTestimonialItem) => {
    setError("");
    try {
      await apiRequest<{ message: string }>(`/homepage/testimonials/${item.id}`, {
        method: "DELETE",
      });
      setNotice(`Removed testimonial by '${item.parent_name}'.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete testimonial");
    }
  };

  if (loading && !config) {
    return (
      <div className="glass-panel rounded-3xl p-8 text-center text-sm font-semibold text-slate-600">
        Loading Public Homepage CMS...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeroBanner
        eyebrow="Public Website Administration"
        title="Homepage CMS & Branding Controls"
        subtitle="Manage school introduction, hero banner, intro video titles, vision & mission, admissions toggle, contact details, and testimonials live."
        actions={
          onNavigate && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onNavigate("classrooms")}
                className="rounded-2xl bg-white/15 border border-white/25 px-3.5 py-2 text-xs font-bold text-white hover:bg-white/25 transition"
              >
                Manage Classes
              </button>
              <button
                type="button"
                onClick={() => onNavigate("activities")}
                className="rounded-2xl bg-white/15 border border-white/25 px-3.5 py-2 text-xs font-bold text-white hover:bg-white/25 transition"
              >
                Activities &amp; Gallery
              </button>
              <button
                type="button"
                onClick={() => onNavigate("admissions")}
                className="rounded-2xl bg-gradient-to-r from-sky-400 to-blue-600 border border-white/30 px-3.5 py-2 text-xs font-bold text-white shadow hover:brightness-110 transition"
              >
                Enquiries Desk
              </button>
            </div>
          )
        }
        stats={[
          { label: "Homepage Status", value: "Live", tone: "emerald" },
          { label: "Admissions", value: config?.admissions_open ? "Open" : "Closed", tone: "cyan" },
          { label: "Testimonials", value: testimonials.length, tone: "amber" },
          { label: "Approved", value: testimonials.filter((t) => t.is_approved).length, tone: "cyan" },
        ]}
      />

      {error && (
        <div className="rounded-2xl bg-rose-500/15 border border-rose-300 px-4 py-2.5 text-sm font-semibold text-rose-800">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-2xl bg-emerald-500/15 border border-emerald-300 px-4 py-2.5 text-sm font-semibold text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          <span>{notice}</span>
        </div>
      )}

      {/* CMS Workspace Switcher */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setCmsTab("school")}
          className={`rounded-2xl px-4 py-2 text-xs sm:text-sm font-extrabold transition ${
            cmsTab === "school" ? "glass-btn-primary shadow-md" : "glass-panel text-slate-700 hover:bg-white"
          }`}
        >
          School Website CMS
        </button>
        <button
          type="button"
          onClick={() => setCmsTab("creator")}
          className={`rounded-2xl px-4 py-2 text-xs sm:text-sm font-extrabold transition ${
            cmsTab === "creator" ? "glass-btn-primary shadow-md" : "glass-panel text-slate-700 hover:bg-white"
          }`}
        >
          Meet the Creator (Rajesh Chilukuri)
        </button>
      </div>

      {cmsTab === "creator" ? (
        <CreatorCmsTab />
      ) : (
        <>

      {config && (
        <form onSubmit={handleSaveConfig} className="space-y-5">
          {/* 1. Branding, Hero & Intro Video */}
          <div className="glass-panel rounded-3xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-3 border-b border-slate-200/70 pb-3">
              <div className="flex items-center gap-3">
                <img
                  src={config.logo_url}
                  alt={config.school_name}
                  className="h-12 w-12 rounded-full object-cover border border-blue-200"
                />
                <div>
                  <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                    <Globe className="h-4 w-4 text-blue-600" />
                    Branding, Hero Banner &amp; Intro Video
                  </h3>
                  <p className="text-xs text-slate-500">
                    Original logo crest is preserved automatically across receipts, scorecards &amp; homepage.
                  </p>
                </div>
              </div>
              <label className="inline-flex items-center gap-2 rounded-2xl bg-emerald-50 border border-emerald-200 px-3.5 py-2 text-xs font-extrabold text-emerald-900 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.admissions_open}
                  onChange={(e) => setConfig({ ...config, admissions_open: e.target.checked })}
                />
                Show &ldquo;Admissions Open&rdquo; Banner
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="font-bold text-slate-600 block mb-1">School Full Name</label>
                <input
                  required
                  value={config.school_name}
                  onChange={(e) => setConfig({ ...config, school_name: e.target.value })}
                  className="glass-input w-full rounded-2xl px-3.5 py-2"
                />
              </div>
              <div>
                <label className="font-bold text-slate-600 block mb-1">Short Name</label>
                <input
                  required
                  value={config.short_name}
                  onChange={(e) => setConfig({ ...config, short_name: e.target.value })}
                  className="glass-input w-full rounded-2xl px-3.5 py-2"
                />
              </div>
              <div>
                <label className="font-bold text-slate-600 block mb-1">Hero Tagline</label>
                <input
                  required
                  value={config.tagline}
                  onChange={(e) => setConfig({ ...config, tagline: e.target.value })}
                  className="glass-input w-full rounded-2xl px-3.5 py-2"
                />
              </div>
              <div className="md:col-span-2">
                <label className="font-bold text-slate-600 block mb-1">Hero Top Pill Badge</label>
                <input
                  value={config.hero_badge}
                  onChange={(e) => setConfig({ ...config, hero_badge: e.target.value })}
                  className="glass-input w-full rounded-2xl px-3.5 py-2"
                />
              </div>
              <div>
                <label className="font-bold text-slate-600 block mb-1">Justdial Rating</label>
                <input
                  value={config.rating_text}
                  onChange={(e) => setConfig({ ...config, rating_text: e.target.value })}
                  className="glass-input w-full rounded-2xl px-3.5 py-2"
                />
              </div>
              <div className="md:col-span-3">
                <label className="font-bold text-slate-600 block mb-1">Hero Introduction Subtitle</label>
                <textarea
                  rows={2}
                  value={config.hero_subtitle}
                  onChange={(e) => setConfig({ ...config, hero_subtitle: e.target.value })}
                  className="glass-input w-full rounded-2xl px-3.5 py-2"
                />
              </div>
              <div>
                <label className="font-bold text-slate-600 block mb-1">Intro Video Heading</label>
                <input
                  value={config.hero_video_title}
                  onChange={(e) => setConfig({ ...config, hero_video_title: e.target.value })}
                  className="glass-input w-full rounded-2xl px-3.5 py-2"
                />
              </div>
              <div className="md:col-span-2">
                <label className="font-bold text-slate-600 block mb-1">Intro Video Description</label>
                <input
                  value={config.hero_video_subtitle}
                  onChange={(e) => setConfig({ ...config, hero_video_subtitle: e.target.value })}
                  className="glass-input w-full rounded-2xl px-3.5 py-2"
                />
              </div>
            </div>
          </div>

          {/* 2. About Section, Admissions & Contact Details */}
          <div className="glass-panel rounded-3xl p-5 sm:p-6 space-y-4">
            <h3 className="text-base font-extrabold text-slate-900">
              About Section, Admissions Announcement &amp; Contact Information
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="font-bold text-slate-600 block mb-1">About Section Heading</label>
                <input
                  value={config.about_heading}
                  onChange={(e) => setConfig({ ...config, about_heading: e.target.value })}
                  className="glass-input w-full rounded-2xl px-3.5 py-2"
                />
              </div>
              <div>
                <label className="font-bold text-slate-600 block mb-1">Admissions Announcement Text</label>
                <input
                  value={config.admissions_announcement}
                  onChange={(e) => setConfig({ ...config, admissions_announcement: e.target.value })}
                  className="glass-input w-full rounded-2xl px-3.5 py-2"
                />
              </div>
              <div className="md:col-span-2">
                <label className="font-bold text-slate-600 block mb-1">About Introduction</label>
                <textarea
                  rows={2}
                  value={config.about_intro}
                  onChange={(e) => setConfig({ ...config, about_intro: e.target.value })}
                  className="glass-input w-full rounded-2xl px-3.5 py-2"
                />
              </div>
              <div>
                <label className="font-bold text-slate-600 block mb-1">Our Vision</label>
                <textarea
                  rows={2}
                  value={config.about_vision}
                  onChange={(e) => setConfig({ ...config, about_vision: e.target.value })}
                  className="glass-input w-full rounded-2xl px-3.5 py-2"
                />
              </div>
              <div>
                <label className="font-bold text-slate-600 block mb-1">Our Mission</label>
                <textarea
                  rows={2}
                  value={config.about_mission}
                  onChange={(e) => setConfig({ ...config, about_mission: e.target.value })}
                  className="glass-input w-full rounded-2xl px-3.5 py-2"
                />
              </div>
              <div>
                <label className="font-bold text-slate-600 block mb-1">Teaching Philosophy</label>
                <textarea
                  rows={2}
                  value={config.about_philosophy}
                  onChange={(e) => setConfig({ ...config, about_philosophy: e.target.value })}
                  className="glass-input w-full rounded-2xl px-3.5 py-2"
                />
              </div>
              <div>
                <label className="font-bold text-slate-600 block mb-1">Learning Environment Summary</label>
                <textarea
                  rows={2}
                  value={config.learning_environment_summary}
                  onChange={(e) =>
                    setConfig({ ...config, learning_environment_summary: e.target.value })
                  }
                  className="glass-input w-full rounded-2xl px-3.5 py-2"
                />
              </div>
              <div className="md:col-span-2">
                <label className="font-bold text-slate-600 block mb-1">Campus Address</label>
                <input
                  value={config.address}
                  onChange={(e) => setConfig({ ...config, address: e.target.value })}
                  className="glass-input w-full rounded-2xl px-3.5 py-2"
                />
              </div>
              <div>
                <label className="font-bold text-slate-600 block mb-1">Contact Phones (comma separated)</label>
                <input
                  value={config.contact_phones}
                  onChange={(e) => setConfig({ ...config, contact_phones: e.target.value })}
                  className="glass-input w-full rounded-2xl px-3.5 py-2"
                />
              </div>
              <div>
                <label className="font-bold text-slate-600 block mb-1">Contact Email</label>
                <input
                  value={config.contact_email}
                  onChange={(e) => setConfig({ ...config, contact_email: e.target.value })}
                  className="glass-input w-full rounded-2xl px-3.5 py-2"
                />
              </div>
              <div>
                <label className="font-bold text-slate-600 block mb-1">School Timings</label>
                <input
                  value={config.school_timings}
                  onChange={(e) => setConfig({ ...config, school_timings: e.target.value })}
                  className="glass-input w-full rounded-2xl px-3.5 py-2"
                />
              </div>
              <div>
                <label className="font-bold text-slate-600 block mb-1">Instagram URL</label>
                <input
                  value={config.instagram_url}
                  onChange={(e) => setConfig({ ...config, instagram_url: e.target.value })}
                  className="glass-input w-full rounded-2xl px-3.5 py-2"
                />
              </div>
              <div className="md:col-span-2">
                <label className="font-bold text-slate-600 block mb-1">Google Maps Embed URL</label>
                <input
                  value={config.map_embed_url}
                  onChange={(e) => setConfig({ ...config, map_embed_url: e.target.value })}
                  className="glass-input w-full rounded-2xl px-3.5 py-2"
                />
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={saving}
                className="glass-btn-primary inline-flex items-center gap-2 rounded-2xl px-6 py-2.5 text-xs sm:text-sm font-extrabold shadow-md disabled:opacity-50"
              >
                <Save className="h-4 w-4" />
                {saving ? "Publishing Changes..." : "Save & Publish Homepage Changes"}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* 3. Testimonials Manager */}
      <div className="glass-panel rounded-3xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
              <MessageSquareQuote className="h-4 w-4 text-blue-600" />
              Parent Testimonials Manager
            </h3>
            <p className="text-xs text-slate-500">
              Add genuine parent quotes, approve/hide testimonials on the public homepage, or delete sample preview cards.
            </p>
          </div>
        </div>

        <form
          onSubmit={handleAddTestimonial}
          className="glass-subcard rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs items-end"
        >
          <div>
            <label className="font-bold text-slate-600 block mb-1">Parent Name *</label>
            <input
              required
              placeholder="e.g. Priya & Karthik Reddy"
              value={newTestimonial.parent_name}
              onChange={(e) => setNewTestimonial({ ...newTestimonial, parent_name: e.target.value })}
              className="glass-input w-full rounded-xl px-3 py-2"
            />
          </div>
          <div>
            <label className="font-bold text-slate-600 block mb-1">Class / Standard</label>
            <input
              placeholder="e.g. LKG / 1st Std"
              value={newTestimonial.student_class}
              onChange={(e) => setNewTestimonial({ ...newTestimonial, student_class: e.target.value })}
              className="glass-input w-full rounded-xl px-3 py-2"
            />
          </div>
          <div>
            <label className="font-bold text-slate-600 block mb-1">Rating</label>
            <select
              value={newTestimonial.rating}
              onChange={(e) => setNewTestimonial({ ...newTestimonial, rating: Number(e.target.value) })}
              className="glass-input w-full rounded-xl px-3 py-2"
            >
              {[5, 4, 3].map((r) => (
                <option key={r} value={r}>
                  {r} Stars
                </option>
              ))}
            </select>
          </div>
          <label className="inline-flex items-center gap-2 font-bold text-slate-700 pb-2">
            <input
              type="checkbox"
              checked={newTestimonial.is_sample}
              onChange={(e) => setNewTestimonial({ ...newTestimonial, is_sample: e.target.checked })}
            />
            Mark as Sample Preview
          </label>
          <div className="sm:col-span-3">
            <input
              required
              minLength={8}
              placeholder="Parent testimonial quote *"
              value={newTestimonial.quote}
              onChange={(e) => setNewTestimonial({ ...newTestimonial, quote: e.target.value })}
              className="glass-input w-full rounded-xl px-3 py-2"
            />
          </div>
          <button
            type="submit"
            className="glass-btn-primary inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold"
          >
            <Plus className="h-3.5 w-3.5" /> Add Testimonial
          </button>
        </form>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {testimonials.map((t) => (
            <div key={t.id} className="glass-subcard rounded-2xl p-4 flex flex-col justify-between gap-3">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-0.5 text-amber-400">
                    {Array.from({ length: t.rating }).map((_, idx) => (
                      <Star key={idx} className="h-3.5 w-3.5 fill-current" />
                    ))}
                  </div>
                  <div className="flex items-center gap-1.5">
                    {t.is_sample && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 text-amber-900 px-2 py-0.5 text-[10px] font-bold">
                        <Sparkles className="h-2.5 w-2.5" /> Sample
                      </span>
                    )}
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        t.is_approved ? "bg-emerald-100 text-emerald-800" : "bg-slate-200 text-slate-700"
                      }`}
                    >
                      {t.is_approved ? "Visible on Homepage" : "Hidden"}
                    </span>
                  </div>
                </div>
                <p className="text-xs text-slate-700 italic">&ldquo;{t.quote}&rdquo;</p>
                <p className="text-xs font-extrabold text-slate-900">
                  {t.parent_name}{" "}
                  {t.student_class && <span className="text-blue-700">· {t.student_class}</span>}
                </p>
              </div>
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200/70">
                <button
                  type="button"
                  onClick={() => handleToggleApprove(t)}
                  className="inline-flex items-center gap-1 rounded-xl bg-white border border-slate-200 px-2.5 py-1 text-[11px] font-bold text-slate-700"
                >
                  {t.is_approved ? (
                    <>
                      <EyeOff className="h-3 w-3" /> Hide
                    </>
                  ) : (
                    <>
                      <Eye className="h-3 w-3" /> Publish
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteTestimonial(t)}
                  className="inline-flex items-center gap-1 rounded-xl bg-rose-500/15 border border-rose-200 px-2.5 py-1 text-[11px] font-bold text-rose-800"
                >
                  <Trash2 className="h-3 w-3" /> Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
        </>
      )}
    </div>
  );
};
