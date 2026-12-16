import React, { useEffect, useRef, useState } from "react";
import {
  Download,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";

import type { PromoAspectRatio, PromoMusicStyle, PromoPalette } from "../types";

export interface AnimatedSceneSpec {
  imageUrl: string;
  caption: string;
  badge: string;
  stickers: string[];
}

const PALETTE_THEMES: Record<
  PromoPalette,
  { introStops: [string, string, string]; outroStops: [string, string, string]; accent: string; badgeText: string }
> = {
  "aurora-blue": {
    introStops: ["#0f172a", "#1e3a8a", "#0284c7"],
    outroStops: ["#0b132b", "#1e3a8a", "#0d9488"],
    accent: "#7dd3fc",
    badgeText: "#0369a1",
  },
  "sunny-coral": {
    introStops: ["#3b0764", "#be185d", "#f97316"],
    outroStops: ["#4c1d95", "#db2777", "#f59e0b"],
    accent: "#fde68a",
    badgeText: "#c2410c",
  },
  "mint-emerald": {
    introStops: ["#064e3b", "#0f766e", "#0ea5e9"],
    outroStops: ["#022c22", "#047857", "#0284c7"],
    accent: "#6ee7b7",
    badgeText: "#047857",
  },
  "royal-violet": {
    introStops: ["#1e1b4b", "#5b21b6", "#db2777"],
    outroStops: ["#1e1b4b", "#4338ca", "#0891b2"],
    accent: "#e9d5ff",
    badgeText: "#6d28d9",
  },
};

const MUSIC_SCALES: Record<Exclude<PromoMusicStyle, "none">, { type: OscillatorType; intervalMs: number; notes: number[] }> = {
  marimba: {
    type: "triangle",
    intervalMs: 420,
    notes: [523.25, 587.33, 659.25, 783.99, 880.0, 783.99, 659.25, 587.33],
  },
  xylophone: {
    type: "sine",
    intervalMs: 320,
    notes: [659.25, 783.99, 880.0, 1046.5, 880.0, 783.99, 659.25, 783.99],
  },
  chimes: {
    type: "sine",
    intervalMs: 520,
    notes: [440.0, 523.25, 659.25, 783.99, 659.25, 523.25, 493.88, 587.33],
  },
};

export const ANIMATED_REEL_PRESETS: Record<
  string,
  { headline: string; subheadline: string; scenes: AnimatedSceneSpec[] }
> = {
  "little-artists-studio": {
    headline: "Creative Kids · Art, Craft & Discovery",
    subheadline: "Sparking imagination through colours, shapes & tactile play",
    scenes: [
      {
        imageUrl: "/samples/art-craft.jpg",
        caption: "Little Artists Painting & Colouring Together",
        badge: "Art & Craft Studio",
        stickers: ["🎨", "🖌️", "🌈"],
      },
      {
        imageUrl: "/samples/classroom-learning.jpg",
        caption: "Happy ABC Phonics & Interactive Numbers Circle",
        badge: "Early Literacy",
        stickers: ["🔤", "🔢", "⭐"],
      },
      {
        imageUrl: "/samples/educational-toys.jpg",
        caption: "Hands-On Montessori Wooden Toys & STEM Builders",
        badge: "Brain Boosters",
        stickers: ["🧩", "🧱", "✨"],
      },
    ],
  },
  "happy-rhythms-story": {
    headline: "Joyful Rhythms, Music & Story Corner",
    subheadline: "Building confidence with dance, rhymes & puppet stories",
    scenes: [
      {
        imageUrl: "/samples/dance-music.jpg",
        caption: "Action Rhymes, Rainbow Ribbons & Classroom Dance",
        badge: "Dance & Music",
        stickers: ["🎵", "🎶", "💃"],
      },
      {
        imageUrl: "/samples/storytelling.jpg",
        caption: "Magical Puppet Theatre & Picture Book Adventures",
        badge: "Story Time",
        stickers: ["📚", "🦁", "💫"],
      },
      {
        imageUrl: "/samples/festival-celebrations.jpg",
        caption: "Warm Cultural Celebrations & Shared Happiness",
        badge: "Festivals & Joy",
        stickers: ["🪔", "🌼", "🎉"],
      },
    ],
  },
  "playful-campus-sports": {
    headline: "Active Kids · Outdoor Games & Fun",
    subheadline: "Healthy movement, teamwork & bright playground smiles",
    scenes: [
      {
        imageUrl: "/samples/outdoor-sports.jpg",
        caption: "Sunny Playground Races, Hoops & Outdoor Games",
        badge: "Sports & Play",
        stickers: ["⚽", "🏃", "☀️"],
      },
      {
        imageUrl: "/samples/educational-toys.jpg",
        caption: "Collaborative Play & Motor Skill Stations",
        badge: "Indoor Discovery",
        stickers: ["🧩", "🌟", "🧸"],
      },
      {
        imageUrl: "/samples/art-craft.jpg",
        caption: "Creative Relaxation & Colourful Expression",
        badge: "Creative Corner",
        stickers: ["🖍️", "🌈", "😊"],
      },
    ],
  },
  "festivals-graduation-joy": {
    headline: "Celebrations, Fancy Dress & Milestones",
    subheadline: "Making every festival, stage show & graduation unforgettable",
    scenes: [
      {
        imageUrl: "/samples/festival-celebrations.jpg",
        caption: "Traditional Attire, Marigolds & Cultural Stage Show",
        badge: "Cultural Events",
        stickers: ["🪔", "🌺", "✨"],
      },
      {
        imageUrl: "/samples/graduation-fancydress.jpg",
        caption: "Fancy Dress Heroes & Kindergarten Graduation Hats",
        badge: "Graduation Day",
        stickers: ["🎓", "🎈", "🏆"],
      },
      {
        imageUrl: "/samples/dance-music.jpg",
        caption: "Celebrating Every Child's Brightest Moments",
        badge: "Annual Day",
        stickers: ["🎶", "🌟", "🎊"],
      },
    ],
  },
};

interface AnimatedPreschoolVideoPlayerProps {
  reelUrl?: string;
  customHeadline?: string;
  customSubheadline?: string;
  customCta?: string;
  customScenes?: AnimatedSceneSpec[];
  aspect?: PromoAspectRatio;
  colorPalette?: PromoPalette;
  musicStyle?: PromoMusicStyle;
  showWatermark?: boolean;
  compact?: boolean;
  title: string;
  schoolName: string;
  schoolShortName?: string;
  schoolLogoUrl: string;
  schoolTagline?: string;
  schoolAddress?: string;
  schoolPhones?: string[];
  isSampleIllustrative?: boolean;
  onExportComplete?: (blob: Blob) => void;
  onClose?: () => void;
}

const INTRO_SEC = 2.4;
const SCENE_SEC = 3.6;
const OUTRO_SEC = 2.8;

export const AnimatedPreschoolVideoPlayer: React.FC<AnimatedPreschoolVideoPlayerProps> = ({
  reelUrl = "animated://reel/little-artists-studio",
  customHeadline,
  customSubheadline,
  customCta = "Admissions Open · Playgroup to 5th Std",
  customScenes,
  aspect = "16:9",
  colorPalette = "aurora-blue",
  musicStyle = "marimba",
  showWatermark = true,
  compact = false,
  title,
  schoolName,
  schoolShortName = "Edu Vedha",
  schoolLogoUrl,
  schoolTagline = "Inspiring Minds, Shaping the Future",
  schoolAddress = "Vanasthalipuram, Hyderabad - 500070",
  schoolPhones = ["9666464601", "9666464689"],
  isSampleIllustrative = true,
  onExportComplete,
  onClose,
}) => {
  const slug = reelUrl.replace("animated://reel/", "").replace("animated://studio/", "");
  const preset = ANIMATED_REEL_PRESETS[slug] || ANIMATED_REEL_PRESETS["little-artists-studio"];
  const scenes = customScenes && customScenes.length > 0 ? customScenes : preset.scenes;
  const headline = customHeadline || preset.headline;
  const subheadline = customSubheadline || preset.subheadline;
  const theme = PALETTE_THEMES[colorPalette] || PALETTE_THEMES["aurora-blue"];
  const totalSec = INTRO_SEC + scenes.length * SCENE_SEC + OUTRO_SEC;

  const canvasW = aspect === "9:16" ? 720 : 1280;
  const canvasH = aspect === "9:16" ? 1280 : 720;

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const imagesRef = useRef<Record<string, HTMLImageElement>>({});
  const audioCtxRef = useRef<AudioContext | null>(null);
  const musicTimerRef = useRef<number | null>(null);
  const drawFrameRef = useRef<(t: number) => void>(() => {});

  const [playing, setPlaying] = useState(true);
  const [elapsed, setElapsed] = useState(0);
  const [muted, setMuted] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [exporting, setExporting] = useState(false);

  // Preload scene images + actual school logo
  useEffect(() => {
    const urls = Array.from(new Set([schoolLogoUrl, ...scenes.map((s) => s.imageUrl)]));
    urls.forEach((u) => {
      if (!u || imagesRef.current[u]) return;
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.src = u;
      imagesRef.current[u] = img;
    });
  }, [schoolLogoUrl, scenes]);

  // Synthesized background music via Web Audio API when unmuted, playing & track selected
  useEffect(() => {
    if (!playing || muted || musicStyle === "none") {
      if (musicTimerRef.current) {
        window.clearInterval(musicTimerRef.current);
        musicTimerRef.current = null;
      }
      return;
    }
    try {
      const AudioCtor =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!audioCtxRef.current && AudioCtor) {
        audioCtxRef.current = new AudioCtor();
      }
      const ctx = audioCtxRef.current;
      if (!ctx) return;
      if (ctx.state === "suspended") ctx.resume();

      const cfg = MUSIC_SCALES[musicStyle] || MUSIC_SCALES.marimba;
      let noteIdx = 0;
      const playNote = () => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = cfg.type;
        osc.frequency.value = cfg.notes[noteIdx % cfg.notes.length];
        noteIdx += 1;
        gain.gain.setValueAtTime(0.06, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.36);
      };
      playNote();
      musicTimerRef.current = window.setInterval(playNote, cfg.intervalMs);
    } catch {
      // ignore audio autoplay restrictions cleanly
    }
    return () => {
      if (musicTimerRef.current) {
        window.clearInterval(musicTimerRef.current);
        musicTimerRef.current = null;
      }
    };
  }, [playing, muted, musicStyle]);

  // Frame renderer
  const drawFrame = (t: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const W = canvas.width;
    const H = canvas.height;
    const isVert = H > W;
    ctx.clearRect(0, 0, W, H);

    const drawCircularLogo = (cx: number, cy: number, radius: number, alpha = 1) => {
      const logoImg = imagesRef.current[schoolLogoUrl];
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.arc(cx, cy, radius + 4, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(255,255,255,0.94)";
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = "rgba(56, 189, 248, 0.85)";
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.clip();
      if (logoImg && logoImg.complete && logoImg.naturalWidth > 0) {
        ctx.drawImage(logoImg, cx - radius, cy - radius, radius * 2, radius * 2);
      } else {
        ctx.fillStyle = "#1e3a8a";
        ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
      }
      ctx.restore();
    };

    const drawWrappedText = (
      text: string,
      x: number,
      y: number,
      maxWidth: number,
      lineHeight: number
    ) => {
      const words = text.split(" ");
      let line = "";
      let currY = y;
      for (const word of words) {
        const testLine = line ? `${line} ${word}` : word;
        if (ctx.measureText(testLine).width > maxWidth && line) {
          ctx.fillText(line, x, currY);
          line = word;
          currY += lineHeight;
        } else {
          line = testLine;
        }
      }
      if (line) ctx.fillText(line, x, currY);
    };

    if (t < INTRO_SEC) {
      // BRANDED INTRO CARD
      const p = Math.min(1, t / INTRO_SEC);
      const grad = ctx.createLinearGradient(0, 0, W, H);
      grad.addColorStop(0, theme.introStops[0]);
      grad.addColorStop(0.55, theme.introStops[1]);
      grad.addColorStop(1, theme.introStops[2]);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      // Soft decorative bubbles
      for (let i = 0; i < 12; i += 1) {
        const bx = ((i * 137 + t * 40) % (W + 100)) - 50;
        const by = ((i * 97 + Math.sin(t * 2 + i) * 30) % H);
        ctx.beginPath();
        ctx.arc(bx, by, 18 + (i % 4) * 10, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(255,255,255,0.08)";
        ctx.fill();
      }

      const scaleIn = 0.75 + Math.min(1, p * 1.8) * 0.25;
      drawCircularLogo(W / 2, H * (isVert ? 0.34 : 0.33), (isVert ? 82 : 76) * scaleIn, Math.min(1, p * 2.5));

      ctx.save();
      ctx.globalAlpha = Math.min(1, Math.max(0, (p - 0.12) * 2.2));
      ctx.textAlign = "center";
      ctx.fillStyle = "#ffffff";
      ctx.font = `700 ${isVert ? 42 : 48}px "Dancing Script", cursive, Georgia, serif`;
      ctx.fillText(schoolName, W / 2, H * (isVert ? 0.50 : 0.56));

      ctx.fillStyle = theme.accent;
      ctx.font = `700 ${isVert ? 20 : 22}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText(schoolTagline.toUpperCase(), W / 2, H * (isVert ? 0.555 : 0.63));

      ctx.fillStyle = "rgba(255,255,255,0.92)";
      ctx.font = `800 ${isVert ? 26 : 28}px "Plus Jakarta Sans", sans-serif`;
      drawWrappedText(headline, W / 2, H * (isVert ? 0.64 : 0.74), W * 0.84, 36);
      ctx.restore();
    } else if (t < INTRO_SEC + scenes.length * SCENE_SEC) {
      // ANIMATED PRESCHOOL SCENE SLIDES
      const sceneTime = t - INTRO_SEC;
      const idx = Math.min(scenes.length - 1, Math.floor(sceneTime / SCENE_SEC));
      const localT = (sceneTime - idx * SCENE_SEC) / SCENE_SEC; // 0..1
      const scene = scenes[idx];
      const img = imagesRef.current[scene.imageUrl];

      ctx.fillStyle = "#0f172a";
      ctx.fillRect(0, 0, W, H);

      // Ken Burns smooth zoom & gentle pan
      if (img && img.complete && img.naturalWidth > 0) {
        const zoom = 1.04 + localT * 0.1;
        const panX = (idx % 2 === 0 ? -1 : 1) * (localT - 0.5) * 32;
        const panY = (localT - 0.5) * 16;
        const imgAspect = img.naturalWidth / img.naturalHeight;
        const boxAspect = W / H;
        let dw = W * zoom;
        let dh = dw / imgAspect;
        if (imgAspect < boxAspect) {
          dh = H * zoom;
          dw = dh * imgAspect;
        }
        const dx = (W - dw) / 2 + panX;
        const dy = (H - dh) / 2 + panY;

        ctx.save();
        const fadeIn = Math.min(1, localT * 5);
        const fadeOut = Math.min(1, (1 - localT) * 5);
        ctx.globalAlpha = Math.min(fadeIn, fadeOut);
        ctx.drawImage(img, dx, dy, dw, dh);
        ctx.restore();
      }

      // Bottom readability gradient
      const botGrad = ctx.createLinearGradient(0, H * 0.58, 0, H);
      botGrad.addColorStop(0, "rgba(15, 23, 42, 0)");
      botGrad.addColorStop(1, "rgba(15, 23, 42, 0.88)");
      ctx.fillStyle = botGrad;
      ctx.fillRect(0, H * 0.58, W, H * 0.42);

      // Persistent Corner Brand Header + Subtle Background Watermark (Real Logo + School Name)
      if (showWatermark) {
        ctx.save();
        ctx.fillStyle = "rgba(255,255,255,0.92)";
        ctx.beginPath();
        ctx.roundRect(24, 22, isVert ? 330 : 370, 58, 29);
        ctx.fill();
        drawCircularLogo(54, 51, 22);
        ctx.fillStyle = "#0f172a";
        ctx.textAlign = "left";
        ctx.font = `700 ${isVert ? 20 : 22}px "Dancing Script", cursive, sans-serif`;
        ctx.fillText(schoolShortName, 88, 52);
        ctx.fillStyle = theme.badgeText;
        ctx.font = `700 11px "Plus Jakarta Sans", sans-serif`;
        ctx.fillText(scene.badge.toUpperCase(), 88, 69);

        // Subtle translucent school name background watermark
        ctx.globalAlpha = 0.24;
        ctx.fillStyle = "#ffffff";
        ctx.textAlign = "right";
        ctx.font = `700 ${isVert ? 20 : 24}px "Dancing Script", cursive, serif`;
        ctx.fillText(schoolName, W - 26, H - 20);
        ctx.restore();
      }

      // Illustrative pill in top-right
      if (isSampleIllustrative) {
        ctx.save();
        ctx.fillStyle = "rgba(245, 158, 11, 0.92)";
        ctx.beginPath();
        ctx.roundRect(W - 236, 28, 212, 32, 16);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.textAlign = "center";
        ctx.font = `800 12px "Plus Jakarta Sans", sans-serif`;
        ctx.fillText("AI ANIMATED SAMPLE", W - 130, 48);
        ctx.restore();
      }

      // Floating animated preschool stickers
      scene.stickers.forEach((emoji, sIdx) => {
        const sx = W * (0.18 + sIdx * 0.3) + Math.sin(t * 2.2 + sIdx) * 18;
        const sy = H * 0.22 + Math.cos(t * 2.6 + sIdx * 1.4) * 16;
        ctx.save();
        ctx.font = `${isVert ? 42 : 44}px serif`;
        ctx.globalAlpha = 0.88;
        ctx.fillText(emoji, sx, sy);
        ctx.restore();
      });

      // Kinetic Scene Caption
      ctx.save();
      const slideUp = Math.max(0, 1 - localT * 4) * 24;
      ctx.textAlign = "center";
      ctx.fillStyle = theme.accent;
      ctx.font = `800 ${isVert ? 18 : 16}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText(subheadline.toUpperCase(), W / 2, H - (isVert ? 150 : 108) + slideUp);

      ctx.fillStyle = "#ffffff";
      ctx.font = `800 ${isVert ? 32 : 34}px "Plus Jakarta Sans", sans-serif`;
      drawWrappedText(scene.caption, W / 2, H - (isVert ? 105 : 64) + slideUp, W * 0.86, 40);
      ctx.restore();
    } else {
      // BRANDED OUTRO CARD
      const p = Math.min(1, (t - (INTRO_SEC + scenes.length * SCENE_SEC)) / OUTRO_SEC);
      const grad = ctx.createLinearGradient(0, 0, W, H);
      grad.addColorStop(0, theme.outroStops[0]);
      grad.addColorStop(0.5, theme.outroStops[1]);
      grad.addColorStop(1, theme.outroStops[2]);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      drawCircularLogo(W / 2, H * (isVert ? 0.30 : 0.29), isVert ? 78 : 72, Math.min(1, p * 3));

      ctx.save();
      ctx.textAlign = "center";
      ctx.fillStyle = "#ffffff";
      ctx.font = `700 ${isVert ? 40 : 46}px "Dancing Script", cursive, Georgia, serif`;
      ctx.fillText(schoolName, W / 2, H * (isVert ? 0.44 : 0.49));

      ctx.fillStyle = "#fde68a";
      ctx.font = `800 ${isVert ? 24 : 26}px "Plus Jakarta Sans", sans-serif`;
      drawWrappedText(customCta, W / 2, H * (isVert ? 0.54 : 0.61), W * 0.84, 34);

      ctx.fillStyle = "rgba(255,255,255,0.9)";
      ctx.font = `600 ${isVert ? 18 : 18}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText(schoolAddress, W / 2, H * (isVert ? 0.67 : 0.75));
      ctx.fillStyle = "#67e8f9";
      ctx.font = `800 ${isVert ? 22 : 22}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText(`Call: ${schoolPhones.join(" / ")}`, W / 2, H * (isVert ? 0.72 : 0.82));
      ctx.restore();
    }
  };

  drawFrameRef.current = drawFrame;

  // Animation loop
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();
    const tick = (now: number) => {
      const dt = (now - lastTs) / 1000;
      lastTs = now;
      setElapsed((prev) => {
        const next = playing ? (prev + dt >= totalSec ? 0 : prev + dt) : prev;
        drawFrameRef.current(next);
        return next;
      });
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [playing, totalSec]);

  const handleToggleFullscreen = async () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      await containerRef.current.requestFullscreen();
      setIsFullscreen(true);
    } else {
      await document.exitFullscreen();
      setIsFullscreen(false);
    }
  };

  const handleExportVideo = async () => {
    const canvas = canvasRef.current;
    if (!canvas || exporting) return;
    setExporting(true);
    setPlaying(false);
    try {
      const stream = canvas.captureStream(30);
      const mimeType = MediaRecorder.isTypeSupported("video/webm;codecs=vp9")
        ? "video/webm;codecs=vp9"
        : "video/webm";
      const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 3_500_000 });
      const chunks: Blob[] = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };
      const finished = new Promise<Blob>((resolve) => {
        recorder.onstop = () => resolve(new Blob(chunks, { type: "video/webm" }));
      });

      recorder.start();
      const fps = 30;
      const totalFrames = Math.ceil(totalSec * fps);
      for (let f = 0; f <= totalFrames; f += 1) {
        const t = Math.min(totalSec - 0.01, f / fps);
        drawFrame(t);
        setElapsed(t);
        await new Promise((r) => setTimeout(r, 1000 / fps));
      }
      recorder.stop();
      const blob = await finished;

      if (onExportComplete) {
        onExportComplete(blob);
      } else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `${title.replace(/[^a-z0-9]+/gi, "_").toLowerCase()}.webm`;
        a.click();
        URL.revokeObjectURL(url);
      }
    } finally {
      setExporting(false);
      setPlaying(true);
    }
  };

  return (
    <div
      ref={containerRef}
      className="rounded-3xl bg-slate-950 text-white overflow-hidden shadow-2xl border border-white/15 flex flex-col"
    >
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-slate-900/90 border-b border-white/10">
        <div className="flex items-center gap-2.5">
          <img
            src={schoolLogoUrl}
            alt={schoolName}
            className="h-8 w-8 rounded-full object-cover border border-sky-300/60"
          />
          <div>
            <p className="text-xs font-extrabold text-white">{title}</p>
            <p className="text-[10px] text-sky-300">
              {schoolName} · {aspect} Animated Video ({totalSec.toFixed(0)}s)
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {isSampleIllustrative && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 border border-amber-400/50 px-2.5 py-0.5 text-[10px] font-bold text-amber-300">
              <Sparkles className="h-3 w-3" /> Illustrative Animated Sample
            </span>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="rounded-full p-1 text-slate-300 hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Live Canvas Stage */}
      <div className="relative flex items-center justify-center bg-black p-2">
        <canvas
          ref={canvasRef}
          width={canvasW}
          height={canvasH}
          className={
            aspect === "9:16"
              ? compact
                ? "max-h-[420px] w-auto rounded-2xl shadow-lg"
                : "max-h-[62vh] w-auto rounded-2xl shadow-lg"
              : compact
              ? "w-full max-h-[340px] object-contain rounded-2xl shadow-lg"
              : "w-full max-h-[62vh] object-contain rounded-2xl shadow-lg"
          }
        />
        {exporting && (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs">
            <div className="rounded-2xl bg-slate-900 border border-sky-400/40 px-5 py-3 text-center">
              <p className="text-xs font-extrabold text-sky-300">
                Rendering Branded Video ({Math.round((elapsed / totalSec) * 100)}%)...
              </p>
              <p className="text-[11px] text-slate-300 mt-0.5">Keep this tab visible while exporting</p>
            </div>
          </div>
        )}
      </div>

      {/* Controls Bar */}
      <div className="px-4 py-3 bg-slate-900/95 border-t border-white/10 space-y-2">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            className="rounded-xl bg-sky-500 hover:bg-sky-400 p-2 text-slate-950 transition"
            title={playing ? "Pause" : "Play"}
          >
            {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => {
              setElapsed(0);
              drawFrame(0);
            }}
            className="rounded-xl bg-white/10 hover:bg-white/20 p-2 text-white transition"
            title="Restart"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
          <input
            type="range"
            min={0}
            max={totalSec}
            step={0.1}
            value={elapsed}
            onChange={(e) => {
              const v = Number(e.target.value);
              setElapsed(v);
              drawFrame(v);
            }}
            className="flex-1 accent-sky-400 cursor-pointer"
          />
          <span className="font-mono text-[11px] text-slate-300 w-16 text-right">
            {elapsed.toFixed(1)}s/{totalSec.toFixed(0)}s
          </span>
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            className="rounded-xl bg-white/10 hover:bg-white/20 p-2 text-white transition"
            title={muted ? "Unmute Cheerful Melody" : "Mute Audio"}
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4 text-emerald-400" />}
          </button>
          <button
            type="button"
            onClick={handleToggleFullscreen}
            className="rounded-xl bg-white/10 hover:bg-white/20 p-2 text-white transition"
            title="Toggle Fullscreen"
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>
          <button
            type="button"
            disabled={exporting}
            onClick={handleExportVideo}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 px-3.5 py-2 text-xs font-bold text-white hover:brightness-110 disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            {onExportComplete ? "Render & Save" : "Download Video"}
          </button>
        </div>
      </div>
    </div>
  );
};
