import React, { useEffect, useState } from "react";
import {
  Download,
  Film,
  Pencil,
  Play,
  Plus,
  Search,
  Sparkles,
  Star,
  Trash2,
  Upload,
  Video,
  X,
} from "lucide-react";
import { apiRequest, authMediaUrl } from "../api/client";
import { SCHOOL_INFO } from "../constants/school";
import { AnimatedPreschoolVideoPlayer } from "./AnimatedPreschoolVideoPlayer";
import { parsePromoConfig, resolvePromoScenesForPlayer } from "./PromotionStudioPanel";
import { StatusBadge } from "./StatusBadge";
import type {
  ActivityMediaItem,
  ActivityVisibility,
  Classroom,
  SchoolActivityItem,
  SchoolProfileInfo,
} from "../types";

interface VideoGalleryPanelProps {
  isAdmin: boolean;
  isTeacher: boolean;
  isParent: boolean;
  userId?: number;
  schoolProfile: SchoolProfileInfo | null;
  classrooms: Classroom[];
  activities: SchoolActivityItem[];
  categories: string[];
  onRefresh: () => Promise<void>;
  onError: (msg: string) => void;
  onNotice: (msg: string) => void;
}

async function captureVideoThumbnail(file: File): Promise<Blob | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement("video");
    video.preload = "metadata";
    video.muted = true;
    video.playsInline = true;
    video.src = url;

    const cleanup = () => URL.revokeObjectURL(url);
    const timeout = window.setTimeout(() => {
      cleanup();
      resolve(null);
    }, 3500);

    video.onloadeddata = () => {
      video.currentTime = Math.min(0.8, (video.duration || 1) * 0.25);
    };
    video.onseeked = () => {
      window.clearTimeout(timeout);
      try {
        const canvas = document.createElement("canvas");
        canvas.width = 640;
        canvas.height = 360;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          cleanup();
          resolve(null);
          return;
        }
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        canvas.toBlob(
          (blob) => {
            cleanup();
            resolve(blob);
          },
          "image/jpeg",
          0.82
        );
      } catch {
        cleanup();
        resolve(null);
      }
    };
    video.onerror = () => {
      window.clearTimeout(timeout);
      cleanup();
      resolve(null);
    };
  });
}

