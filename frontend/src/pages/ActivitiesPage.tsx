import React, { useEffect, useState } from "react";
import {
  Camera,
  CheckCircle2,
  Download,
  Film,
  Grid,
  Image as ImageIcon,
  LayoutDashboard,
  LayoutGrid,
  Maximize2,
  Pencil,
  Plus,
  Search,
  Settings2,
  ShieldAlert,
  Sparkles,
  Star,
  Trash2,
  Upload,
  Video,
  X,
  XCircle,
} from "lucide-react";
import { apiRequest, authMediaUrl } from "../api/client";
import { MyChildActivitiesPanel } from "../components/MyChildActivitiesPanel";
import { PageHeroBanner } from "../components/PageHeroBanner";
import { PromotionStudioPanel } from "../components/PromotionStudioPanel";
import { StatusBadge } from "../components/StatusBadge";
import { VideoGalleryPanel } from "../components/VideoGalleryPanel";
import { SCHOOL_INFO } from "../constants/school";
import { useAuth } from "../context/AuthContext";
import type {
  ActivitiesSubTab,
  ActivityDashboardStats,
  ActivityMediaItem,
  ActivityVisibility,
  Classroom,
  SchoolActivityItem,
  SchoolProfileInfo,
} from "../types";

export const ActivitiesPage: React.FC<{ initialSubTab?: ActivitiesSubTab }> = ({
  initialSubTab,
}) => {
  const { user } = useAuth();
  const isAdmin = user?.role === "ADMIN";
  const isTeacher = user?.role === "TEACHER";
  const isStaff = isAdmin || isTeacher;
  const isParent = user?.role === "PARENT";

  const [subTab, setSubTab] = useState<ActivitiesSubTab>(initialSubTab || "dashboard");
  const [schoolProfile, setSchoolProfile] = useState<SchoolProfileInfo | null>(null);
  const [dashboard, setDashboard] = useState<ActivityDashboardStats | null>(null);
  const [activities, setActivities] = useState<SchoolActivityItem[]>([]);
  const [photos, setPhotos] = useState<ActivityMediaItem[]>([]);
  const [classrooms, setClassrooms] = useState<Classroom[]>([]);

  // Separate galleries: Parent Gallery (actual real photos) vs Illustrative Promo Showcase
  const [galleryTab, setGalleryTab] = useState<"PARENT_REAL" | "PROMO_SAMPLES">(
    isParent ? "PARENT_REAL" : "PROMO_SAMPLES"
  );
  const [layoutMode, setLayoutMode] = useState<"grid" | "masonry">("grid");
  const [categoryFilter, setCategoryFilter] = useState<string>("");
  const [classFilter, setClassFilter] = useState<string>("");
  const [dateFrom, setDateFrom] = useState<string>("");
  const [dateTo, setDateTo] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState<string>("");

  const [lightboxPhoto, setLightboxPhoto] = useState<ActivityMediaItem | null>(null);
  const [editingPhoto, setEditingPhoto] = useState<ActivityMediaItem | null>(null);
  const [editPhotoForm, setEditPhotoForm] = useState({
    title: "",
    caption: "",
    visibility: "PARENTS" as ActivityVisibility,
    is_featured: false,
    is_published: true,
  });

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [createForm, setCreateForm] = useState({
    title: "",
    category: "Drawing and Colouring Activities",
    description: "",
    activity_date: new Date().toISOString().slice(0, 10),
    classroom_id: "",
    visibility: "PARENTS" as ActivityVisibility,
    is_featured: false,
  });
  const [createFiles, setCreateFiles] = useState<File[]>([]);

  const [uploadTargetId, setUploadTargetId] = useState<number>(0);
  const [quickUploadFiles, setQuickUploadFiles] = useState<File[]>([]);
  const [quickUploadCaption, setQuickUploadCaption] = useState("");
  const [rejectModalId, setRejectModalId] = useState<number | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const brandName = schoolProfile?.name || SCHOOL_INFO.name;
  const brandLogo = schoolProfile?.logo_url || SCHOOL_INFO.logoUrl;

  const loadAll = async () => {
    try {
      const params = new URLSearchParams();
      params.set("gallery_scope", galleryTab);
      if (categoryFilter) params.set("category", categoryFilter);
      if (classFilter) params.set("classroom_id", classFilter);
      if (dateFrom) params.set("date_from", dateFrom);
      if (dateTo) params.set("date_to", dateTo);

      const photoParams = new URLSearchParams(params);
      photoParams.set("media_type", "PHOTO");

      const [profile, dash, actList, mediaList, roomList] = await Promise.all([
        apiRequest<SchoolProfileInfo>("/school-info"),
        apiRequest<ActivityDashboardStats>("/activities/dashboard"),
        apiRequest<SchoolActivityItem[]>(
          `/activities?gallery_scope=ALL${categoryFilter ? `&category=${encodeURIComponent(categoryFilter)}` : ""}${searchQuery ? `&search=${encodeURIComponent(searchQuery)}` : ""}`
        ),
        apiRequest<ActivityMediaItem[]>(`/activities/media?${photoParams.toString()}`),
        apiRequest<Classroom[]>("/classrooms"),
      ]);
      setSchoolProfile(profile);
      setDashboard(dash);
      setActivities(actList);
      setPhotos(mediaList);
      setClassrooms(roomList);
      if (actList.length > 0 && uploadTargetId === 0) {
        const firstReal = actList.find((a) => !a.is_sample_illustrative) || actList[0];
        setUploadTargetId(firstReal.id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load activities & gallery");
    }
  };

  useEffect(() => {
    if (initialSubTab) setSubTab(initialSubTab);
  }, [initialSubTab]);

  useEffect(() => {
    loadAll();
  }, [galleryTab, categoryFilter, classFilter, dateFrom, dateTo, searchQuery, user?.role]);

  const handleSeedSamples = async () => {
    setError("");
    setNotice("");
    try {
      await apiRequest<SchoolActivityItem[]>("/activities/seed-samples", { method: "POST" });
      setNotice("Refreshed all 8 3D cartoon illustrative preschool sample activities.");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load sample showcase");
    }
  };

  const handleCreateActivity = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setNotice("");
    setBusy(true);
    try {
      const created = await apiRequest<SchoolActivityItem>("/activities", {
        method: "POST",
        body: JSON.stringify({
          title: createForm.title,
          category: createForm.category,
          description: createForm.description,
          activity_date: createForm.activity_date,
          classroom_id: createForm.classroom_id ? Number(createForm.classroom_id) : null,
          visibility: createForm.visibility,
          is_featured: isAdmin ? createForm.is_featured : false,
          is_published: isAdmin,
          is_sample_illustrative: false,
        }),
      });

      if (createFiles.length > 0) {
        const fd = new FormData();
        createFiles.forEach((f) => fd.append("files", f));
        fd.append("title_prefix", created.title);
        fd.append("caption", createForm.description);
        fd.append("visibility", createForm.visibility);
        await apiRequest<ActivityMediaItem[]>(`/activities/${created.id}/upload`, {
          method: "POST",
          body: fd,
        });
      }

      setShowCreateForm(false);
      setCreateForm((prev) => ({ ...prev, title: "", description: "" }));
      setCreateFiles([]);
      setNotice(
        isAdmin
          ? `Activity '${created.title}' published to School Activities.`
          : `Activity '${created.title}' uploaded! Waiting for Admin/Principal approval.`
      );
      setGalleryTab("PARENT_REAL");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save activity");
    } finally {
      setBusy(false);
    }
  };

  const handleQuickUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadTargetId || quickUploadFiles.length === 0) {
      setError("Select an activity and at least one photo file to upload.");
      return;
    }
    setError("");
    setNotice("");
    setBusy(true);
    try {
      const fd = new FormData();
      quickUploadFiles.forEach((f) => fd.append("files", f));
      if (quickUploadCaption.trim()) fd.append("caption", quickUploadCaption.trim());
      const uploaded = await apiRequest<ActivityMediaItem[]>(
        `/activities/${uploadTargetId}/upload`,
        {
          method: "POST",
          body: fd,
        }
      );
      setQuickUploadFiles([]);
      setQuickUploadCaption("");
      setNotice(
        `Uploaded ${uploaded.length} file(s)${isTeacher ? " (Pending Admin approval)" : ""}.`
      );
      setGalleryTab("PARENT_REAL");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  };

  const handleReviewActivity = async (
    actId: number,
    decision: "APPROVED" | "REJECTED",
    note = ""
  ) => {
    setError("");
    setNotice("");
    try {
      await apiRequest<SchoolActivityItem>(`/activities/${actId}/review`, {
        method: "POST",
        body: JSON.stringify({ decision, review_note: note, publish: decision === "APPROVED" }),
      });
      setRejectModalId(null);
      setRejectReason("");
      setNotice(
        decision === "APPROVED"
          ? "Activity & uploaded media approved and published."
          : "Activity marked Rejected with review note."
      );
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to review activity");
    }
  };

  const handleToggleFeatured = async (act: SchoolActivityItem) => {
    setError("");
    try {
      await apiRequest<SchoolActivityItem>(`/activities/${act.id}`, {
        method: "PATCH",
        body: JSON.stringify({ is_featured: !act.is_featured }),
      });
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update featured status");
    }
  };

  const handleTogglePublish = async (act: SchoolActivityItem) => {
    setError("");
    try {
      await apiRequest<SchoolActivityItem>(`/activities/${act.id}`, {
        method: "PATCH",
        body: JSON.stringify({ is_published: !act.is_published }),
      });
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update publish status");
    }
  };

  const handleDeleteActivity = async (act: SchoolActivityItem) => {
    setError("");
    try {
      await apiRequest<{ message: string }>(`/activities/${act.id}`, { method: "DELETE" });
      setNotice(`Removed '${act.title}'.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete activity");
    }
  };

  const openPhotoEdit = (item: ActivityMediaItem) => {
    setEditingPhoto(item);
    setEditPhotoForm({
      title: item.title,
      caption: item.caption,
      visibility: item.visibility,
      is_featured: item.is_featured,
      is_published: item.is_published,
    });
  };

  const handleSavePhotoEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPhoto) return;
    setError("");
    try {
      await apiRequest<ActivityMediaItem>(`/activities/media/${editingPhoto.id}`, {
        method: "PATCH",
        body: JSON.stringify(editPhotoForm),
      });
      setEditingPhoto(null);
      setNotice("Photo details updated.");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update photo");
    }
  };

  const handleDeletePhoto = async (item: ActivityMediaItem) => {
    setError("");
    try {
      await apiRequest<{ message: string }>(`/activities/media/${item.id}`, { method: "DELETE" });
      if (lightboxPhoto?.id === item.id) setLightboxPhoto(null);
      setNotice(`Deleted photo '${item.title}'.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete photo");
    }
  };

  const categories = dashboard?.categories_catalog || [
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
  ];

  const subMenus: {
    id: ActivitiesSubTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    roles?: Array<"ADMIN" | "TEACHER" | "PARENT">;
  }[] = [
    {
      id: "dashboard",
      label: isParent ? "My Child's Activities" : "Activities Dashboard",
      icon: LayoutDashboard,
    },
    {
      id: "photos",
      label: isParent ? "My Child's Activities & Photos" : "Photo Gallery",
      icon: Camera,
    },
    { id: "videos", label: "Video Gallery", icon: Video },
    {
      id: "promo",
      label: isStaff ? "School Promotion Studio" : "Promotional Videos",
      icon: Film,
    },
    { id: "manage", label: "Manage Activities", icon: Settings2, roles: ["ADMIN", "TEACHER"] },
  ];

  const visibleSubMenus = subMenus.filter(
    (s) => !s.roles || (user && s.roles.includes(user.role))
  );

  const filteredPhotos = photos.filter((p) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      p.title.toLowerCase().includes(q) ||
      p.activity_title.toLowerCase().includes(q) ||
      p.category.toLowerCase().includes(q)
    );
  });

  const renderPhotoCard = (item: ActivityMediaItem, masonry = false) => {
    const src = authMediaUrl(item.file_url);
    return (
      <div
        key={item.id}
        className={`group relative rounded-3xl overflow-hidden glass-panel transition duration-300 hover:-translate-y-1 hover:shadow-xl ${
          masonry ? "mb-4 break-inside-avoid" : ""
        }`}
      >
        <div
          onClick={() => setLightboxPhoto(item)}
          className="relative cursor-pointer overflow-hidden bg-slate-100"
        >
          <img
            src={src}
            alt={item.title}
            loading="lazy"
            className={`w-full object-cover transition duration-500 group-hover:scale-105 ${
              masonry ? "h-auto" : "h-52"
            }`}
          />

          {/* Top-left Official School Logo Corner Watermark */}
          <div className="pointer-events-none absolute top-2.5 left-2.5 flex items-center gap-1.5 rounded-full bg-white/85 backdrop-blur-md px-2 py-1 shadow-sm border border-white">
            <img
              src={brandLogo}
              alt={brandName}
              className="h-5 w-5 rounded-full object-cover"
            />
            <span className="school-brand-font text-xs text-blue-950 pr-1 leading-none">
              {schoolProfile?.short_name || SCHOOL_INFO.shortName}
            </span>
          </div>

          {/* Illustrative vs Real Moment Tag */}
          <div className="absolute top-2.5 right-2.5 flex flex-col items-end gap-1">
            {item.is_sample_illustrative ? (
              <span className="rounded-full bg-amber-500/90 text-white px-2.5 py-0.5 text-[10px] font-extrabold shadow">
                Illustrative Sample
              </span>
            ) : (
              <span className="rounded-full bg-emerald-600/90 text-white px-2.5 py-0.5 text-[10px] font-extrabold shadow">
                School Moment
              </span>
            )}
            {item.is_featured && (
              <span className="inline-flex items-center gap-0.5 rounded-full bg-indigo-600/90 text-white px-2 py-0.5 text-[10px] font-bold">
                <Star className="h-2.5 w-2.5 fill-amber-300 text-amber-300" /> Featured
              </span>
            )}
          </div>

          <div className="absolute bottom-2 right-2 opacity-0 group-hover:opacity-100 transition">
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-900/75 text-white px-2.5 py-1 text-[11px] font-bold">
              <Maximize2 className="h-3 w-3" /> Full View
            </span>
          </div>
        </div>

        <div className="p-4 space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-blue-700 truncate">
                {item.category} · {item.program_level}
              </p>
              <h4 className="font-extrabold text-sm text-slate-900 truncate">{item.title}</h4>
            </div>
            {!isParent && <StatusBadge value={item.approval_status} />}
          </div>
          {item.caption && <p className="text-xs text-slate-600 line-clamp-2">{item.caption}</p>}

          <div className="flex items-center justify-between pt-1 text-[11px] text-slate-500 border-t border-white/70">
            <span>{item.activity_date || item.created_at.slice(0, 10)}</span>
            <div className="flex items-center gap-1.5">
              <a
                href={authMediaUrl(item.file_url, true)}
                download={`${item.title.replace(/[^a-z0-9]+/gi, "_")}.jpg`}
                className="inline-flex items-center gap-1 rounded-lg bg-blue-50 border border-blue-200 px-2 py-1 text-[11px] font-bold text-blue-800 hover:bg-blue-100"
              >
                <Download className="h-3 w-3" /> Save
              </a>
              {(isAdmin || (isTeacher && item.uploaded_by === user?.id && item.approval_status !== "APPROVED")) && (
                <>
                  <button
                    type="button"
                    onClick={() => openPhotoEdit(item)}
                    className="rounded-lg bg-white border border-slate-200 p-1 text-slate-700 hover:bg-slate-50"
                    title="Edit photo"
                  >
                    <Pencil className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeletePhoto(item)}
                    className="rounded-lg bg-rose-500/15 border border-rose-300 p-1 text-rose-800 hover:bg-rose-500/25"
                    title="Delete photo"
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
  };

  return (
    <div className="space-y-6">
      <PageHeroBanner
        eyebrow={isParent ? "Parent Portal · My Child's Activities" : "School Activities & Moments · Complete"}
        title={isParent ? "My Child's Activities & School Gallery" : "School Activities & Media Gallery"}
        subtitle={
          isParent
            ? "Explore joyful classroom moments, approved photos, and campus promotion highlights."
            : "Capture classroom photos & videos, curate 3D cartoon promotional highlights, and manage parent-visible galleries."
        }
        actions={
          isStaff ? (
            <div className="flex flex-wrap gap-2">
              {isAdmin && (
                <button
                  type="button"
                  onClick={handleSeedSamples}
                  className="inline-flex items-center gap-1.5 rounded-2xl bg-white/15 border border-white/25 px-3.5 py-2 text-xs font-bold text-white hover:bg-white/25 transition"
                >
                  <Sparkles className="h-4 w-4 text-amber-300" />
                  Refresh 3D Samples
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setSubTab("manage");
                  setShowCreateForm(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-2xl bg-gradient-to-r from-sky-400 to-blue-600 border border-white/30 px-4 py-2 text-xs sm:text-sm font-bold text-white shadow-lg hover:brightness-110 transition"
              >
                <Plus className="h-4 w-4" />
                Add Activity &amp; Upload
              </button>
            </div>
          ) : undefined
        }
        stats={[
          { label: "Total Activities", value: dashboard?.total_activities ?? 0, tone: "cyan" },
          { label: "Photos", value: dashboard?.total_photos ?? 0, tone: "emerald" },
          { label: "Videos", value: dashboard?.total_videos ?? 0, tone: "amber" },
          {
            label: isAdmin ? "Pending Approval" : "Featured Highlights",
            value: isAdmin ? dashboard?.pending_approval_count ?? 0 : dashboard?.featured_count ?? 0,
            tone: "cyan",
          },
        ]}
      />

      {error && (
        <div className="rounded-2xl bg-rose-500/15 border border-rose-300/70 px-4 py-2.5 text-sm font-semibold text-rose-800">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-2xl bg-emerald-500/15 border border-emerald-300/70 px-4 py-2.5 text-sm font-semibold text-emerald-900 flex items-center justify-between">
          <span>{notice}</span>
          <button onClick={() => setNotice("")} className="text-xs underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Submenu Navigation */}
      <div className="flex flex-wrap gap-2">
        {visibleSubMenus.map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2 text-xs sm:text-sm font-bold transition ${
                active ? "glass-btn-primary shadow-md" : "glass-panel text-slate-700 hover:bg-white"
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* 1. ACTIVITIES DASHBOARD (Dedicated Parent Experience vs Staff Executive Dashboard) */}
      {subTab === "dashboard" && isParent && (
        <MyChildActivitiesPanel
          schoolProfile={schoolProfile}
          onOpenPhotos={() => {
            setGalleryTab("PARENT_REAL");
            setSubTab("photos");
          }}
          onOpenVideos={() => setSubTab("videos")}
          onOpenPromos={() => setSubTab("promo")}
          onError={setError}
        />
      )}
      {subTab === "dashboard" && !isParent && (
        <div className="space-y-5">
          {/* Dynamic School Branding Banner + Clear Separation Notice */}
          <div className="glass-panel rounded-3xl p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <img
                src={brandLogo}
                alt={brandName}
                className="h-14 w-14 rounded-full object-cover border-2 border-blue-200 shadow-sm shrink-0"
              />
              <div>
                <h3 className="school-brand-font text-2xl text-blue-950 leading-none">{brandName}</h3>
                <p className="text-xs text-slate-600 mt-1">
                  {schoolProfile?.tagline || SCHOOL_INFO.tagline} · Separate{" "}
                  <strong>Parent Gallery</strong> (real approved classroom photos) &amp;{" "}
                  <strong>Promotion Showcase</strong> (3D cartoon illustrative samples).
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setGalleryTab("PARENT_REAL");
                  setSubTab("photos");
                }}
                className="rounded-2xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white shadow hover:brightness-110"
              >
                Open Parent Gallery ({dashboard?.real_activities_count ?? 0})
              </button>
              <button
                type="button"
                onClick={() => {
                  setGalleryTab("PROMO_SAMPLES");
                  setSubTab("photos");
                }}
                className="rounded-2xl bg-amber-500 px-3.5 py-2 text-xs font-bold text-white shadow hover:brightness-110"
              >
                Open 3D Sample Showcase ({dashboard?.sample_activities_count ?? 0})
              </button>
            </div>
          </div>

          {/* Popular Categories */}
          {dashboard && dashboard.popular_categories.length > 0 && (
            <div className="glass-panel rounded-3xl p-4 space-y-2.5">
              <p className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                Popular Activity Categories
              </p>
              <div className="flex flex-wrap gap-2">
                {dashboard.popular_categories.map((cat) => (
                  <button
                    key={cat.category}
                    type="button"
                    onClick={() => {
                      setCategoryFilter(cat.category);
                      setSubTab("photos");
                    }}
                    className="glass-subcard rounded-2xl px-3 py-1.5 text-xs font-bold text-slate-800 hover:bg-white transition"
                  >
                    {cat.category}{" "}
                    <span className="ml-1 rounded-full bg-blue-100 text-blue-800 px-2 py-0.5 text-[10px]">
                      {cat.count}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Featured Activities */}
          {dashboard && dashboard.featured_activities.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <Star className="h-4 w-4 fill-amber-400 text-amber-500" />
                Featured Activities
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {dashboard.featured_activities.map((act) => {
                  const cover = act.media_items[0];
                  return (
                    <div
                      key={act.id}
                      onClick={() => {
                        if (cover) setLightboxPhoto(cover);
                      }}
                      className="glass-panel rounded-3xl overflow-hidden cursor-pointer hover:-translate-y-1 transition"
                    >
                      {cover && (
                        <div className="relative h-44 bg-slate-100">
                          <img
                            src={authMediaUrl(cover.file_url)}
                            alt={act.title}
                            className="h-full w-full object-cover"
                          />
                          <div className="absolute top-2.5 left-2.5 flex items-center gap-1 rounded-full bg-white/85 px-2 py-0.5 border border-white">
                            <img src={brandLogo} alt="" className="h-4 w-4 rounded-full object-cover" />
                            <span className="school-brand-font text-xs text-blue-950">
                              {schoolProfile?.short_name || SCHOOL_INFO.shortName}
                            </span>
                          </div>
                          {act.is_sample_illustrative && (
                            <span className="absolute top-2.5 right-2.5 rounded-full bg-amber-500/90 text-white px-2.5 py-0.5 text-[10px] font-extrabold">
                              Illustrative Sample
                            </span>
                          )}
                        </div>
                      )}
                      <div className="p-4 space-y-1">
                        <p className="text-[10px] font-extrabold uppercase text-blue-700">
                          {act.category} · {act.program_level}
                        </p>
                        <h4 className="font-extrabold text-sm text-slate-900">{act.title}</h4>
                        <p className="text-xs text-slate-600 line-clamp-2">{act.description}</p>
                        <p className="text-[11px] text-slate-400 pt-1">
                          {act.activity_date} · {act.photo_count} photo(s) · {act.video_count} video(s)
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Recently Added Activities */}
          <div className="glass-panel rounded-3xl p-5 space-y-3">
            <h3 className="text-base font-extrabold text-slate-900">Recently Added Activities</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {(dashboard?.recent_activities || []).map((act) => (
                <div
                  key={act.id}
                  className="glass-subcard rounded-2xl p-3.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase text-blue-700">
                      {act.category} · {act.activity_date}
                    </p>
                    <p className="font-extrabold text-sm text-slate-900 truncate">{act.title}</p>
                    <p className="text-xs text-slate-600 truncate">
                      {act.is_sample_illustrative
                        ? "AI-Generated Illustrative Sample"
                        : `${act.program_level} · Actual Event`}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setGalleryTab(act.is_sample_illustrative ? "PROMO_SAMPLES" : "PARENT_REAL");
                      setSubTab("photos");
                    }}
                    className="rounded-xl bg-blue-50 border border-blue-200 px-3 py-1.5 text-xs font-bold text-blue-800 shrink-0"
                  >
                    View
                  </button>
                </div>
              ))}
              {(dashboard?.recent_activities || []).length === 0 && (
                <p className="text-xs text-slate-500">
                  No real class activities uploaded yet.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 2. PHOTO GALLERY (Grid + Masonry, Parent Real vs Promo Illustrative) */}
      {subTab === "photos" && (
        <div className="space-y-4">
          {/* Separated Gallery Switcher */}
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
                {isParent ? "My Child's Real Activities" : "Parent Gallery (Actual Photos)"}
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
                3D Illustrative &amp; Promo Showcase
              </button>
            </div>

            <div className="flex items-center gap-2">
              <div className="inline-flex rounded-xl bg-white border border-slate-200 p-1 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setLayoutMode("grid")}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 ${
                    layoutMode === "grid" ? "bg-blue-600 text-white" : "text-slate-600"
                  }`}
                >
                  <Grid className="h-3.5 w-3.5" /> Grid
                </button>
                <button
                  type="button"
                  onClick={() => setLayoutMode("masonry")}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 ${
                    layoutMode === "masonry" ? "bg-blue-600 text-white" : "text-slate-600"
                  }`}
                >
                  <LayoutGrid className="h-3.5 w-3.5" /> Masonry
                </button>
              </div>
              {isStaff && (
                <button
                  type="button"
                  onClick={() => setSubTab("manage")}
                  className="glass-btn-primary inline-flex items-center gap-1.5 rounded-2xl px-3.5 py-1.5 text-xs font-bold"
                >
                  <Upload className="h-3.5 w-3.5" /> Upload Photos
                </button>
              )}
            </div>
          </div>

          {galleryTab === "PROMO_SAMPLES" && (
            <div className="rounded-2xl bg-amber-500/15 border border-amber-300/80 px-4 py-2.5 text-xs font-semibold text-amber-950 flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-amber-600 shrink-0" />
              <span>
                <strong>Illustrative Sample Gallery:</strong> These 3D cartoon scenes represent sample
                preschool activities and promotional visuals, clearly separated from actual school
                event photos.
              </span>
            </div>
          )}

          {/* Filters Bar */}
          <div className="glass-panel rounded-3xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="relative">
              <Search className="h-4 w-4 text-blue-600 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search title or category..."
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
          </div>

          {filteredPhotos.length > 0 ? (
            layoutMode === "grid" ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredPhotos.map((item) => renderPhotoCard(item, false))}
              </div>
            ) : (
              <div className="columns-1 sm:columns-2 lg:columns-3 gap-4">
                {filteredPhotos.map((item) => renderPhotoCard(item, true))}
              </div>
            )
          ) : (
            <div className="glass-panel rounded-3xl p-10 text-center space-y-2">
              <ImageIcon className="h-8 w-8 text-blue-500 mx-auto" />
              <p className="text-sm font-bold text-slate-700">
                {galleryTab === "PARENT_REAL"
                  ? "No actual school event photos uploaded for this view yet."
                  : "No matching photos found for these filters."}
              </p>
              <p className="text-xs text-slate-500">
                {galleryTab === "PARENT_REAL" &&
                  "Switch to '3D Illustrative & Promo Showcase' to preview the 3D cartoon scenes, or upload classroom photos from Manage Activities."}
              </p>
            </div>
          )}
        </div>
      )}

      {/* 3. VIDEO GALLERY (Phase 2) */}
      {subTab === "videos" && (
        <VideoGalleryPanel
          isAdmin={isAdmin}
          isTeacher={isTeacher}
          isParent={isParent}
          userId={user?.id}
          schoolProfile={schoolProfile}
          classrooms={classrooms}
          activities={activities}
          categories={categories}
          onRefresh={loadAll}
          onError={setError}
          onNotice={setNotice}
        />
      )}

      {/* 4. SCHOOL PROMOTION STUDIO (Phase 3) */}
      {subTab === "promo" && (
        <PromotionStudioPanel
          isAdmin={isAdmin}
          isTeacher={isTeacher}
          isParent={isParent}
          schoolProfile={schoolProfile}
          categories={categories}
          onRefresh={loadAll}
          onError={setError}
          onNotice={setNotice}
        />
      )}

      {/* 5. MANAGE ACTIVITIES & ADMIN CONTROLS (Staff Only) */}
      {subTab === "manage" && isStaff && (
        <div className="space-y-5">
          {/* Create Activity + Multi-Photo Upload Form */}
          <div className="glass-panel rounded-3xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  Create School Activity &amp; Upload Photos
                </h3>
                <p className="text-xs text-slate-600">
                  {isTeacher
                    ? "Teacher uploads require Admin/Principal approval before appearing in the Parent Gallery."
                    : "Admins can upload real moments, set visibility (Admin Only / Parents / Public Promo), and approve teacher uploads."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateForm((s) => !s)}
                className="glass-btn-primary inline-flex items-center gap-1.5 rounded-2xl px-4 py-2 text-xs font-bold"
              >
                <Plus className="h-3.5 w-3.5" />
                {showCreateForm ? "Close Form" : "New Activity Event"}
              </button>
            </div>

            {showCreateForm && (
              <form onSubmit={handleCreateActivity} className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2">
                <input
                  required
                  placeholder="Activity Title (e.g. Sankranti Kite & Cultural Day)"
                  value={createForm.title}
                  onChange={(e) => setCreateForm({ ...createForm, title: e.target.value })}
                  className="glass-input rounded-2xl px-3.5 py-2 text-sm"
                />
                <select
                  value={createForm.category}
                  onChange={(e) => setCreateForm({ ...createForm, category: e.target.value })}
                  className="glass-input rounded-2xl px-3.5 py-2 text-sm"
                >
                  {categories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <input
                  type="date"
                  required
                  value={createForm.activity_date}
                  onChange={(e) => setCreateForm({ ...createForm, activity_date: e.target.value })}
                  className="glass-input rounded-2xl px-3.5 py-2 text-sm"
                />
                <select
                  value={createForm.classroom_id}
                  onChange={(e) => setCreateForm({ ...createForm, classroom_id: e.target.value })}
                  className="glass-input rounded-2xl px-3.5 py-2 text-sm"
                >
                  <option value="">School-Wide (All Classes)</option>
                  {classrooms.map((c) => (
                    <option key={c.id} value={String(c.id)}>
                      {c.program_level} · {c.name}
                    </option>
                  ))}
                </select>
                <select
                  value={createForm.visibility}
                  onChange={(e) =>
                    setCreateForm({
                      ...createForm,
                      visibility: e.target.value as ActivityVisibility,
                    })
                  }
                  className="glass-input rounded-2xl px-3.5 py-2 text-sm"
                >
                  <option value="PARENTS">Parents (Authorized Class / School-Wide)</option>
                  <option value="PUBLIC_PROMO">Public Promotion (Requires Approval)</option>
                  <option value="ADMIN_ONLY">Admin Only (Internal Archive)</option>
                </select>
                {isAdmin ? (
                  <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 px-2">
                    <input
                      type="checkbox"
                      checked={createForm.is_featured}
                      onChange={(e) =>
                        setCreateForm({ ...createForm, is_featured: e.target.checked })
                      }
                    />
                    Mark as Featured Activity
                  </label>
                ) : (
                  <div />
                )}
                <textarea
                  rows={2}
                  placeholder="Describe what children learned and enjoyed..."
                  value={createForm.description}
                  onChange={(e) => setCreateForm({ ...createForm, description: e.target.value })}
                  className="glass-input rounded-2xl px-3.5 py-2 text-sm md:col-span-3"
                />
                <div className="md:col-span-2">
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Upload Multiple Photos (PNG / JPG / WebP)
                  </label>
                  <input
                    type="file"
                    multiple
                    accept="image/*,video/*"
                    onChange={(e) => setCreateFiles(Array.from(e.target.files || []))}
                    className="glass-input w-full rounded-2xl px-3 py-1.5 text-xs"
                  />
                </div>
                <div className="flex items-end justify-end">
                  <button
                    type="submit"
                    disabled={busy}
                    className="glass-btn-primary rounded-2xl px-5 py-2.5 text-xs font-bold disabled:opacity-50"
                  >
                    {busy ? "Saving..." : "Save Activity & Upload"}
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Quick Multi-Photo Upload to Existing Activity */}
          <form
            onSubmit={handleQuickUpload}
            className="glass-panel rounded-3xl p-5 grid grid-cols-1 md:grid-cols-4 gap-3 items-end"
          >
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                Add Photos to Existing Activity
              </label>
              <select
                value={uploadTargetId}
                onChange={(e) => setUploadTargetId(Number(e.target.value))}
                className="glass-input w-full rounded-2xl px-3 py-2 text-xs"
              >
                {activities.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.title} ({a.program_level})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                Select Photo(s)
              </label>
              <input
                type="file"
                multiple
                accept="image/*"
                onChange={(e) => setQuickUploadFiles(Array.from(e.target.files || []))}
                className="glass-input w-full rounded-2xl px-3 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                Caption (Optional)
              </label>
              <input
                placeholder="Caption for uploaded photos..."
                value={quickUploadCaption}
                onChange={(e) => setQuickUploadCaption(e.target.value)}
                className="glass-input w-full rounded-2xl px-3 py-2 text-xs"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="glass-btn-primary inline-flex items-center justify-center gap-1.5 rounded-2xl px-4 py-2 text-xs font-bold disabled:opacity-50"
            >
              <Upload className="h-3.5 w-3.5" />
              Upload Photos
            </button>
          </form>

          {/* Activities Management & Approval Table */}
          <div className="glass-panel rounded-3xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-white/60 text-xs font-bold uppercase text-slate-500 border-b border-white/80">
                  <tr>
                    <th className="px-4 py-3">Activity</th>
                    <th className="px-4 py-3">Class &amp; Date</th>
                    <th className="px-4 py-3">Media</th>
                    <th className="px-4 py-3">Visibility</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Controls</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/60">
                  {activities.map((act) => (
                    <tr key={act.id} className="hover:bg-white/45">
                      <td className="px-4 py-3">
                        <p className="font-bold text-slate-900">{act.title}</p>
                        <p className="text-[11px] text-blue-700 font-semibold">
                          {act.category}{" "}
                          {act.is_sample_illustrative && (
                            <span className="ml-1 rounded-full bg-amber-100 text-amber-900 px-2 py-0.5 text-[10px]">
                              3D Sample
                            </span>
                          )}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-700">
                        <p className="font-bold">{act.program_level}</p>
                        <p>{act.activity_date}</p>
                      </td>
                      <td className="px-4 py-3 text-xs font-bold text-slate-700">
                        {act.photo_count} Photos · {act.video_count} Videos
                      </td>
                      <td className="px-4 py-3 text-xs font-bold text-slate-700">{act.visibility}</td>
                      <td className="px-4 py-3 space-y-1">
                        <div className="flex flex-wrap gap-1">
                          <StatusBadge value={act.approval_status} />
                          <StatusBadge value={act.is_published ? "PUBLISHED" : "DRAFT"} />
                        </div>
                        {act.review_note && (
                          <p className="text-[11px] text-rose-700 flex items-center gap-1">
                            <ShieldAlert className="h-3 w-3 shrink-0" />
                            {act.review_note}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right space-x-1 whitespace-nowrap">
                        {isAdmin && (
                          <>
                            {act.approval_status !== "APPROVED" && (
                              <button
                                type="button"
                                onClick={() => handleReviewActivity(act.id, "APPROVED")}
                                className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white"
                              >
                                <CheckCircle2 className="h-3 w-3" /> Approve
                              </button>
                            )}
                            {act.approval_status !== "REJECTED" && (
                              <button
                                type="button"
                                onClick={() => {
                                  setRejectModalId(act.id);
                                  setRejectReason("");
                                }}
                                className="inline-flex items-center gap-1 rounded-xl bg-rose-600 px-2.5 py-1 text-[11px] font-bold text-white"
                              >
                                <XCircle className="h-3 w-3" /> Reject
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleToggleFeatured(act)}
                              className={`rounded-xl border px-2 py-1 text-[11px] font-bold ${
                                act.is_featured
                                  ? "bg-amber-100 border-amber-300 text-amber-900"
                                  : "bg-white border-slate-200 text-slate-600"
                              }`}
                            >
                              {act.is_featured ? "★ Featured" : "Feature"}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleTogglePublish(act)}
                              className="rounded-xl bg-blue-50 border border-blue-200 px-2 py-1 text-[11px] font-bold text-blue-800"
                            >
                              {act.is_published ? "Unpublish" : "Publish"}
                            </button>
                          </>
                        )}
                        {(isAdmin || (isTeacher && act.created_by === user?.id && act.approval_status !== "APPROVED")) && (
                          <button
                            type="button"
                            onClick={() => handleDeleteActivity(act)}
                            className="rounded-xl bg-rose-500/15 border border-rose-300 px-2 py-1 text-[11px] font-bold text-rose-800"
                          >
                            Delete
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Fullscreen Lightbox Modal */}
      {lightboxPhoto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-md p-4">
          <div className="relative max-w-4xl w-full rounded-3xl bg-white overflow-hidden shadow-2xl">
            <div className="flex items-center justify-between px-5 py-3 border-b border-slate-200 bg-slate-50">
              <div className="flex items-center gap-3">
                <img
                  src={brandLogo}
                  alt={brandName}
                  className="h-10 w-10 rounded-full object-cover border border-blue-200"
                />
                <div>
                  <p className="school-brand-font text-xl text-blue-950 leading-none">{brandName}</p>
                  <p className="text-[11px] font-bold text-blue-700 mt-0.5">
                    {lightboxPhoto.category} · {lightboxPhoto.program_level}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {lightboxPhoto.is_sample_illustrative && (
                  <span className="rounded-full bg-amber-100 border border-amber-300 px-2.5 py-0.5 text-[11px] font-extrabold text-amber-900">
                    Illustrative Sample · Not Actual Event Footage
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setLightboxPhoto(null)}
                  className="rounded-full p-1.5 text-slate-500 hover:bg-slate-200"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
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
                <Download className="h-3.5 w-3.5" /> Download Photo
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Edit Photo Modal */}
      {editingPhoto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-sm p-4">
          <form
            onSubmit={handleSavePhotoEdit}
            className="glass-panel bg-white/95 rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-slate-900">Edit Photo Details</h3>
              <button
                type="button"
                onClick={() => setEditingPhoto(null)}
                className="rounded-full p-1 text-slate-500"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 text-sm">
              <input
                required
                placeholder="Photo Title"
                value={editPhotoForm.title}
                onChange={(e) => setEditPhotoForm({ ...editPhotoForm, title: e.target.value })}
                className="glass-input w-full rounded-2xl px-3.5 py-2 text-sm"
              />
              <textarea
                rows={2}
                placeholder="Caption / Description"
                value={editPhotoForm.caption}
                onChange={(e) => setEditPhotoForm({ ...editPhotoForm, caption: e.target.value })}
                className="glass-input w-full rounded-2xl px-3.5 py-2 text-sm"
              />
              <select
                value={editPhotoForm.visibility}
                onChange={(e) =>
                  setEditPhotoForm({
                    ...editPhotoForm,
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
                      checked={editPhotoForm.is_featured}
                      onChange={(e) =>
                        setEditPhotoForm({ ...editPhotoForm, is_featured: e.target.checked })
                      }
                    />
                    Featured
                  </label>
                  <label className="inline-flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={editPhotoForm.is_published}
                      onChange={(e) =>
                        setEditPhotoForm({ ...editPhotoForm, is_published: e.target.checked })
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
                onClick={() => setEditingPhoto(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700"
              >
                Cancel
              </button>
              <button type="submit" className="glass-btn-primary rounded-xl px-4 py-2 text-xs font-bold">
                Save Photo
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Reject Reason Modal */}
      {isAdmin && rejectModalId !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-sm p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleReviewActivity(rejectModalId, "REJECTED", rejectReason);
            }}
            className="glass-panel bg-white/95 rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-slate-900">Reject Uploaded Activity</h3>
              <button
                type="button"
                onClick={() => setRejectModalId(null)}
                className="rounded-full p-1 text-slate-500"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <textarea
              required
              rows={3}
              placeholder="Explain why this upload is rejected..."
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              className="glass-input w-full rounded-2xl px-3.5 py-2 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectModalId(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white"
              >
                Confirm Rejection
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
