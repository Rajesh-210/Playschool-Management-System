import React, { useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Crop,
  Eye,
  EyeOff,
  Plus,
  Save,
  Trash2,
  Upload,
  UserCheck,
  ZoomIn,
} from "lucide-react";
import { apiRequest } from "../api/client";
import type { CreatorProfileItem, CreatorSkillGroup } from "../types";

export const CreatorCmsTab: React.FC = () => {
  const [profile, setProfile] = useState<CreatorProfileItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Interactive Canvas Cropper State
  const [sourceImgUrl, setSourceImgUrl] = useState<string | null>(null);
  const [sourceFileName, setSourceFileName] = useState("creator_portrait.jpg");
  const [cropZoom, setCropZoom] = useState(1.25);
  const [cropOffsetX, setCropOffsetX] = useState(0); // -100 to 100 %
  const [cropOffsetY, setCropOffsetY] = useState(0); // -100 to 100 %
  const [newSkillDraft, setNewSkillDraft] = useState<{ catIdx: number; name: string; desc: string }>({
    catIdx: 0,
    name: "",
    desc: "",
  });
  const [newModuleText, setNewModuleText] = useState("");

  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const loadedImageRef = useRef<HTMLImageElement | null>(null);

  const loadCreator = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await apiRequest<CreatorProfileItem>("/creator");
      setProfile(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load creator profile");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCreator();
  }, []);

  const renderCropCanvas = () => {
    const canvas = previewCanvasRef.current;
    const img = loadedImageRef.current;
    if (!canvas || !img || !img.complete) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(0, 0, W, H);

    // Base scale so image fills at least the 4:5 portrait frame cleanly
    const baseScale = Math.max(W / img.naturalWidth, H / img.naturalHeight);
    const effScale = baseScale * cropZoom;
    const drawW = img.naturalWidth * effScale;
    const drawH = img.naturalHeight * effScale;

    const maxShiftX = Math.max(0, (drawW - W) / 2);
    const maxShiftY = Math.max(0, (drawH - H) / 2);
    const dx = (W - drawW) / 2 + (cropOffsetX / 100) * Math.max(maxShiftX, W * 0.25);
    const dy = (H - drawH) / 2 + (cropOffsetY / 100) * Math.max(maxShiftY, H * 0.25);

    ctx.drawImage(img, dx, dy, drawW, drawH);
  };

  useEffect(() => {
    if (!sourceImgUrl) return;
    const img = new Image();
    img.onload = () => {
      loadedImageRef.current = img;
      renderCropCanvas();
    };
    img.src = sourceImgUrl;
  }, [sourceImgUrl]);

  useEffect(() => {
    renderCropCanvas();
  }, [cropZoom, cropOffsetX, cropOffsetY]);

  const handleSelectPhotoFile = (file: File | null) => {
    if (!file) return;
    if (sourceImgUrl) URL.revokeObjectURL(sourceImgUrl);
    setSourceFileName(file.name);
    setSourceImgUrl(URL.createObjectURL(file));
    setCropZoom(1.3);
    setCropOffsetX(0);
    setCropOffsetY(-5);
    setNotice("Adjust Zoom & Position to isolate only the center portrait, then click Save Portrait.");
  };

  const handleUploadCroppedPortrait = async () => {
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    setUploadingPhoto(true);
    setError("");
    setNotice("");
    try {
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), "image/jpeg", 0.92)
      );
      if (!blob) throw new Error("Could not render cropped image");
      const fd = new FormData();
      const baseName = sourceFileName.replace(/\.[^.]+$/, "") || "creator";
      fd.append("file", new File([blob], `${baseName}_cropped.jpg`, { type: "image/jpeg" }));

      const updated = await apiRequest<CreatorProfileItem>("/creator/photo", {
        method: "POST",
        body: fd,
      });
      setProfile(updated);
      if (sourceImgUrl) URL.revokeObjectURL(sourceImgUrl);
      setSourceImgUrl(null);
      setNotice("Profile portrait uploaded and published to Meet the Creator section!");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to upload cropped photo");
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleRemovePhoto = async () => {
    setUploadingPhoto(true);
    setError("");
    setNotice("");
    try {
      const updated = await apiRequest<CreatorProfileItem>("/creator/photo", { method: "DELETE" });
      setProfile(updated);
      setNotice("Creator profile photograph removed cleanly.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to remove photograph");
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const updated = await apiRequest<CreatorProfileItem>("/creator", {
        method: "PUT",
        body: JSON.stringify({
          is_visible: profile.is_visible,
          full_name: profile.full_name,
          professional_title: profile.professional_title,
          main_headline: profile.main_headline,
          tagline: profile.tagline,
          sub_tagline: profile.sub_tagline,
          signature_statement: profile.signature_statement,
          introduction: profile.introduction,
          skill_groups: profile.skill_groups,
          project_title: profile.project_title,
          project_description: profile.project_description,
          project_modules: profile.project_modules,
          contact_email: profile.contact_email,
          contact_phone: profile.contact_phone,
          github_url: profile.github_url,
          linkedin_url: profile.linkedin_url,
        }),
      });
      setProfile(updated);
      setNotice("Meet the Creator profile saved and live on the website.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save creator profile");
    } finally {
      setSaving(false);
    }
  };

  const handleAddSkill = () => {
    if (!profile || !newSkillDraft.name.trim()) return;
    const nextGroups: CreatorSkillGroup[] = profile.skill_groups.map((grp, idx) =>
      idx === newSkillDraft.catIdx
        ? {
            ...grp,
            skills: [
              ...grp.skills,
              { name: newSkillDraft.name.trim(), description: newSkillDraft.desc.trim() },
            ],
          }
        : grp
    );
    setProfile({ ...profile, skill_groups: nextGroups });
    setNewSkillDraft({ ...newSkillDraft, name: "", desc: "" });
  };

  const handleRemoveSkill = (catIdx: number, skillName: string) => {
    if (!profile) return;
    const nextGroups = profile.skill_groups.map((grp, idx) =>
      idx === catIdx
        ? { ...grp, skills: grp.skills.filter((s) => s.name !== skillName) }
        : grp
    );
    setProfile({ ...profile, skill_groups: nextGroups });
  };

  if (loading && !profile) {
    return (
      <div className="glass-panel rounded-3xl p-8 text-center text-sm font-semibold text-slate-600">
        Loading Meet the Creator CMS...
      </div>
    );
  }

  return (
    <div className="space-y-5">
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

      {/* 1. Profile Portrait Upload, Crop & Reposition Manager */}
      {profile && (
        <div className="glass-panel rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/70 pb-3">
            <div>
              <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <UserCheck className="h-4 w-4 text-blue-600" />
                Creator Profile Photograph (Crop, Preview &amp; Replace)
              </h3>
              <p className="text-xs text-slate-500">
                Upload your photo or collage, zoom &amp; reposition to isolate your center portrait,
                and save cleanly to persistent storage.
              </p>
            </div>
            <label className="inline-flex items-center gap-2 rounded-2xl bg-blue-50 border border-blue-200 px-3.5 py-2 text-xs font-extrabold text-blue-950 cursor-pointer">
              <input
                type="checkbox"
                checked={profile.is_visible}
                onChange={(e) => setProfile({ ...profile, is_visible: e.target.checked })}
              />
              {profile.is_visible ? (
                <Eye className="h-3.5 w-3.5 text-emerald-600" />
              ) : (
                <EyeOff className="h-3.5 w-3.5 text-slate-500" />
              )}
              Show &ldquo;Meet the Creator&rdquo; Section on Homepage
            </label>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left: Current Saved Photo / Placeholder */}
            <div className="lg:col-span-5 glass-subcard rounded-2xl p-4 space-y-3 text-center">
              <p className="text-[11px] font-extrabold uppercase text-slate-500">
                Current Live Profile Frame (4:5)
              </p>
              <div className="mx-auto w-48 aspect-[4/5] rounded-2xl overflow-hidden bg-slate-900 border-2 border-white shadow-md flex items-center justify-center">
                {profile.photo_url ? (
                  <img
                    src={profile.photo_url}
                    alt={profile.full_name}
                    className="h-full w-full object-cover object-top"
                  />
                ) : (
                  <div className="p-4 text-white text-center space-y-1">
                    <span className="inline-flex h-16 w-16 items-center justify-center rounded-full bg-sky-500/20 border border-cyan-400 text-2xl font-black text-cyan-300">
                      RC
                    </span>
                    <p className="text-[11px] text-slate-300">No portrait uploaded yet</p>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap justify-center gap-2 pt-1">
                <label className="glass-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold cursor-pointer">
                  <Upload className="h-3.5 w-3.5" />
                  {profile.photo_url ? "Replace Photo" : "Upload Photo"}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={(e) => handleSelectPhotoFile(e.target.files?.[0] || null)}
                  />
                </label>
                {profile.photo_url && (
                  <button
                    type="button"
                    disabled={uploadingPhoto}
                    onClick={handleRemovePhoto}
                    className="inline-flex items-center gap-1 rounded-xl bg-rose-500/15 border border-rose-200 px-3 py-2 text-xs font-bold text-rose-800"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Remove
                  </button>
                )}
              </div>
            </div>

            {/* Right: Interactive Crop & Reposition Preview */}
            <div className="lg:col-span-7 glass-subcard rounded-2xl p-4 space-y-3">
              {sourceImgUrl ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
                      <Crop className="h-3.5 w-3.5 text-blue-600" />
                      Preview &amp; Crop Center Portrait
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        URL.revokeObjectURL(sourceImgUrl);
                        setSourceImgUrl(null);
                      }}
                      className="text-xs font-bold text-slate-500 hover:text-slate-800"
                    >
                      Cancel
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                    <div className="mx-auto">
                      <canvas
                        ref={previewCanvasRef}
                        width={640}
                        height={800}
                        className="w-44 h-56 rounded-2xl border-2 border-blue-400 shadow-lg bg-slate-950"
                      />
                    </div>
                    <div className="space-y-2.5 text-xs">
                      <div>
                        <label className="font-bold text-slate-700 flex items-center justify-between mb-1">
                          <span className="inline-flex items-center gap-1">
                            <ZoomIn className="h-3.5 w-3.5 text-blue-600" /> Zoom
                          </span>
                          <span>{cropZoom.toFixed(2)}×</span>
                        </label>
                        <input
                          type="range"
                          min={1}
                          max={3.5}
                          step={0.05}
                          value={cropZoom}
                          onChange={(e) => setCropZoom(Number(e.target.value))}
                          className="w-full accent-blue-600"
                        />
                      </div>
                      <div>
                        <label className="font-bold text-slate-700 flex justify-between mb-1">
                          <span>Horizontal Position (X)</span>
                          <span>{cropOffsetX}%</span>
                        </label>
                        <input
                          type="range"
                          min={-100}
                          max={100}
                          step={1}
                          value={cropOffsetX}
                          onChange={(e) => setCropOffsetX(Number(e.target.value))}
                          className="w-full accent-blue-600"
                        />
                      </div>
                      <div>
                        <label className="font-bold text-slate-700 flex justify-between mb-1">
                          <span>Vertical Position (Y)</span>
                          <span>{cropOffsetY}%</span>
                        </label>
                        <input
                          type="range"
                          min={-100}
                          max={100}
                          step={1}
                          value={cropOffsetY}
                          onChange={(e) => setCropOffsetY(Number(e.target.value))}
                          className="w-full accent-blue-600"
                        />
                      </div>
                      <button
                        type="button"
                        disabled={uploadingPhoto}
                        onClick={handleUploadCroppedPortrait}
                        className="w-full glass-btn-primary rounded-xl py-2 text-xs font-extrabold disabled:opacity-50"
                      >
                        {uploadingPhoto ? "Saving Portrait..." : "Save Cropped Portrait to Server"}
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="py-10 text-center space-y-2 text-xs text-slate-500">
                  <Crop className="h-8 w-8 text-blue-500 mx-auto" />
                  <p className="font-bold text-slate-700">
                    Interactive Portrait Cropper &amp; Preview Ready
                  </p>
                  <p className="max-w-md mx-auto">
                    Click &ldquo;{profile.photo_url ? "Replace Photo" : "Upload Photo"}&rdquo; on the
                    left to select your portrait or collage, crop cleanly to your central photo, and
                    save without distorting your natural appearance.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 2. Editable Creator Profile, Skills, Featured Project & Contact Details */}
      {profile && (
        <form onSubmit={handleSaveProfile} className="space-y-5">
          <div className="glass-panel rounded-3xl p-5 sm:p-6 space-y-4">
            <h3 className="text-base font-extrabold text-slate-900">
              Identity, Narrative &amp; Contact Information
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="font-bold text-slate-600 block mb-1">Full Name</label>
                <input
                  required
                  value={profile.full_name}
                  onChange={(e) => setProfile({ ...profile, full_name: e.target.value })}
                  className="glass-input w-full rounded-2xl px-3.5 py-2"
                />
              </div>
              <div>
                <label className="font-bold text-slate-600 block mb-1">Professional Title</label>
                <input
                  required
                  value={profile.professional_title}
                  onChange={(e) => setProfile({ ...profile, professional_title: e.target.value })}
                  className="glass-input w-full rounded-2xl px-3.5 py-2"
                />
              </div>
              <div>
                <label className="font-bold text-slate-600 block mb-1">Main Headline</label>
                <input
                  required
                  value={profile.main_headline}
                  onChange={(e) => setProfile({ ...profile, main_headline: e.target.value })}
                  className="glass-input w-full rounded-2xl px-3.5 py-2"
                />
              </div>
              <div>
                <label className="font-bold text-slate-600 block mb-1">Sub-Tagline</label>
                <input
                  value={profile.sub_tagline}
                  onChange={(e) => setProfile({ ...profile, sub_tagline: e.target.value })}
                  className="glass-input w-full rounded-2xl px-3.5 py-2"
                />
              </div>
              <div className="md:col-span-2">
                <label className="font-bold text-slate-600 block mb-1">Tagline</label>
                <input
                  value={profile.tagline}
                  onChange={(e) => setProfile({ ...profile, tagline: e.target.value })}
                  className="glass-input w-full rounded-2xl px-3.5 py-2"
                />
              </div>
              <div className="md:col-span-2">
                <label className="font-bold text-slate-600 block mb-1">Introduction Bio</label>
                <textarea
                  required
                  rows={5}
                  value={profile.introduction}
                  onChange={(e) => setProfile({ ...profile, introduction: e.target.value })}
                  className="glass-input w-full rounded-2xl px-3.5 py-2"
                />
              </div>
              <div className="md:col-span-2">
                <label className="font-bold text-slate-600 block mb-1">Closing Signature Statement</label>
                <input
                  value={profile.signature_statement}
                  onChange={(e) => setProfile({ ...profile, signature_statement: e.target.value })}
                  className="glass-input w-full rounded-2xl px-3.5 py-2"
                />
              </div>
              <div>
                <label className="font-bold text-slate-600 block mb-1">Contact Email (optional)</label>
                <input
                  type="email"
                  placeholder="rajesh@example.com"
                  value={profile.contact_email}
                  onChange={(e) => setProfile({ ...profile, contact_email: e.target.value })}
                  className="glass-input w-full rounded-2xl px-3.5 py-2"
                />
              </div>
              <div>
                <label className="font-bold text-slate-600 block mb-1">Contact Phone (optional)</label>
                <input
                  placeholder="+91-..."
                  value={profile.contact_phone}
                  onChange={(e) => setProfile({ ...profile, contact_phone: e.target.value })}
                  className="glass-input w-full rounded-2xl px-3.5 py-2"
                />
              </div>
              <div>
                <label className="font-bold text-slate-600 block mb-1">GitHub URL (optional)</label>
                <input
                  placeholder="https://github.com/..."
                  value={profile.github_url}
                  onChange={(e) => setProfile({ ...profile, github_url: e.target.value })}
                  className="glass-input w-full rounded-2xl px-3.5 py-2"
                />
              </div>
              <div>
                <label className="font-bold text-slate-600 block mb-1">LinkedIn URL (optional)</label>
                <input
                  placeholder="https://linkedin.com/in/..."
                  value={profile.linkedin_url}
                  onChange={(e) => setProfile({ ...profile, linkedin_url: e.target.value })}
                  className="glass-input w-full rounded-2xl px-3.5 py-2"
                />
              </div>
            </div>
          </div>

          {/* 3. Editable Skills & Featured Project */}
          <div className="glass-panel rounded-3xl p-5 sm:p-6 space-y-4">
            <h3 className="text-base font-extrabold text-slate-900">
              Skills Catalog &amp; Featured Project Showcase
            </h3>

            <div className="space-y-3">
              {profile.skill_groups.map((grp, catIdx) => (
                <div key={grp.category} className="glass-subcard rounded-2xl p-3.5 space-y-2">
                  <p className="text-xs font-extrabold uppercase text-blue-800">{grp.category}</p>
                  <div className="flex flex-wrap gap-2">
                    {grp.skills.map((sk) => (
                      <span
                        key={sk.name}
                        className="inline-flex items-center gap-1.5 rounded-full bg-white border border-slate-200 px-3 py-1 text-xs font-bold text-slate-800"
                      >
                        {sk.name}
                        <button
                          type="button"
                          onClick={() => handleRemoveSkill(catIdx, sk.name)}
                          className="text-rose-500 hover:text-rose-700 font-black"
                          title="Remove skill"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
              ))}

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs pt-1">
                <select
                  value={newSkillDraft.catIdx}
                  onChange={(e) =>
                    setNewSkillDraft({ ...newSkillDraft, catIdx: Number(e.target.value) })
                  }
                  className="glass-input rounded-xl px-3 py-2"
                >
                  {profile.skill_groups.map((g, idx) => (
                    <option key={g.category} value={idx}>
                      {g.category}
                    </option>
                  ))}
                </select>
                <input
                  placeholder="New skill name"
                  value={newSkillDraft.name}
                  onChange={(e) => setNewSkillDraft({ ...newSkillDraft, name: e.target.value })}
                  className="glass-input rounded-xl px-3 py-2"
                />
                <input
                  placeholder="Short skill description"
                  value={newSkillDraft.desc}
                  onChange={(e) => setNewSkillDraft({ ...newSkillDraft, desc: e.target.value })}
                  className="glass-input rounded-xl px-3 py-2"
                />
                <button
                  type="button"
                  onClick={handleAddSkill}
                  className="rounded-xl bg-blue-600 text-white font-bold px-3 py-2 inline-flex items-center justify-center gap-1"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Skill
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs border-t border-slate-200/70 pt-3">
              <div>
                <label className="font-bold text-slate-600 block mb-1">Featured Project Title</label>
                <input
                  value={profile.project_title}
                  onChange={(e) => setProfile({ ...profile, project_title: e.target.value })}
                  className="glass-input w-full rounded-2xl px-3.5 py-2"
                />
              </div>
              <div className="flex items-end gap-2">
                <div className="flex-1">
                  <label className="font-bold text-slate-600 block mb-1">Add Project Module Tag</label>
                  <input
                    placeholder="e.g. Fee Management"
                    value={newModuleText}
                    onChange={(e) => setNewModuleText(e.target.value)}
                    className="glass-input w-full rounded-2xl px-3.5 py-2"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (!newModuleText.trim()) return;
                    setProfile({
                      ...profile,
                      project_modules: [...profile.project_modules, newModuleText.trim()],
                    });
                    setNewModuleText("");
                  }}
                  className="rounded-2xl bg-slate-900 text-white px-3.5 py-2 font-bold"
                >
                  Add
                </button>
              </div>
              <div className="md:col-span-2">
                <label className="font-bold text-slate-600 block mb-1">Project Description</label>
                <textarea
                  rows={2}
                  value={profile.project_description}
                  onChange={(e) => setProfile({ ...profile, project_description: e.target.value })}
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
                {saving ? "Saving..." : "Save Creator Profile"}
              </button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
};
