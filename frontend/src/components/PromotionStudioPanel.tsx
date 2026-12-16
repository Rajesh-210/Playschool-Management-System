import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Film,
  Music,
  Palette,
  Pencil,
  Play,
  Plus,
  Save,
  Smartphone,
  Sparkles,
  Star,
  Trash2,
  Tv,
  X,
  XCircle,
} from "lucide-react";
import { apiRequest, authMediaUrl } from "../api/client";
import { SCHOOL_INFO } from "../constants/school";
import {
  AnimatedPreschoolVideoPlayer,
  type AnimatedSceneSpec,
} from "./AnimatedPreschoolVideoPlayer";
import { StatusBadge } from "./StatusBadge";
import type {
  ActivityMediaItem,
  ActivityVisibility,
  PromoAspectRatio,
  PromoMusicStyle,
  PromoPalette,
  PromoSceneSpec,
  PromoStudioConfig,
  PromoTemplateItem,
  SchoolProfileInfo,
} from "../types";

const CHANNELS: { name: string; aspect: PromoAspectRatio; hint: string }[] = [
  { name: "Instagram Reels", aspect: "9:16", hint: "Vertical 9:16 Reel" },
  { name: "WhatsApp Status", aspect: "9:16", hint: "Vertical 9:16 Status" },
  { name: "YouTube Shorts", aspect: "9:16", hint: "Vertical 9:16 Short" },
  { name: "Facebook Posts", aspect: "16:9", hint: "Landscape 16:9 Post" },
  { name: "School Admission Campaigns", aspect: "16:9", hint: "Widescreen Promo" },
];

const SAMPLE_SCENE_LIBRARY: { label: string; image_url: string; defaultBadge: string; stickers: string[] }[] = [
  {
    label: "3D Classroom ABC & Numbers",
    image_url: "/samples/classroom-learning.jpg",
    defaultBadge: "Early Learning",
    stickers: ["🔤", "🔢", "⭐"],
  },
  {
    label: "3D Art & Colouring Corner",
    image_url: "/samples/art-craft.jpg",
    defaultBadge: "Art & Craft",
    stickers: ["🎨", "🖌️", "🌈"],
  },
  {
    label: "3D Dance, Music & Rhymes",
    image_url: "/samples/dance-music.jpg",
    defaultBadge: "Dance & Music",
    stickers: ["🎶", "💃", "✨"],
  },
  {
    label: "3D Montessori Toys & STEM",
    image_url: "/samples/educational-toys.jpg",
    defaultBadge: "STEM Play",
    stickers: ["🧩", "🧱", "💡"],
  },
  {
    label: "3D Story Corner & Puppets",
    image_url: "/samples/storytelling.jpg",
    defaultBadge: "Story Time",
    stickers: ["📚", "🦁", "💫"],
  },
  {
    label: "3D Sunny Playground & Sports",
    image_url: "/samples/outdoor-sports.jpg",
    defaultBadge: "Outdoor Sports",
    stickers: ["⚽", "🏃", "☀️"],
  },
  {
    label: "3D Cultural Festivals",
    image_url: "/samples/festival-celebrations.jpg",
    defaultBadge: "Festivals",
    stickers: ["🪔", "🌼", "🎉"],
  },
  {
    label: "3D Fancy Dress & Graduation",
    image_url: "/samples/graduation-fancydress.jpg",
    defaultBadge: "Celebration",
    stickers: ["🎓", "🎭", "🏆"],
  },
];

export function parsePromoConfig(raw?: string): PromoStudioConfig | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as PromoStudioConfig;
    if (parsed && Array.isArray(parsed.scenes) && parsed.scenes.length > 0) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function resolvePromoScenesForPlayer(scenes: PromoSceneSpec[]): AnimatedSceneSpec[] {
  return scenes.map((s) => ({
    imageUrl: s.image_url.startsWith("/api/") ? authMediaUrl(s.image_url) : s.image_url,
    caption: s.caption,
    badge: s.badge,
    stickers: s.stickers || [],
  }));
}

interface PromotionStudioPanelProps {
  isAdmin: boolean;
  isTeacher: boolean;
  isParent: boolean;
  schoolProfile: SchoolProfileInfo | null;
  categories: string[];
  onRefresh: () => Promise<void>;
  onError: (msg: string) => void;
  onNotice: (msg: string) => void;
}