export const VideoGalleryPanel: React.FC<VideoGalleryPanelProps> = ({
  isAdmin,
  isTeacher,
  isParent,
  userId,
  schoolProfile,
  classrooms,
  activities,
  categories,
  onRefresh,
  onError,
  onNotice,
}) => {
  const isStaff = isAdmin || isTeacher;
  const brandName = schoolProfile?.name || SCHOOL_INFO.name;
  const brandShort = schoolProfile?.short_name || SCHOOL_INFO.shortName;
  const brandLogo = schoolProfile?.logo_url || SCHOOL_INFO.logoUrl;

  const [galleryTab, setGalleryTab] = useState<"PARENT_REAL" | "PROMO_SAMPLES">(
    isParent ? "PARENT_REAL" : "PROMO_SAMPLES"
  );
  const [videos, setVideos] = useState<ActivityMediaItem[]>([]);
  const [categoryFilter, setCategoryFilter] = useState("");
  const [classFilter, setClassFilter] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [searchQuery, setSearchQuery] = useState("");

  const [activeVideo, setActiveVideo] = useState<ActivityMediaItem | null>(null);
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [uploadForm, setUploadForm] = useState({
    activity_id: 0,
    title: "",
    caption: "",
    visibility: "PARENTS" as ActivityVisibility,
  });
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [thumbPreviewUrl, setThumbPreviewUrl] = useState<string>("");
  const [thumbBlob, setThumbBlob] = useState<Blob | null>(null);
  const [uploading, setUploading] = useState(false);

  const [editingVideo, setEditingVideo] = useState<ActivityMediaItem | null>(null);
  const [editForm, setEditForm] = useState({
    title: "",
    caption: "",
    visibility: "PARENTS" as ActivityVisibility,
    is_featured: false,
    is_published: true,
  });

  const loadVideos = async () => {
    try {
      const params = new URLSearchParams();
      params.set("media_type", "VIDEO");
      params.set("gallery_scope", galleryTab);
      if (categoryFilter) params.set("category", categoryFilter);
      if (classFilter) params.set("classroom_id", classFilter);
      if (dateFrom) params.set("date_from", dateFrom);
      if (dateTo) params.set("date_to", dateTo);
      const list = await apiRequest<ActivityMediaItem[]>(`/activities/media?${params.toString()}`);
      setVideos(list);
    } catch (err) {
      onError(err instanceof Error ? err.message : "Failed to load videos");
    }
  };

  useEffect(() => {
    loadVideos();
  }, [galleryTab, categoryFilter, classFilter, dateFrom, dateTo]);

  useEffect(() => {
    if (activities.length > 0 && uploadForm.activity_id === 0) {
      const preferred = activities.find((a) => !a.is_sample_illustrative) || activities[0];
      setUploadForm((prev) => ({ ...prev, activity_id: preferred.id }));
    }
  }, [activities]);

  const handleVideoFilePick = async (file: File | null) => {
    setVideoFile(file);
    if (thumbPreviewUrl) URL.revokeObjectURL(thumbPreviewUrl);
    setThumbPreviewUrl("");
    setThumbBlob(null);
    if (!file) return;
    if (!uploadForm.title) {
      setUploadForm((prev) => ({
        ...prev,
        title: file.name.replace(/\.[^/.]+$/, "").replace(/[_-]+/g, " "),
      }));
    }
    const captured = await captureVideoThumbnail(file);
    if (captured) {
      setThumbBlob(captured);
      setThumbPreviewUrl(URL.createObjectURL(captured));
    }
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!videoFile || !uploadForm.activity_id) {
      onError("Select a target activity and a video file (MP4, WebM, MOV, OGG).");
      return;
    }
    onError("");
    onNotice("");
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("files", videoFile);
      if (thumbBlob) {
        fd.append("thumbnail", thumbBlob, "thumbnail.jpg");
      }
      fd.append("title_prefix", uploadForm.title.trim());
      fd.append("caption", uploadForm.caption.trim());
      fd.append("visibility", uploadForm.visibility);

      await apiRequest<ActivityMediaItem[]>(`/activities/${uploadForm.activity_id}/upload`, {
        method: "POST",
        body: fd,
      });

      setShowUploadModal(false);
      setVideoFile(null);
      setThumbBlob(null);
      if (thumbPreviewUrl) URL.revokeObjectURL(thumbPreviewUrl);
      setThumbPreviewUrl("");
      setUploadForm((prev) => ({ ...prev, title: "", caption: "" }));
      setGalleryTab("PARENT_REAL");
      onNotice(
        isAdmin
          ? "Activity video uploaded and published!"
          : "Activity video uploaded! Pending Admin/Principal approval."
      );
      await Promise.all([loadVideos(), onRefresh()]);
    } catch (err) {
      onError(err instanceof Error ? err.message : "Failed to upload video");
    } finally {
      setUploading(false);
    }
  };

  const openEditModal = (vid: ActivityMediaItem) => {
    setEditingVideo(vid);
    setEditForm({
      title: vid.title,
      caption: vid.caption,
      visibility: vid.visibility,
      is_featured: vid.is_featured,
      is_published: vid.is_published,
    });
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingVideo) return;
    onError("");
    try {
      await apiRequest<ActivityMediaItem>(`/activities/media/${editingVideo.id}`, {
        method: "PATCH",
        body: JSON.stringify(editForm),
      });
      setEditingVideo(null);
      onNotice("Video details updated.");
      await Promise.all([loadVideos(), onRefresh()]);
    } catch (err) {
      onError(err instanceof Error ? err.message : "Failed to update video");
    }
  };

  const handleDeleteVideo = async (vid: ActivityMediaItem) => {
    onError("");
    try {
      await apiRequest<{ message: string }>(`/activities/media/${vid.id}`, { method: "DELETE" });
      if (activeVideo?.id === vid.id) setActiveVideo(null);
      onNotice(`Deleted video '${vid.title}'.`);
      await Promise.all([loadVideos(), onRefresh()]);
    } catch (err) {
      onError(err instanceof Error ? err.message : "Failed to delete video");
    }
  };

  const visibleVideos = videos.filter((v) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      v.title.toLowerCase().includes(q) ||
      v.category.toLowerCase().includes(q) ||
      v.activity_title.toLowerCase().includes(q)
    );
  });

  const formatSize = (bytes: number) =>
    bytes > 0 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : "Animated HD Reel";

  return (
    <div className="space-y-4">
      {/* Gallery Mode Switcher & Upload Button */}
      <div className="glass-panel rounded-3xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-2xl bg-slate-100 p-1 text-xs font-bold">
          <button
            type="button"
            onClick={() => setGalleryTab("PARENT_REAL")}
            className={`rounded-xl px-3.5 py-1.5 transition ${
              galleryTab === "PARENT_REAL"
                ? "bg-emerald-600 text-white shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            {isParent ? "My Child's Activity Videos" : "Parent Gallery (Actual Videos)"}
          </button>
          <button
            type="button"
            onClick={() => setGalleryTab("PROMO_SAMPLES")}
            className={`rounded-xl px-3.5 py-1.5 transition ${
              galleryTab === "PROMO_SAMPLES"
                ? "bg-amber-500 text-white shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            3D Animated Sample Videos
          </button>
        </div>

        {isStaff && (
          <button
            type="button"
            onClick={() => setShowUploadModal(true)}
            className="glass-btn-primary inline-flex items-center gap-1.5 rounded-2xl px-4 py-2 text-xs font-bold"
          >
            <Upload className="h-3.5 w-3.5" /> Upload Activity Video (MP4 / WebM)
          </button>
        )}
      </div>

      {galleryTab === "PROMO_SAMPLES" && (
        <div className="rounded-2xl bg-amber-500/15 border border-amber-300/80 px-4 py-2.5 text-xs font-semibold text-amber-950 flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-amber-600 shrink-0" />
          <span>
            <strong>Animated Illustrative Videos:</strong> Interactive 3D cartoon preschool reels
            branded with {brandName}&apos;s logo &amp; name—clearly separated from actual school
            recordings.
          </span>
        </div>
      )}

      {/* Filters */}
      <div className="glass-panel rounded-3xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="relative">
          <Search className="h-4 w-4 text-blue-600 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search video title or category..."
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
          <option value="">All 15 Categories</option>
          {categories.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>
        <select
          value={classFilter}
          onChange={(e) => setClassFilter(e.target.value)}
          className="glass-input rounded-2xl px-3 py-2 text-xs"
        >
          <option value="">All Classes / School-Wide</option>
          {classrooms.map((c) => (
            <option key={c.id} value={String(c.id)}>
              {c.program_level} · {c.name}
            </option>
          ))}
        </select>
        <input
          type="date"
          value={dateFrom}
          onChange={(e) => setDateFrom(e.target.value)}
          className="glass-input rounded-2xl px-3 py-2 text-xs"
        />
        <input
          type="date"
          value={dateTo}
          onChange={(e) => setDateTo(e.target.value)}
          className="glass-input rounded-2xl px-3 py-2 text-xs"
        />
      </div>

      {/* Video Cards Grid */}
      {visibleVideos.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {visibleVideos.map((vid) => {
            const thumbSrc = vid.thumbnail_url ? authMediaUrl(vid.thumbnail_url) : "";
            const isAnimated = vid.file_url.startsWith("animated://");
            return (
              <div
                key={vid.id}
                className="glass-panel rounded-3xl overflow-hidden transition hover:-translate-y-1 hover:shadow-xl flex flex-col justify-between"
              >
                <div
                  onClick={() => setActiveVideo(vid)}
                  className="relative h-52 bg-slate-900 cursor-pointer group overflow-hidden"
                >
                  {thumbSrc ? (
                    <img
                      src={thumbSrc}
                      alt={vid.title}
                      className="h-full w-full object-cover opacity-90 group-hover:scale-105 transition duration-500"
                    />
                  ) : (
                    <div className="h-full w-full flex flex-col items-center justify-center bg-gradient-to-br from-blue-900 to-indigo-950 text-white">
                      <Film className="h-10 w-10 text-sky-300" />
                      <span className="text-xs font-bold mt-2">{vid.category}</span>
                    </div>
                  )}

                  {/* Top-left Logo Badge */}
                  <div className="pointer-events-none absolute top-2.5 left-2.5 flex items-center gap-1.5 rounded-full bg-white/90 px-2 py-1 border border-white shadow">
                    <img src={brandLogo} alt={brandName} className="h-5 w-5 rounded-full object-cover" />
                    <span className="school-brand-font text-xs text-blue-950 pr-1 leading-none">
                      {brandShort}
                    </span>
                  </div>

                  {/* Top-right Tag */}
                  <div className="absolute top-2.5 right-2.5 flex flex-col items-end gap-1">
                    {vid.is_sample_illustrative ? (
                      <span className="rounded-full bg-amber-500/95 text-white px-2.5 py-0.5 text-[10px] font-extrabold">
                        Animated Sample
                      </span>
                    ) : (
                      <span className="rounded-full bg-emerald-600/95 text-white px-2.5 py-0.5 text-[10px] font-extrabold">
                        School Video
                      </span>
                    )}
                    {vid.is_featured && (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-indigo-600/95 text-white px-2 py-0.5 text-[10px] font-bold">
                        <Star className="h-2.5 w-2.5 fill-amber-300 text-amber-300" /> Featured
                      </span>
                    )}
                  </div>

                  {/* Center Play Button */}
                  <div className="absolute inset-0 flex items-center justify-center bg-slate-950/25 group-hover:bg-slate-950/40 transition">
                    <div className="h-14 w-14 rounded-full bg-white/95 text-blue-700 flex items-center justify-center shadow-2xl group-hover:scale-110 transition">
                      <Play className="h-6 w-6 fill-blue-700 ml-0.5" />
                    </div>
                  </div>

                  <span className="absolute bottom-2.5 right-2.5 rounded-full bg-slate-950/75 text-white px-2.5 py-0.5 text-[10px] font-bold">
                    {formatSize(vid.file_size_bytes)}
                  </span>
                </div>

                <div className="p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[10px] font-extrabold uppercase text-blue-700 truncate">
                        {vid.category} · {vid.program_level}
                      </p>
                      <h4 className="font-extrabold text-sm text-slate-900 truncate">{vid.title}</h4>
                    </div>
                    {!isParent && <StatusBadge value={vid.approval_status} />}
                  </div>
                  {vid.caption && <p className="text-xs text-slate-600 line-clamp-2">{vid.caption}</p>}
                  <div className="flex items-center justify-between pt-2 border-t border-white/70 text-[11px] text-slate-500">
                    <span>{vid.activity_date || vid.created_at.slice(0, 10)}</span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setActiveVideo(vid)}
                        className="inline-flex items-center gap-1 rounded-lg bg-blue-50 border border-blue-200 px-2.5 py-1 text-[11px] font-bold text-blue-800 hover:bg-blue-100"
                      >
                        <Play className="h-3 w-3" /> Watch
                      </button>
                      {!isAnimated && (
                        <a
                          href={authMediaUrl(vid.file_url)}
                          download={`${vid.title.replace(/[^a-z0-9]+/gi, "_")}.mp4`}
                          className="rounded-lg bg-slate-50 border border-slate-200 p-1 text-slate-700 hover:bg-white"
                          title="Download video"
                        >
                          <Download className="h-3 w-3" />
                        </a>
                      )}
                      {(isAdmin ||
                        (isTeacher &&
                          vid.uploaded_by === userId &&
                          vid.approval_status !== "APPROVED")) && (
                        <>
                          <button
                            type="button"
                            onClick={() => openEditModal(vid)}
                            className="rounded-lg bg-white border border-slate-200 p-1 text-slate-700"
                            title="Edit video"
                          >
                            <Pencil className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteVideo(vid)}
                            className="rounded-lg bg-rose-500/15 border border-rose-300 p-1 text-rose-800"
                            title="Delete video"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="glass-panel rounded-3xl p-10 text-center space-y-2">
          <Video className="h-9 w-9 text-blue-500 mx-auto" />
          <p className="text-sm font-bold text-slate-700">
            {galleryTab === "PARENT_REAL"
              ? "No actual school activity videos uploaded for this view yet."
              : "No animated sample videos match your filters."}
          </p>
          <p className="text-xs text-slate-500">
            {galleryTab === "PARENT_REAL" &&
              "Switch to '3D Animated Sample Videos' to watch the branded animated reels, or upload an MP4/WebM activity recording."}
          </p>
        </div>
      )}

      {/* Video Player Modal */}
      {activeVideo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-md p-4 overflow-y-auto">
          <div className="max-w-4xl w-full">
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
                <div className="flex items-center justify-between px-5 py-3 bg-slate-900 border-b border-white/10">
                  <div className="flex items-center gap-3">
                    <img
                      src={brandLogo}
                      alt={brandName}
                      className="h-9 w-9 rounded-full object-cover border border-sky-300"
                    />
                    <div>
                      <p className="school-brand-font text-lg text-white leading-none">{brandName}</p>
                      <p className="text-[11px] text-sky-300 mt-0.5">
                        {activeVideo.title} · {activeVideo.program_level}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveVideo(null)}
                    className="rounded-full p-1.5 text-slate-300 hover:bg-white/10"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <div className="relative bg-black">
                  <video
                    src={authMediaUrl(activeVideo.file_url)}
                    poster={activeVideo.thumbnail_url ? authMediaUrl(activeVideo.thumbnail_url) : undefined}
                    controls
                    autoPlay
                    playsInline
                    className="w-full max-h-[68vh]"
                  />
                  <div className="pointer-events-none absolute top-3 left-3 flex items-center gap-1.5 rounded-full bg-white/80 px-2.5 py-1">
                    <img src={brandLogo} alt="" className="h-5 w-5 rounded-full object-cover" />
                    <span className="school-brand-font text-xs text-blue-950">{brandShort}</span>
                  </div>
                </div>

                <div className="px-5 py-3 bg-slate-900 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <p className="text-slate-300">
                    {activeVideo.caption || activeVideo.activity_title} ·{" "}
                    {activeVideo.activity_date}
                  </p>
                  <a
                    href={authMediaUrl(activeVideo.file_url)}
                    download={`${activeVideo.title.replace(/[^a-z0-9]+/gi, "_")}.mp4`}
                    className="glass-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-1.5 text-xs font-bold"
                  >
                    <Download className="h-3.5 w-3.5" /> Download Video
                  </a>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Upload Video Modal */}
      {isStaff && showUploadModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <form
            onSubmit={handleUploadSubmit}
            className="glass-panel bg-white/95 rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-slate-900 text-lg flex items-center gap-2">
                <Plus className="h-4 w-4 text-blue-600" /> Upload School Activity Video
              </h3>
              <button
                type="button"
                onClick={() => setShowUploadModal(false)}
                className="rounded-full p-1 text-slate-500"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 text-sm">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Target Activity Event
                </label>
                <select
                  value={uploadForm.activity_id}
                  onChange={(e) =>
                    setUploadForm({ ...uploadForm, activity_id: Number(e.target.value) })
                  }
                  className="glass-input w-full rounded-2xl px-3.5 py-2 text-xs"
                >
                  {activities.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.title} ({a.program_level})
                    </option>
                  ))}
                </select>
              </div>
              <input
                required
                placeholder="Video Title (e.g. Annual Day Welcome Dance)"
                value={uploadForm.title}
                onChange={(e) => setUploadForm({ ...uploadForm, title: e.target.value })}
                className="glass-input w-full rounded-2xl px-3.5 py-2 text-sm"
              />
              <textarea
                rows={2}
                placeholder="Video description..."
                value={uploadForm.caption}
                onChange={(e) => setUploadForm({ ...uploadForm, caption: e.target.value })}
                className="glass-input w-full rounded-2xl px-3.5 py-2 text-sm"
              />
              <select
                value={uploadForm.visibility}
                onChange={(e) =>
                  setUploadForm({
                    ...uploadForm,
                    visibility: e.target.value as ActivityVisibility,
                  })
                }
                className="glass-input w-full rounded-2xl px-3.5 py-2 text-sm"
              >
                <option value="PARENTS">Parents (Class / School-Wide)</option>
                <option value="PUBLIC_PROMO">Public Promotion (Approval Required)</option>
                <option value="ADMIN_ONLY">Admin Only</option>
              </select>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Video File (MP4, WebM, MOV, OGG · Max 50 MB)
                </label>
                <input
                  type="file"
                  required
                  accept="video/mp4,video/webm,video/quicktime,video/ogg,.mp4,.webm,.mov,.m4v,.ogg"
                  onChange={(e) => handleVideoFilePick(e.target.files?.[0] || null)}
                  className="glass-input w-full rounded-2xl px-3 py-1.5 text-xs"
                />
              </div>
              {thumbPreviewUrl && (
                <div className="rounded-2xl border border-slate-200 p-2 bg-slate-50 flex items-center gap-3">
                  <img
                    src={thumbPreviewUrl}
                    alt="Auto-captured poster"
                    className="h-14 w-24 rounded-xl object-cover"
                  />
                  <span className="text-xs font-semibold text-emerald-800">
                    Auto-captured video thumbnail ready!
                  </span>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowUploadModal(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={uploading}
                className="glass-btn-primary rounded-xl px-4 py-2 text-xs font-bold disabled:opacity-50"
              >
                {uploading ? "Uploading..." : "Upload Video"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Edit Video Modal */}
      {editingVideo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-sm p-4">
          <form
            onSubmit={handleSaveEdit}
            className="glass-panel bg-white/95 rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-slate-900">Edit Video Details</h3>
              <button
                type="button"
                onClick={() => setEditingVideo(null)}
                className="rounded-full p-1 text-slate-500"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 text-sm">
              <input
                required
                value={editForm.title}
                onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                className="glass-input w-full rounded-2xl px-3.5 py-2 text-sm"
              />
              <textarea
                rows={2}
                value={editForm.caption}
                onChange={(e) => setEditForm({ ...editForm, caption: e.target.value })}
                className="glass-input w-full rounded-2xl px-3.5 py-2 text-sm"
              />
              <select
                value={editForm.visibility}
                onChange={(e) =>
                  setEditForm({
                    ...editForm,
                    visibility: e.target.value as ActivityVisibility,
                  })
                }
                className="glass-input w-full rounded-2xl px-3.5 py-2 text-sm"
              >
                <option value="PARENTS">Parents</option>
                <option value="PUBLIC_PROMO">Public Promotion</option>
                <option value="ADMIN_ONLY">Admin Only</option>
              </select>
              {isAdmin && (
                <div className="flex gap-4 text-xs font-bold text-slate-700">
                  <label className="inline-flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={editForm.is_featured}
                      onChange={(e) =>
                        setEditForm({ ...editForm, is_featured: e.target.checked })
                      }
                    />
                    Featured
                  </label>
                  <label className="inline-flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={editForm.is_published}
                      onChange={(e) =>
                        setEditForm({ ...editForm, is_published: e.target.checked })
                      }
                    />
                    Published
                  </label>
                </div>
              )}
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingVideo(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700"
              >
                Cancel
              </button>
              <button type="submit" className="glass-btn-primary rounded-xl px-4 py-2 text-xs font-bold">
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
