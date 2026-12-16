import React, { useEffect, useState } from "react";
import {
  Baby,
  Calendar,
  Camera,
  Download,
  Film,
  Maximize2,
  Megaphone,
  Play,
  Search,
  ShieldCheck,
  Sparkles,
  Video,
  X,
} from "lucide-react";
import { apiRequest, authMediaUrl } from "../api/client";
import { SCHOOL_INFO } from "../constants/school";
import { AnimatedPreschoolVideoPlayer } from "./AnimatedPreschoolVideoPlayer";
import { parsePromoConfig, resolvePromoScenesForPlayer } from "./PromotionStudioPanel";
import type {
  ActivityMediaItem,
  ParentActivitiesPortalResponse,
  SchoolProfileInfo,
} from "../types";

interface MyChildActivitiesPanelProps {
  schoolProfile: SchoolProfileInfo | null;
  onOpenPhotos: () => void;
  onOpenVideos: () => void;
  onOpenPromos: () => void;
  onError: (msg: string) => void;
}

export const MyChildActivitiesPanel: React.FC<MyChildActivitiesPanelProps> = ({
  schoolProfile,
  onOpenPhotos,
  onOpenVideos,
  onOpenPromos,
  onError,
}) => {
  const brandName = schoolProfile?.name || SCHOOL_INFO.name;
  const brandShort = schoolProfile?.short_name || SCHOOL_INFO.shortName;
  const brandLogo = schoolProfile?.logo_url || SCHOOL_INFO.logoUrl;

  const [portal, setPortal] = useState<ParentActivitiesPortalResponse | null>(null);
  const [selectedChildId, setSelectedChildId] = useState<number | null>(null);
  const [categoryFilter, setCategoryFilter] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);

  const [lightboxPhoto, setLightboxPhoto] = useState<ActivityMediaItem | null>(null);
  const [activeVideo, setActiveVideo] = useState<ActivityMediaItem | null>(null);

  const loadParentActivities = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (selectedChildId !== null) params.set("child_id", String(selectedChildId));
      if (categoryFilter) params.set("category", categoryFilter);
      if (dateFrom) params.set("date_from", dateFrom);
      if (dateTo) params.set("date_to", dateTo);
      if (searchQuery.trim()) params.set("search", searchQuery.trim());
      const qs = params.toString();
      const data = await apiRequest<ParentActivitiesPortalResponse>(
        `/activities/parent-portal${qs ? `?${qs}` : ""}`
      );
      setPortal(data);
    } catch (err) {
      onError(err instanceof Error ? err.message : "Failed to load your child's activities");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadParentActivities();
  }, [selectedChildId, categoryFilter, dateFrom, dateTo, searchQuery]);

  const clearFilters = () => {
    setCategoryFilter("");
    setDateFrom("");
    setDateTo("");
    setSearchQuery("");
  };

  const categories = portal?.categories_catalog || [];
  const children = portal?.children || [];
  const realActivities = portal?.activities || [];
  const announcements = portal?.activity_announcements || [];
  const approvedPromos = portal?.approved_promos || [];

  return (
    <div className="space-y-5">
      {/* Privacy + Branding Banner + Linked Child Selector */}
      <div className="glass-panel rounded-3xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <img
              src={brandLogo}
              alt={brandName}
              className="h-14 w-14 rounded-full object-cover border-2 border-blue-200 shadow-xs shrink-0"
            />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="school-brand-font text-2xl text-blue-950 leading-none">{brandName}</h3>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 text-emerald-900 px-2.5 py-0.5 text-[10px] font-extrabold">
                  <ShieldCheck className="h-3 w-3" /> Private Class-Scoped Access
                </span>
              </div>
              <p className="text-xs text-slate-600 mt-1">
                Explore approved photos, videos, event descriptions &amp; activity announcements for
                your child&apos;s classroom and school-wide celebrations.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onOpenPhotos}
              className="inline-flex items-center gap-1.5 rounded-2xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white shadow-xs hover:brightness-110"
            >
              <Camera className="h-3.5 w-3.5" /> Photos ({portal?.photos.length ?? 0})
            </button>
            <button
              type="button"
              onClick={onOpenVideos}
              className="inline-flex items-center gap-1.5 rounded-2xl bg-blue-600 px-3 py-1.5 text-xs font-bold text-white shadow-xs hover:brightness-110"
            >
              <Video className="h-3.5 w-3.5" /> Videos ({portal?.videos.length ?? 0})
            </button>
            <button
              type="button"
              onClick={onOpenPromos}
              className="inline-flex items-center gap-1.5 rounded-2xl bg-amber-500 px-3 py-1.5 text-xs font-bold text-white shadow-xs hover:brightness-110"
            >
              <Film className="h-3.5 w-3.5" /> School Promos ({approvedPromos.length})
            </button>
          </div>
        </div>

        {/* Multi-child Filter Pills */}
        {children.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200/70">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 inline-flex items-center gap-1 mr-1">
              <Baby className="h-3.5 w-3.5 text-blue-600" /> Child Filter:
            </span>
            <button
              type="button"
              onClick={() => setSelectedChildId(null)}
              className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                selectedChildId === null
                  ? "bg-blue-600 text-white shadow-xs"
                  : "bg-white/80 text-slate-700 border border-slate-200 hover:bg-white"
              }`}
            >
              All My Children ({children.length})
            </button>
            {children.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedChildId(c.id)}
                className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                  selectedChildId === c.id
                    ? "bg-blue-600 text-white shadow-xs"
                    : "bg-white/80 text-slate-700 border border-slate-200 hover:bg-white"
                }`}
              >
                {c.full_name} · {c.program_level} ({c.classroom_name})
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Filter by Date and Event */}
      <div className="glass-panel rounded-3xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-center">
        <div className="relative">
          <Search className="h-4 w-4 text-blue-600 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search event or description..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="glass-input w-full rounded-2xl pl-9 pr-3 py-2 text-xs"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="glass-input rounded-2xl px-3 py-2 text-xs"
        >
          <option value="">All Activity Events</option>
          {categories.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>
        <input
          type="date"
          title="From Date"
          value={dateFrom}
          onChange={(e) => setDateFrom(e.target.value)}
          className="glass-input rounded-2xl px-3 py-2 text-xs"
        />
        <input
          type="date"
          title="To Date"
          value={dateTo}
          onChange={(e) => setDateTo(e.target.value)}
          className="glass-input rounded-2xl px-3 py-2 text-xs"
        />
        <button
          type="button"
          onClick={clearFilters}
          className="rounded-2xl bg-white border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
        >
          Reset Filters
        </button>
      </div>

      {/* Main Content Split: Activity Timeline (8 cols) + Activity Announcements (4 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left: Approved Classroom & School-Wide Activity Events */}
        <div className="xl:col-span-8 space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="text-base font-extrabold text-slate-900">
              My Child&apos;s Classroom &amp; School Events ({realActivities.length})
            </h4>
            <span className="text-[11px] font-semibold text-slate-500">
              Only approved actual photos &amp; videos
            </span>
          </div>

          {loading ? (
            <div className="glass-panel rounded-3xl p-8 text-center text-xs font-semibold text-slate-500">
              Loading approved classroom moments...
            </div>
          ) : realActivities.length > 0 ? (
            <div className="space-y-4">
              {realActivities.map((act) => {
                const actPhotos = act.media_items.filter((m) => m.media_type === "PHOTO");
                const actVideos = act.media_items.filter((m) => m.media_type === "VIDEO");
                return (
                  <div key={act.id} className="glass-panel rounded-3xl p-5 space-y-3.5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2 mb-1">
                          <span className="rounded-full bg-blue-100 text-blue-900 px-2.5 py-0.5 text-[10px] font-extrabold uppercase">
                            {act.category}
                          </span>
                          <span className="rounded-full bg-emerald-100 text-emerald-900 px-2.5 py-0.5 text-[10px] font-bold">
                            {act.program_level} · {act.classroom_name}
                          </span>
                        </div>
                        <h5 className="text-base font-extrabold text-slate-900">{act.title}</h5>
                      </div>
                      <span className="inline-flex items-center gap-1 rounded-xl bg-white/80 border border-slate-200 px-2.5 py-1 text-[11px] font-bold text-slate-700">
                        <Calendar className="h-3.5 w-3.5 text-blue-600" />
                        {act.activity_date}
                      </span>
                    </div>

                    {act.description && (
                      <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                        {act.description}
                      </p>
                    )}

                    {/* Attached Approved Photos & Videos */}
                    {act.media_items.length > 0 ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-1">
                        {actPhotos.map((photo) => (
                          <div
                            key={photo.id}
                            className="glass-subcard rounded-2xl overflow-hidden flex flex-col justify-between"
                          >
                            <div
                              onClick={() => setLightboxPhoto(photo)}
                              className="relative h-36 bg-slate-100 cursor-pointer group overflow-hidden"
                            >
                              <img
                                src={authMediaUrl(photo.file_url)}
                                alt={photo.title}
                                className="h-full w-full object-cover group-hover:scale-105 transition duration-300"
                              />
                              <div className="absolute top-2 left-2 flex items-center gap-1 rounded-full bg-white/90 px-2 py-0.5">
                                <img src={brandLogo} alt="" className="h-3.5 w-3.5 rounded-full object-cover" />
                                <span className="school-brand-font text-[11px] text-blue-950">
                                  {brandShort}
                                </span>
                              </div>
                              <button
                                type="button"
                                className="absolute bottom-2 right-2 rounded-full bg-slate-900/70 p-1.5 text-white opacity-0 group-hover:opacity-100 transition"
                                title="View Fullscreen"
                              >
                                <Maximize2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                            <div className="p-2.5 flex items-center justify-between gap-2">
                              <p className="text-xs font-bold text-slate-800 truncate">{photo.title}</p>
                              <a
                                href={authMediaUrl(photo.file_url, true)}
                                download={`${photo.title.replace(/[^a-z0-9]+/gi, "_")}.jpg`}
                                className="inline-flex items-center gap-1 rounded-lg bg-blue-50 border border-blue-200 px-2 py-1 text-[10px] font-bold text-blue-800 hover:bg-blue-100 shrink-0"
                              >
                                <Download className="h-3 w-3" /> Photo
                              </a>
                            </div>
                          </div>
                        ))}

                        {actVideos.map((vid) => (
                          <div
                            key={vid.id}
                            className="glass-subcard rounded-2xl overflow-hidden flex flex-col justify-between"
                          >
                            <div
                              onClick={() => setActiveVideo(vid)}
                              className="relative h-36 bg-slate-900 cursor-pointer group overflow-hidden"
                            >
                              {vid.thumbnail_url ? (
                                <img
                                  src={authMediaUrl(vid.thumbnail_url)}
                                  alt={vid.title}
                                  className="h-full w-full object-cover group-hover:scale-105 transition duration-300"
                                />
                              ) : (
                                <div className="h-full w-full flex items-center justify-center text-white/60">
                                  <Video className="h-8 w-8" />
                                </div>
                              )}
                              <div className="absolute inset-0 flex items-center justify-center">
                                <div className="h-10 w-10 rounded-full bg-white/90 text-blue-700 flex items-center justify-center shadow group-hover:scale-110 transition">
                                  <Play className="h-4 w-4 fill-current ml-0.5" />
                                </div>
                              </div>
                            </div>
                            <div className="p-2.5 flex items-center justify-between gap-2">
                              <p className="text-xs font-bold text-slate-800 truncate">{vid.title}</p>
                              <button
                                type="button"
                                onClick={() => setActiveVideo(vid)}
                                className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 border border-indigo-200 px-2 py-1 text-[10px] font-bold text-indigo-800 shrink-0"
                              >
                                <Play className="h-3 w-3" /> Watch
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-slate-500 italic">
                        Event recorded; approved photos/videos will appear once published.
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="glass-panel rounded-3xl p-8 text-center space-y-3">
              <Camera className="h-9 w-9 text-blue-500 mx-auto" />
              <h5 className="text-sm font-extrabold text-slate-800">
                No classroom activity uploads match these filters yet
              </h5>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Once teachers upload and the Principal approves real photos or videos for your
                child&apos;s classroom, they will appear right here. Meanwhile, explore our branded
                3D campus showcase!
              </p>
              <button
                type="button"
                onClick={onOpenPromos}
                className="inline-flex items-center gap-1.5 rounded-2xl bg-amber-500 px-4 py-2 text-xs font-bold text-white shadow hover:brightness-110"
              >
                <Sparkles className="h-3.5 w-3.5" /> View Approved School Showcase
              </button>
            </div>
          )}
        </div>

        {/* Right: School Announcements Related to Activities */}
        <div className="xl:col-span-4 space-y-3">
          <div className="glass-panel rounded-3xl p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <Megaphone className="h-4 w-4 text-amber-600" />
                Activity Announcements
              </h4>
              <span className="rounded-full bg-blue-50 text-blue-800 px-2.5 py-0.5 text-[10px] font-bold">
                {announcements.length}
              </span>
            </div>
            <p className="text-[11px] text-slate-500">
              Upcoming celebrations, school events, and classroom circulars for your child.
            </p>

            <div className="space-y-2.5 max-h-[520px] overflow-y-auto pr-1">
              {announcements.map((ann) => (
                <div
                  key={ann.id}
                  className="glass-subcard rounded-2xl p-3.5 space-y-1.5 border border-white/80"
                >
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                        ann.is_activity_related
                          ? "bg-amber-100 text-amber-900"
                          : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {ann.is_activity_related ? "Event / Activity Notice" : "School Notice"}
                    </span>
                    <span className="text-[10px] font-semibold text-blue-700">
                      {ann.target_audience || "All Classrooms"}
                    </span>
                  </div>
                  <h5 className="font-extrabold text-xs sm:text-sm text-slate-900">{ann.title}</h5>
                  <p className="text-xs text-slate-600 leading-relaxed">{ann.message}</p>
                  <p className="text-[10px] text-slate-400">
                    Posted by {ann.author_name} · {ann.created_at.slice(0, 10)}
                  </p>
                </div>
              ))}
              {announcements.length === 0 && (
                <p className="text-xs text-slate-500 py-4 text-center">
                  No classroom or school-wide announcements posted yet.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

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
                  <p className="text-[11px] font-semibold text-slate-500">
                    {lightboxPhoto.category} · {lightboxPhoto.program_level}
                  </p>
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
                src={authMediaUrl(lightboxPhoto.file_url)}
                alt={lightboxPhoto.title}
                className="max-h-[68vh] w-auto object-contain"
              />
              <img
                src={brandLogo}
                alt=""
                aria-hidden="true"
                className="pointer-events-none absolute bottom-4 right-4 h-12 w-12 rounded-full object-cover opacity-75 border-2 border-white shadow"
              />
            </div>
            <div className="p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h4 className="font-extrabold text-slate-900">{lightboxPhoto.title}</h4>
                <p className="text-xs text-slate-600">
                  {lightboxPhoto.caption || lightboxPhoto.activity_title} ·{" "}
                  {lightboxPhoto.activity_date}
                </p>
              </div>
              <a
                href={authMediaUrl(lightboxPhoto.file_url, true)}
                download={`${lightboxPhoto.title.replace(/[^a-z0-9]+/gi, "_")}.jpg`}
                className="glass-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold"
              >
                <Download className="h-3.5 w-3.5" /> Download Permitted Photo
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Video Modal */}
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
                    schoolTagline={schoolProfile?.tagline || SCHOOL_INFO.tagline}
                    schoolAddress={schoolProfile?.address || SCHOOL_INFO.address}
                    schoolPhones={schoolProfile?.phones || SCHOOL_INFO.phones}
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
                    <div>
                      <p className="text-xs font-extrabold">{activeVideo.title}</p>
                      <p className="text-[10px] text-sky-300">
                        {brandName} · {activeVideo.program_level}
                      </p>
                    </div>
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
                  src={authMediaUrl(activeVideo.file_url)}
                  poster={activeVideo.thumbnail_url ? authMediaUrl(activeVideo.thumbnail_url) : undefined}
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