export const PromotionStudioPanel: React.FC<PromotionStudioPanelProps> = ({
  isAdmin,
  isTeacher,
  isParent,
  schoolProfile,
  categories,
  onRefresh,
  onError,
  onNotice,
}) => {
  const isStaff = isAdmin || isTeacher;
  const brandName = schoolProfile?.name || SCHOOL_INFO.name;
  const brandShort = schoolProfile?.short_name || SCHOOL_INFO.shortName;
  const brandLogo = schoolProfile?.logo_url || SCHOOL_INFO.logoUrl;

  const [templates, setTemplates] = useState<PromoTemplateItem[]>([]);
  const [savedReels, setSavedReels] = useState<ActivityMediaItem[]>([]);
  const [realPhotos, setRealPhotos] = useState<ActivityMediaItem[]>([]);
  const [busy, setBusy] = useState(false);

  // Studio Editor State
  const [selectedTemplateId, setSelectedTemplateId] = useState("welcome-to-school");
  const [title, setTitle] = useState("Welcome to Edu Vedha International Play School");
  const [category, setCategory] = useState("Classroom Activities");
  const [channel, setChannel] = useState("Instagram Reels");
  const [aspectRatio, setAspectRatio] = useState<PromoAspectRatio>("9:16");
  const [colorPalette, setColorPalette] = useState<PromoPalette>("aurora-blue");
  const [musicStyle, setMusicStyle] = useState<PromoMusicStyle>("marimba");
  const [headline, setHeadline] = useState("Welcome to a Joyful World of Early Learning!");
  const [subheadline, setSubheadline] = useState(
    "Safe, caring & vibrant preschool classrooms for curious little minds"
  );
  const [ctaText, setCtaText] = useState("Visit Our Campus · Playgroup to 5th Std");
  const [description, setDescription] = useState("");
  const [showWatermark, setShowWatermark] = useState(true);
  const [isSampleIllustrative, setIsSampleIllustrative] = useState(true);
  const [visibility, setVisibility] = useState<ActivityVisibility>("PUBLIC_PROMO");
  const [isFeatured, setIsFeatured] = useState(true);
  const [publishImmediately, setPublishImmediately] = useState(isAdmin);
  const [scenes, setScenes] = useState<PromoSceneSpec[]>([
    {
      image_url: "/samples/classroom-learning.jpg",
      caption: "Bright, Safe & Welcoming Preschool Classrooms",
      badge: "Welcome",
      stickers: ["🏫", "🌟", "😊"],
    },
    {
      image_url: "/samples/educational-toys.jpg",
      caption: "Play-Based Montessori Corners Built for Wonder",
      badge: "Warm Spaces",
      stickers: ["🧸", "🧩", "✨"],
    },
    {
      image_url: "/samples/outdoor-sports.jpg",
      caption: "Smiles, Friendship & Happy Campus Mornings",
      badge: "Our Campus",
      stickers: ["☀️", "🌈", "🎈"],
    },
  ]);

  const [editingReel, setEditingReel] = useState<ActivityMediaItem | null>(null);
  const [playingReel, setPlayingReel] = useState<ActivityMediaItem | null>(null);
  const [rejectReelId, setRejectReelId] = useState<number | null>(null);
  const [rejectNote, setRejectNote] = useState("");
  const [newSceneAsset, setNewSceneAsset] = useState("/samples/art-craft.jpg");

  const loadStudioData = async () => {
    try {
      const [tpls, videoFeed, photoFeed] = await Promise.all([
        apiRequest<PromoTemplateItem[]>("/activities/promo/templates"),
        apiRequest<ActivityMediaItem[]>(
          `/activities/media?media_type=VIDEO&gallery_scope=${isParent ? "PROMO_SAMPLES" : "ALL"}`
        ),
        isStaff
          ? apiRequest<ActivityMediaItem[]>("/activities/media?media_type=PHOTO&gallery_scope=PARENT_REAL")
          : Promise.resolve([]),
      ]);
      setTemplates(tpls);
      // Show Studio creations plus any PUBLIC_PROMO video reels
      const promoVideos = videoFeed.filter(
        (m) =>
          m.mime_type === "video/promo-studio" ||
          m.file_url.startsWith("animated://studio/") ||
          m.visibility === "PUBLIC_PROMO"
      );
      setSavedReels(promoVideos);
      setRealPhotos(photoFeed.filter((p) => p.approval_status === "APPROVED"));
    } catch (err) {
      onError(err instanceof Error ? err.message : "Failed to load School Promotion Studio");
    }
  };

  useEffect(() => {
    loadStudioData();
  }, [isParent, isStaff]);

  const applyTemplate = (tpl: PromoTemplateItem) => {
    setEditingReel(null);
    setSelectedTemplateId(tpl.id);
    setTitle(`${tpl.name} · ${brandShort}`);
    setCategory(tpl.category);
    setChannel(tpl.recommended_channel);
    setAspectRatio(tpl.recommended_aspect);
    setColorPalette(tpl.palette);
    setMusicStyle(tpl.music_style);
    setHeadline(tpl.headline);
    setSubheadline(tpl.subheadline);
    setCtaText(tpl.cta_text);
    setDescription(tpl.description);
    setScenes(tpl.scenes.map((s) => ({ ...s, stickers: [...s.stickers] })));
    onNotice(`Loaded "${tpl.name}" template (${tpl.recommended_aspect} · ${tpl.recommended_channel}).`);
  };

  const handleLoadReelIntoEditor = (reel: ActivityMediaItem) => {
    const cfg = parsePromoConfig(reel.promo_config);
    if (!cfg) {
      onError("This reel uses a preset showcase and can be played or reviewed directly.");
      return;
    }
    setEditingReel(reel);
    setSelectedTemplateId(cfg.template_id);
    setTitle(reel.title);
    setCategory(reel.category || "Classroom Activities");
    setChannel(cfg.channel);
    setAspectRatio(cfg.aspect_ratio);
    setColorPalette(cfg.color_palette);
    setMusicStyle(cfg.music_style);
    setHeadline(cfg.headline);
    setSubheadline(cfg.subheadline);
    setCtaText(cfg.cta_text);
    setShowWatermark(cfg.show_watermark);
    setIsSampleIllustrative(reel.is_sample_illustrative);
    setVisibility(reel.visibility);
    setIsFeatured(reel.is_featured);
    setPublishImmediately(reel.is_published);
    setScenes(cfg.scenes.map((s) => ({ ...s, stickers: [...s.stickers] })));
    onNotice(`Loaded campaign "${reel.title}" into Studio editor.`);
  };

  const handleChannelSelect = (chName: string) => {
    setChannel(chName);
    const match = CHANNELS.find((c) => c.name === chName);
    if (match) setAspectRatio(match.aspect);
  };

  const handleMoveScene = (idx: number, delta: -1 | 1) => {
    const next = idx + delta;
    if (next < 0 || next >= scenes.length) return;
    setScenes((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(next, 0, item);
      return copy;
    });
  };

  const handleAddScene = () => {
    if (scenes.length >= 6) {
      onError("Maximum 6 scenes allowed per promotional reel.");
      return;
    }
    const sample = SAMPLE_SCENE_LIBRARY.find((s) => s.image_url === newSceneAsset);
    const real = realPhotos.find((p) => p.file_url === newSceneAsset);
    setScenes((prev) => [
      ...prev,
      {
        image_url: newSceneAsset,
        caption: real ? real.title : sample ? sample.label : "Happy Preschool Moments",
        badge: real ? real.category.slice(0, 24) : sample ? sample.defaultBadge : "Campus Highlight",
        stickers: sample ? [...sample.stickers] : ["🌟", "🏫", "😊"],
      },
    ]);
  };

  const buildConfigObject = (): PromoStudioConfig => ({
    template_id: selectedTemplateId,
    channel,
    aspect_ratio: aspectRatio,
    headline: headline.trim(),
    subheadline: subheadline.trim(),
    cta_text: ctaText.trim(),
    music_style: musicStyle,
    color_palette: colorPalette,
    show_watermark: showWatermark,
    scenes,
  });

  const handleSavePromoReel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (scenes.length === 0) {
      onError("Include at least 1 animated scene.");
      return;
    }
    setBusy(true);
    onError("");
    onNotice("");
    try {
      if (editingReel) {
        const cfg = buildConfigObject();
        await apiRequest<ActivityMediaItem>(`/activities/media/${editingReel.id}`, {
          method: "PATCH",
          body: JSON.stringify({
            title: title.trim(),
            caption: `${channel} · ${aspectRatio} · ${headline.trim()}`,
            promo_config: JSON.stringify(cfg),
            visibility,
            ...(isAdmin ? { is_featured: isFeatured, is_published: publishImmediately } : {}),
          }),
        });
        setEditingReel(null);
        onNotice("Updated saved promotional campaign.");
      } else {
        await apiRequest<ActivityMediaItem>("/activities/promo/save", {
          method: "POST",
          body: JSON.stringify({
            title: title.trim(),
            template_id: selectedTemplateId,
            channel,
            aspect_ratio: aspectRatio,
            category,
            description: description.trim() || `${channel} (${aspectRatio}) promo reel`,
            headline: headline.trim(),
            subheadline: subheadline.trim(),
            cta_text: ctaText.trim(),
            music_style: musicStyle,
            color_palette: colorPalette,
            show_watermark: showWatermark,
            is_sample_illustrative: isSampleIllustrative,
            visibility,
            is_featured: isAdmin ? isFeatured : false,
            publish_immediately: isAdmin ? publishImmediately : false,
            scenes,
          }),
        });
        onNotice(
          isAdmin
            ? publishImmediately
              ? "Promotional reel saved, approved, and published to Showcase!"
              : "Promotional reel saved as approved draft (unpublished)."
            : "Promotional reel submitted! Awaiting Admin/Principal approval before public publication."
        );
      }
      await loadStudioData();
      await onRefresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : "Failed to save promotional reel");
    } finally {
      setBusy(false);
    }
  };

  const handleExportAndUploadWebm = async (blob: Blob) => {
    setBusy(true);
    onError("");
    try {
      const createdAct = await apiRequest<{ id: number }>("/activities", {
        method: "POST",
        body: JSON.stringify({
          title: `${title.trim()} (${aspectRatio} WebM)`,
          category,
          description: `${channel} exported WebM promo video · ${headline.trim()}`,
          activity_date: new Date().toISOString().slice(0, 10),
          visibility,
          is_featured: isAdmin ? isFeatured : false,
          is_published: isAdmin ? publishImmediately : false,
          is_sample_illustrative: isSampleIllustrative,
        }),
      });
      const fd = new FormData();
      const safeName = title.replace(/[^a-z0-9]+/gi, "_").toLowerCase() || "eduvedha_promo";
      fd.append("files", new File([blob], `${safeName}_${aspectRatio.replace(":", "x")}.webm`, { type: "video/webm" }));
      fd.append("title_prefix", `${title.trim()} (Rendered WebM)`);
      fd.append("caption", `${channel} · ${aspectRatio} · Ready for ${channel}`);
      fd.append("visibility", visibility);

      await apiRequest<ActivityMediaItem[]>(`/activities/${createdAct.id}/upload`, {
        method: "POST",
        body: fd,
      });

      // Also trigger direct local browser download for immediate social sharing
      const dlUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = dlUrl;
      a.download = `${safeName}_${aspectRatio.replace(":", "x")}.webm`;
      a.click();
      URL.revokeObjectURL(dlUrl);

      onNotice(
        isAdmin
          ? "Rendered .webm promo saved to Video & Promotion Gallery and downloaded!"
          : "Rendered .webm promo downloaded and submitted for Admin approval!"
      );
      await loadStudioData();
      await onRefresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : "Failed to save rendered WebM video");
    } finally {
      setBusy(false);
    }
  };

  const handleReviewReel = async (
    reel: ActivityMediaItem,
    decision: "APPROVED" | "REJECTED",
    publishFlag = true,
    note = ""
  ) => {
    onError("");
    try {
      await apiRequest<ActivityMediaItem>(`/activities/${reel.activity_id}/review`, {
        method: "POST",
        body: JSON.stringify({
          decision,
          review_note: note,
          publish: decision === "APPROVED" ? publishFlag : false,
        }),
      });
      setRejectReelId(null);
      setRejectNote("");
      onNotice(
        decision === "APPROVED"
          ? `Approved '${reel.title}' (${publishFlag ? "Published to Promo Showcase" : "Draft"}).`
          : `Rejected '${reel.title}'.`
      );
      await loadStudioData();
      await onRefresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : "Failed to review promotional reel");
    }
  };

  const handleToggleReelPublish = async (reel: ActivityMediaItem) => {
    onError("");
    try {
      await apiRequest<ActivityMediaItem>(`/activities/media/${reel.id}`, {
        method: "PATCH",
        body: JSON.stringify({ is_published: !reel.is_published }),
      });
      await loadStudioData();
      await onRefresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : "Failed to toggle publish state");
    }
  };

  const handleDeleteReel = async (reel: ActivityMediaItem) => {
    onError("");
    try {
      await apiRequest<{ message: string }>(`/activities/media/${reel.id}`, { method: "DELETE" });
      onNotice(`Deleted promotional video '${reel.title}'.`);
      await loadStudioData();
      await onRefresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : "Failed to delete reel");
    }
  };

  const previewScenes = useMemo(() => resolvePromoScenesForPlayer(scenes), [scenes]);

  return (
    <div className="space-y-6">
      {/* Studio Overview Header */}
      <div className="glass-panel rounded-3xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <img
            src={brandLogo}
            alt={brandName}
            className="h-12 w-12 rounded-full object-cover border-2 border-blue-200 shadow-xs shrink-0"
          />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base sm:text-lg font-extrabold text-slate-900">
                School Promotion Studio
              </h3>
              <span className="rounded-full bg-indigo-100 text-indigo-800 px-2.5 py-0.5 text-[10px] font-extrabold uppercase">
                8 Templates · 9:16 &amp; 16:9
              </span>
            </div>
            <p className="text-xs text-slate-600 mt-0.5">
              Create &amp; publish branded Reels, WhatsApp Status, YouTube Shorts &amp; Admission
              Campaigns for <strong className="text-blue-950">{brandName}</strong>.
            </p>
          </div>
        </div>
        {isStaff && (
          <div className="text-right text-[11px] text-slate-500">
            <p className="font-bold text-slate-700">Approval Policy</p>
            <p>Public promotions require Admin approval before publication</p>
          </div>
        )}
      </div>

      {/* Interactive Studio Builder (Admin & Teacher only) */}
      {isStaff && (
        <>
          {/* Step 1: 8 Curated Preschool Templates */}
          <div className="glass-panel rounded-3xl p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-amber-500" />
                  1. Choose a Promotional Template ({templates.length}/8)
                </h4>
                <p className="text-xs text-slate-500">
                  Click any template below to preload animated scenes, branding, copy &amp; aspect ratio.
                </p>
              </div>
              {editingReel && (
                <button
                  type="button"
                  onClick={() => setEditingReel(null)}
                  className="rounded-xl bg-amber-100 border border-amber-300 px-3 py-1 text-xs font-bold text-amber-900"
                >
                  Editing "{editingReel.title}" · Switch to New
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {templates.map((tpl, idx) => {
                const active = selectedTemplateId === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => applyTemplate(tpl)}
                    className={`text-left rounded-2xl p-3 border transition ${
                      active
                        ? "bg-blue-50/90 border-blue-500 shadow-md ring-2 ring-blue-300/60"
                        : "glass-subcard border-white/70 hover:bg-white"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 mb-1">
                      <span className="rounded-full bg-slate-900 text-white px-2 py-0.5 text-[10px] font-extrabold">
                        #{idx + 1} · {tpl.recommended_aspect}
                      </span>
                      <span className="text-[10px] font-bold text-blue-700 truncate">
                        {tpl.recommended_channel}
                      </span>
                    </div>
                    <p className="font-extrabold text-xs sm:text-sm text-slate-900 line-clamp-1">
                      {tpl.name}
                    </p>
                    <p className="text-[11px] text-slate-600 line-clamp-2 mt-0.5">
                      {tpl.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 2: Customizer + Live Branded Canvas Stage */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
            {/* Form Controls (7 cols) */}
            <form
              onSubmit={handleSavePromoReel}
              className="xl:col-span-7 glass-panel rounded-3xl p-5 space-y-4"
            >
              <h4 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <Film className="h-4 w-4 text-blue-600" />
                2. Customize Text, Format, Music &amp; Scenes
              </h4>

              {/* Target Channels */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold uppercase text-slate-500">
                  Target Social / Admission Channel
                </label>
                <div className="flex flex-wrap gap-2">
                  {CHANNELS.map((ch) => (
                    <button
                      key={ch.name}
                      type="button"
                      onClick={() => handleChannelSelect(ch.name)}
                      className={`rounded-xl px-3 py-1.5 text-xs font-bold border transition ${
                        channel === ch.name
                          ? "bg-blue-600 text-white border-blue-600 shadow-xs"
                          : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                      }`}
                    >
                      {ch.name}
                    </button>
                  ))}
                </div>
              </div>

              {/* Aspect Ratio & Visual Palette & Music */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-[11px] font-bold uppercase text-slate-500 block mb-1">
                    Video Orientation
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setAspectRatio("9:16")}
                      className={`inline-flex items-center justify-center gap-1 rounded-xl py-2 text-xs font-bold border ${
                        aspectRatio === "9:16"
                          ? "bg-indigo-600 text-white border-indigo-600"
                          : "bg-white text-slate-700 border-slate-200"
                      }`}
                    >
                      <Smartphone className="h-3.5 w-3.5" /> 9:16
                    </button>
                    <button
                      type="button"
                      onClick={() => setAspectRatio("16:9")}
                      className={`inline-flex items-center justify-center gap-1 rounded-xl py-2 text-xs font-bold border ${
                        aspectRatio === "16:9"
                          ? "bg-indigo-600 text-white border-indigo-600"
                          : "bg-white text-slate-700 border-slate-200"
                      }`}
                    >
                      <Tv className="h-3.5 w-3.5" /> 16:9
                    </button>
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-bold uppercase text-slate-500 flex items-center gap-1 mb-1">
                    <Palette className="h-3 w-3" /> Theme Colours
                  </label>
                  <select
                    value={colorPalette}
                    onChange={(e) => setColorPalette(e.target.value as PromoPalette)}
                    className="glass-input w-full rounded-2xl px-3 py-2 text-xs"
                  >
                    <option value="aurora-blue">Edu Vedha Aurora Blue</option>
                    <option value="sunny-coral">Sunny Preschool Coral</option>
                    <option value="mint-emerald">Pastel Mint &amp; Aqua</option>
                    <option value="royal-violet">Festive Royal Violet</option>
                  </select>
                </div>

                <div>
                  <label className="text-[11px] font-bold uppercase text-slate-500 flex items-center gap-1 mb-1">
                    <Music className="h-3 w-3" /> Background Music
                  </label>
                  <select
                    value={musicStyle}
                    onChange={(e) => setMusicStyle(e.target.value as PromoMusicStyle)}
                    className="glass-input w-full rounded-2xl px-3 py-2 text-xs"
                  >
                    <option value="marimba">Cheerful Marimba (Kids)</option>
                    <option value="xylophone">Playful Xylophone</option>
                    <option value="chimes">Warm Lullaby Chimes</option>
                    <option value="none">Silent / No Audio</option>
                  </select>
                </div>
              </div>

              {/* Text & Brand Copy */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold uppercase text-slate-500 block mb-1">
                    Campaign Title *
                  </label>
                  <input
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="glass-input w-full rounded-2xl px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold uppercase text-slate-500 block mb-1">
                    Activity Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="glass-input w-full rounded-2xl px-3 py-2 text-xs"
                  >
                    {categories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-bold uppercase text-slate-500 block mb-1">
                    Intro Headline *
                  </label>
                  <input
                    required
                    value={headline}
                    onChange={(e) => setHeadline(e.target.value)}
                    className="glass-input w-full rounded-2xl px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold uppercase text-slate-500 block mb-1">
                    Outro Call-To-Action *
                  </label>
                  <input
                    required
                    value={ctaText}
                    onChange={(e) => setCtaText(e.target.value)}
                    className="glass-input w-full rounded-2xl px-3 py-2 text-xs"
                  />
                </div>
              </div>
              <div>
                <label className="text-[11px] font-bold uppercase text-slate-500 block mb-1">
                  Scene Subheadline
                </label>
                <input
                  value={subheadline}
                  onChange={(e) => setSubheadline(e.target.value)}
                  className="glass-input w-full rounded-2xl px-3 py-2 text-xs"
                />
              </div>

              {/* Animated Scenes Builder */}
              <div className="space-y-2.5 pt-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-extrabold uppercase text-slate-600">
                    Animated Scenes ({scenes.length}/6)
                  </p>
                  <div className="flex items-center gap-2">
                    <select
                      value={newSceneAsset}
                      onChange={(e) => setNewSceneAsset(e.target.value)}
                      className="glass-input rounded-xl px-2.5 py-1.5 text-xs max-w-[230px]"
                    >
                      <optgroup label="3D Animated Preschool Scenes">
                        {SAMPLE_SCENE_LIBRARY.map((s) => (
                          <option key={s.image_url} value={s.image_url}>
                            {s.label}
                          </option>
                        ))}
                      </optgroup>
                      {realPhotos.length > 0 && (
                        <optgroup label="Approved School Photos">
                          {realPhotos.map((p) => (
                            <option key={p.id} value={p.file_url}>
                              Real Photo: {p.title}
                            </option>
                          ))}
                        </optgroup>
                      )}
                    </select>
                    <button
                      type="button"
                      onClick={handleAddScene}
                      className="inline-flex items-center gap-1 rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-bold text-white hover:brightness-110"
                    >
                      <Plus className="h-3.5 w-3.5" /> Add Scene
                    </button>
                  </div>
                </div>

                <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                  {scenes.map((sc, idx) => (
                    <div
                      key={`${sc.image_url}-${idx}`}
                      className="glass-subcard rounded-2xl p-2.5 flex items-center gap-2.5"
                    >
                      <img
                        src={sc.image_url.startsWith("/api/") ? authMediaUrl(sc.image_url) : sc.image_url}
                        alt={sc.caption}
                        className="h-12 w-16 rounded-xl object-cover shrink-0 border border-white"
                      />
                      <div className="flex-1 grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <input
                          value={sc.badge}
                          onChange={(e) =>
                            setScenes((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, badge: e.target.value } : item))
                            )
                          }
                          placeholder="Badge"
                          className="glass-input rounded-xl px-2.5 py-1 text-xs"
                        />
                        <input
                          value={sc.caption}
                          onChange={(e) =>
                            setScenes((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, caption: e.target.value } : item))
                            )
                          }
                          placeholder="Scene caption"
                          className="glass-input rounded-xl px-2.5 py-1 text-xs sm:col-span-2"
                        />
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleMoveScene(idx, -1)}
                          disabled={idx === 0}
                          className="rounded-lg bg-white border border-slate-200 p-1 text-slate-600 disabled:opacity-30"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMoveScene(idx, 1)}
                          disabled={idx === scenes.length - 1}
                          className="rounded-lg bg-white border border-slate-200 p-1 text-slate-600 disabled:opacity-30"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={scenes.length <= 1}
                          onClick={() => setScenes((prev) => prev.filter((_, i) => i !== idx))}
                          className="rounded-lg bg-rose-500/15 border border-rose-200 p-1 text-rose-700 disabled:opacity-30"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Branding, Visibility & Publication Gate */}
              <div className="rounded-2xl bg-slate-50/90 border border-slate-200 p-3.5 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="text-[11px] font-bold uppercase text-slate-500 block mb-1">
                      Visibility Scope
                    </label>
                    <select
                      value={visibility}
                      onChange={(e) => setVisibility(e.target.value as ActivityVisibility)}
                      className="glass-input w-full rounded-xl px-3 py-2 text-xs"
                    >
                      <option value="PUBLIC_PROMO">Public Promotion Showcase</option>
                      <option value="PARENTS">Parents &amp; School</option>
                      {isAdmin && <option value="ADMIN_ONLY">Admin Only Draft</option>}
                    </select>
                  </div>
                  <div className="flex flex-col justify-center gap-1.5 pt-2 sm:pt-4">
                    <label className="inline-flex items-center gap-2 font-semibold text-slate-700">
                      <input
                        type="checkbox"
                        checked={showWatermark}
                        onChange={(e) => setShowWatermark(e.target.checked)}
                      />
                      Stamp School Logo &amp; Name Watermark
                    </label>
                    <label className="inline-flex items-center gap-2 font-semibold text-slate-700">
                      <input
                        type="checkbox"
                        checked={isSampleIllustrative}
                        onChange={(e) => setIsSampleIllustrative(e.target.checked)}
                      />
                      Label as AI Illustrative Animated Content
                    </label>
                  </div>
                </div>

                {isAdmin && (
                  <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-slate-700 border-t border-slate-200 pt-2.5">
                    <label className="inline-flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={publishImmediately}
                        onChange={(e) => setPublishImmediately(e.target.checked)}
                      />
                      Approve &amp; Publish immediately
                    </label>
                    <label className="inline-flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={isFeatured}
                        onChange={(e) => setIsFeatured(e.target.checked)}
                      />
                      Mark Featured on Dashboard
                    </label>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <p className="text-[11px] text-slate-500">
                    {isTeacher
                      ? "Saved promotions enter PENDING review until approved by Admin."
                      : "Or use 'Render & Save' inside the live player to archive a downloadable .webm file."}
                  </p>
                  <button
                    type="submit"
                    disabled={busy}
                    className="glass-btn-primary inline-flex items-center gap-1.5 rounded-2xl px-4 py-2 text-xs font-bold shadow-md disabled:opacity-50"
                  >
                    <Save className="h-3.5 w-3.5" />
                    {busy
                      ? "Saving..."
                      : editingReel
                      ? "Update Campaign"
                      : isAdmin
                      ? publishImmediately
                        ? "Save & Publish Promo"
                        : "Save Promo Draft"
                      : "Submit for Admin Approval"}
                  </button>
                </div>
              </div>
            </form>

            {/* Live Canvas Preview Stage (5 cols) */}
            <div className="xl:col-span-5 space-y-3 xl:sticky xl:top-4">
              <AnimatedPreschoolVideoPlayer
                reelUrl={`animated://studio/${selectedTemplateId}`}
                title={title || "Live Promo Preview"}
                customHeadline={headline}
                customSubheadline={subheadline}
                customCta={ctaText}
                customScenes={previewScenes}
                aspect={aspectRatio}
                colorPalette={colorPalette}
                musicStyle={musicStyle}
                showWatermark={showWatermark}
                compact
                schoolName={brandName}
                schoolShortName={brandShort}
                schoolLogoUrl={brandLogo}
                schoolTagline={schoolProfile?.tagline || SCHOOL_INFO.tagline}
                schoolAddress={schoolProfile?.address || SCHOOL_INFO.address}
                schoolPhones={schoolProfile?.phones || SCHOOL_INFO.phones}
                isSampleIllustrative={isSampleIllustrative}
                onExportComplete={handleExportAndUploadWebm}
              />
              <p className="text-[11px] text-slate-500 text-center px-2">
                Click the speaker icon to preview background music, or click{" "}
                <strong>Render &amp; Save</strong> to record a shareable <code>.webm</code> video for
                WhatsApp / Instagram / YouTube Shorts.
              </p>
            </div>
          </div>
        </>
      )}

      {/* Saved Promotional Campaigns & Approval Queue */}
      <div className="glass-panel rounded-3xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-base font-extrabold text-slate-900">
              {isParent
                ? "Approved School Promotional Videos"
                : "Saved Promotional Campaigns & Approval Queue"}
            </h4>
            <p className="text-xs text-slate-500">
              {isParent
                ? "Official approved admission & event highlight reels featuring our school branding."
                : "Review, approve/reject, publish/unpublish, edit in Studio, or play full screen."}
            </p>
          </div>
          <span className="rounded-full bg-slate-100 text-slate-700 px-3 py-1 text-xs font-bold">
            {savedReels.length} promo video(s)
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {savedReels.map((reel) => {
            const cfg = parsePromoConfig(reel.promo_config);
            const canEdit =
              isAdmin || (isTeacher && reel.approval_status !== "APPROVED");
            return (
              <div
                key={reel.id}
                className="glass-subcard rounded-3xl overflow-hidden flex flex-col justify-between"
              >
                <div
                  onClick={() => setPlayingReel(reel)}
                  className="relative h-44 bg-slate-900 cursor-pointer group overflow-hidden"
                >
                  {reel.thumbnail_url ? (
                    <img
                      src={authMediaUrl(reel.thumbnail_url)}
                      alt={reel.title}
                      className="h-full w-full object-cover group-hover:scale-105 transition duration-300"
                    />
                  ) : (
                    <div className="h-full w-full flex items-center justify-center text-white/60">
                      <Film className="h-10 w-10" />
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-transparent to-transparent" />
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="h-12 w-12 rounded-full bg-white/90 text-blue-700 flex items-center justify-center shadow-lg group-hover:scale-110 transition">
                      <Play className="h-5 w-5 fill-current ml-0.5" />
                    </div>
                  </div>
                  <div className="absolute top-2.5 left-2.5 flex items-center gap-1 rounded-full bg-white/90 px-2 py-0.5 shadow-xs">
                    <img src={brandLogo} alt="" className="h-4 w-4 rounded-full object-cover" />
                    <span className="school-brand-font text-xs text-blue-950">{brandShort}</span>
                  </div>
                  <div className="absolute top-2.5 right-2.5 flex items-center gap-1">
                    {cfg && (
                      <span className="rounded-full bg-indigo-600/90 text-white px-2 py-0.5 text-[10px] font-extrabold">
                        {cfg.aspect_ratio} · {cfg.channel}
                      </span>
                    )}
                    {reel.is_sample_illustrative && (
                      <span className="rounded-full bg-amber-500/90 text-white px-2 py-0.5 text-[10px] font-bold">
                        Illustrative
                      </span>
                    )}
                  </div>
                </div>

                <div className="p-4 space-y-2.5 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5 mb-1">
                      <StatusBadge value={reel.approval_status} />
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          reel.is_published
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-slate-200 text-slate-700"
                        }`}
                      >
                        {reel.is_published ? "Published" : "Unpublished"}
                      </span>
                      {reel.is_featured && <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />}
                    </div>
                    <h5 className="font-extrabold text-sm text-slate-900 line-clamp-1">
                      {reel.title}
                    </h5>
                    <p className="text-xs text-slate-600 line-clamp-2 mt-0.5">{reel.caption}</p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/70">
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => setPlayingReel(reel)}
                        className="inline-flex items-center gap-1 rounded-xl bg-blue-600 px-2.5 py-1 text-[11px] font-bold text-white"
                      >
                        <Play className="h-3 w-3" /> Play
                      </button>
                      {isStaff && cfg && (
                        <button
                          type="button"
                          onClick={() => handleLoadReelIntoEditor(reel)}
                          className="inline-flex items-center gap-1 rounded-xl bg-white border border-slate-200 px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-50"
                        >
                          <Pencil className="h-3 w-3" /> Studio
                        </button>
                      )}
                    </div>

                    {isAdmin && (
                      <div className="flex flex-wrap items-center gap-1">
                        {reel.approval_status === "PENDING" && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleReviewReel(reel, "APPROVED", true)}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2 py-1 text-[10px] font-bold text-white"
                              title="Approve & Publish"
                            >
                              <CheckCircle2 className="h-3 w-3" /> Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => setRejectReelId(reel.activity_id)}
                              className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-2 py-1 text-[10px] font-bold text-white"
                              title="Reject"
                            >
                              <XCircle className="h-3 w-3" /> Reject
                            </button>
                          </>
                        )}
                        {reel.approval_status === "APPROVED" && (
                          <button
                            type="button"
                            onClick={() => handleToggleReelPublish(reel)}
                            className="rounded-lg bg-indigo-50 border border-indigo-200 px-2 py-1 text-[10px] font-bold text-indigo-800"
                          >
                            {reel.is_published ? "Unpublish" : "Publish"}
                          </button>
                        )}
                      </div>
                    )}

                    {canEdit && !reel.file_url.startsWith("animated://reel/") && (
                      <button
                        type="button"
                        onClick={() => handleDeleteReel(reel)}
                        className="rounded-lg bg-rose-500/15 border border-rose-200 p-1 text-rose-700 hover:bg-rose-500/25"
                        title="Delete promo video"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
          {savedReels.length === 0 && (
            <div className="col-span-full text-center py-8 text-xs text-slate-500">
              No promotional videos saved yet. Pick a template above and click Save to build one!
            </div>
          )}
        </div>
      </div>

      {/* Play Modal */}
      {playingReel && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4"
          onClick={() => setPlayingReel(null)}
        >
          <div className="max-w-4xl w-full" onClick={(e) => e.stopPropagation()}>
            {playingReel.file_url.startsWith("animated://") ? (
              (() => {
                const cfg = parsePromoConfig(playingReel.promo_config);
                return (
                  <AnimatedPreschoolVideoPlayer
                    reelUrl={playingReel.file_url}
                    title={playingReel.title}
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
                    isSampleIllustrative={playingReel.is_sample_illustrative}
                    onClose={() => setPlayingReel(null)}
                  />
                );
              })()
            ) : (
              <div className="rounded-3xl bg-slate-950 text-white overflow-hidden shadow-2xl border border-white/15">
                <div className="flex items-center justify-between px-4 py-3 bg-slate-900 border-b border-white/10">
                  <div className="flex items-center gap-2">
                    <img src={brandLogo} alt="" className="h-7 w-7 rounded-full object-cover" />
                    <div>
                      <p className="text-xs font-extrabold">{playingReel.title}</p>
                      <p className="text-[10px] text-sky-300">{brandName}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPlayingReel(null)}
                    className="rounded-full p-1 text-slate-300 hover:bg-white/10"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <video
                  src={authMediaUrl(playingReel.file_url)}
                  controls
                  autoPlay
                  playsInline
                  className="w-full max-h-[70vh] bg-black"
                />
              </div>
            )}
          </div>
        </div>
      )}

      {/* Reject Reason Modal (Admin) */}
      {rejectReelId !== null && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          onClick={() => setRejectReelId(null)}
        >
          <div
            className="glass-panel rounded-3xl p-5 max-w-md w-full space-y-3 bg-white"
            onClick={(e) => e.stopPropagation()}
          >
            <h4 className="font-extrabold text-sm text-slate-900">
              Reject Promotional Video Submission
            </h4>
            <textarea
              rows={3}
              placeholder="Explain what needs updating before public promotion..."
              value={rejectNote}
              onChange={(e) => setRejectNote(e.target.value)}
              className="glass-input w-full rounded-2xl px-3 py-2 text-xs"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectReelId(null)}
                className="rounded-xl px-3 py-1.5 text-xs font-bold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = savedReels.find((r) => r.activity_id === rejectReelId);
                  if (target) handleReviewReel(target, "REJECTED", false, rejectNote.trim() || "Needs revisions");
                }}
                className="rounded-xl bg-rose-600 px-3.5 py-1.5 text-xs font-bold text-white"
              >
                Confirm Rejection
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
