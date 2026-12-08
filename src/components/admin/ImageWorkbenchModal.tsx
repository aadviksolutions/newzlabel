"use client";

import { useEffect, useRef, useState } from "react";
import { Crop, Image as ImageIcon, Link2, Upload, X } from "lucide-react";

interface MediaAsset {
  id: string;
  title: string;
  file_url: string;
  credit_text: string;
  source_name: string;
}

interface ImageWorkbenchModalProps {
  open: boolean;
  initialMode?: "preview" | "upload" | "library" | "url";
  currentImageUrl: string | null;
  currentCredit: string;
  defaultHeadline: string;
  imageSource?: string | null;
  imageLicenseStatus?: string | null;
  imageProcessingStatus?: string | null;
  imageWidth?: number | null;
  imageHeight?: number | null;
  imageError?: string | null;
  onClose: () => void;
  onSaveImage: (url: string, credit: string) => Promise<void> | void;
  onRemoveImage?: () => Promise<void> | void;
  onCheckStatus?: () => Promise<void> | void;
}

export function ImageWorkbenchModal(props: ImageWorkbenchModalProps) {
  if (!props.open) return null;
  return (
    <ImageWorkbenchModalInner
      key={`${props.initialMode || "preview"}-${props.currentImageUrl || "none"}-${props.defaultHeadline}`}
      {...props}
    />
  );
}

function ImageWorkbenchModalInner({
  initialMode = "preview",
  currentImageUrl,
  currentCredit,
  defaultHeadline,
  imageSource,
  imageLicenseStatus,
  imageProcessingStatus,
  imageWidth,
  imageHeight,
  imageError,
  onClose,
  onSaveImage,
  onRemoveImage,
  onCheckStatus,
}: ImageWorkbenchModalProps) {
  const [tab, setTab] = useState<"preview" | "upload" | "library" | "url">(initialMode);
  const [creditText, setCreditText] = useState(currentCredit || "NEWZ LABEL");
  const [externalUrl, setExternalUrl] = useState(currentImageUrl || "");
  const [mediaList, setMediaList] = useState<MediaAsset[]>([]);
  const [loadingMedia, setLoadingMedia] = useState(initialMode === "library");

  // Canvas Crop state
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewSrc, setPreviewSrc] = useState<string>("");
  const [aspect, setAspect] = useState<"16:9" | "4:3" | "free">("16:9");
  const [zoom, setZoom] = useState(1);
  const [panX, setPanX] = useState(50);
  const [panY, setPanY] = useState(50);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    if (tab !== "library") return;
    let active = true;
    fetch("/api/admin/media")
      .then((r) => r.json())
      .then((d) => {
        if (!active) return;
        setMediaList(d.media || []);
        setLoadingMedia(false);
      })
      .catch(() => {
        if (active) setLoadingMedia(false);
      });
    return () => {
      active = false;
    };
  }, [tab]);

  function handleFilePick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setSelectedFile(file);
    setError("");
    const reader = new FileReader();
    reader.onload = () => {
      setPreviewSrc(String(reader.result || ""));
      setZoom(1);
      setPanX(50);
      setPanY(50);
    };
    reader.readAsDataURL(file);
  }

  async function cropAndUpload() {
    if (!selectedFile || !imgRef.current) {
      setError("Choose an image file first.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const img = imgRef.current;
      const natW = img.naturalWidth || 1200;
      const natH = img.naturalHeight || 675;

      const targetRatio =
        aspect === "16:9" ? 16 / 9 : aspect === "4:3" ? 4 / 3 : natW / natH;

      let baseCropW = natW;
      let baseCropH = natW / targetRatio;
      if (baseCropH > natH) {
        baseCropH = natH;
        baseCropW = natH * targetRatio;
      }

      const cropW = Math.max(100, Math.round(baseCropW / zoom));
      const cropH = Math.max(100, Math.round(baseCropH / zoom));
      const maxX = Math.max(0, natW - cropW);
      const maxY = Math.max(0, natH - cropH);
      const sx = Math.round((panX / 100) * maxX);
      const sy = Math.round((panY / 100) * maxY);

      const outW = Math.min(1600, cropW);
      const outH = Math.round(outW / (cropW / cropH));

      const canvas = document.createElement("canvas");
      canvas.width = outW;
      canvas.height = outH;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas context unavailable");
      ctx.drawImage(img, sx, sy, cropW, cropH, 0, 0, outW, outH);

      const blob: Blob = await new Promise((resolve, reject) =>
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error("Crop export failed"))),
          "image/jpeg",
          0.92
        )
      );

      const fd = new FormData();
      fd.append("file", new File([blob], selectedFile.name.replace(/\.\w+$/, ".jpg"), { type: "image/jpeg" }));
      fd.append("title", defaultHeadline.slice(0, 120) || selectedFile.name);
      fd.append("alt_text_en", defaultHeadline || selectedFile.name);
      fd.append("credit_text", creditText.trim() || "NEWZ LABEL");
      fd.append("source_name", creditText.trim() || "NEWZ LABEL");

      const uploadRes = await fetch("/api/admin/media", { method: "POST", body: fd });
      const data = await uploadRes.json();
      if (!uploadRes.ok || !data.item?.file_url) {
        throw new Error(data.error || "Upload failed");
      }

      await onSaveImage(data.item.file_url, creditText.trim() || "NEWZ LABEL");
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Crop & upload failed");
    } finally {
      setSaving(false);
    }
  }

  async function saveUrl() {
    if (!externalUrl.trim()) {
      setError("Enter a valid image URL.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      await onSaveImage(externalUrl.trim(), creditText.trim() || "NEWZ LABEL");
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save URL");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded shadow-2xl border-t-4 border-[#F20D18]">
        <div className="p-4 border-b border-[#E5E5E5] flex items-center justify-between bg-[#080808] text-white">
          <div>
            <h3 className="text-sm font-black uppercase tracking-wider">
              Editorial Image Preview, Upload &amp; Crop
            </h3>
            <p className="text-[11px] text-neutral-300 line-clamp-1 mt-0.5">
              {defaultHeadline}
            </p>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 hover:bg-neutral-800 rounded">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="flex flex-wrap gap-1 px-4 pt-3 border-b border-[#E5E5E5] bg-[#F5F5F5] text-xs font-bold">
          {[
            { key: "preview", label: "Full Preview", icon: ImageIcon },
            { key: "upload", label: "Upload & Crop New Image", icon: Crop },
            { key: "library", label: "Media Library", icon: Upload },
            { key: "url", label: "Replace with Image URL", icon: Link2 },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => {
                  const next = t.key as typeof tab;
                  if (next === "library" && mediaList.length === 0) {
                    setLoadingMedia(true);
                  }
                  setTab(next);
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-t border-b-2 transition-colors ${tab === t.key
                  ? "bg-white text-[#F20D18] border-[#F20D18]"
                  : "text-[#404040] border-transparent hover:text-[#080808]"
                  }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        <div className="p-5 space-y-4">
          {error && (
            <div className="p-3 bg-red-50 border-l-4 border-[#F20D18] text-xs font-bold text-[#C90012]">
              {error}
            </div>
          )}

          {tab === "preview" && (
            <div className="space-y-3">
              {currentImageUrl ? (
                <>
                  <div className="bg-[#080808] rounded overflow-hidden flex items-center justify-center max-h-[55vh]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={currentImageUrl}
                      alt={defaultHeadline}
                      className="max-h-[55vh] w-auto object-contain"
                    />
                  </div>
                  <div className="bg-[#F5F5F5] p-3.5 rounded border border-[#E5E5E5] space-y-3 text-xs">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <div>
                        <span className="font-bold text-[#080808]">Image Source:</span>{" "}
                        <span className="text-[#404040]">{imageSource || "Editorial / RSS"}</span>
                      </div>
                      <div>
                        <span className="font-bold text-[#080808]">License Status:</span>{" "}
                        <span className="text-[#404040]">{imageLicenseStatus || "verified"}</span>
                      </div>
                      <div>
                        <span className="font-bold text-[#080808]">Status &amp; Dimensions:</span>{" "}
                        <span className="text-[#404040]">
                          {imageProcessingStatus || "ready"}
                          {imageWidth && imageHeight ? ` (${imageWidth}x${imageHeight})` : ""}
                        </span>
                      </div>
                    </div>

                    {imageError && (
                      <div className="text-[#C90012] font-semibold">Error: {imageError}</div>
                    )}

                    <div className="flex flex-wrap items-end gap-2">
                      <div className="flex-1 min-w-[200px]">
                        <label className="block font-bold mb-1">Edit Image Credit / Attribution</label>
                        <input
                          type="text"
                          value={creditText}
                          onChange={(e) => setCreditText(e.target.value)}
                          className="w-full px-3 py-1.5 border border-[#D4D4D4] rounded bg-white"
                        />
                      </div>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={async () => {
                          setSaving(true);
                          await onSaveImage(currentImageUrl, creditText.trim() || "NEWZ LABEL");
                          setSaving(false);
                          onClose();
                        }}
                        className="px-3 py-1.5 bg-[#080808] hover:bg-neutral-800 text-white font-bold rounded"
                      >
                        Save Credit
                      </button>
                      <button
                        type="button"
                        onClick={() => setTab("upload")}
                        className="px-3 py-1.5 bg-[#F20D18] hover:bg-[#C90012] text-white font-bold rounded"
                      >
                        Replace / Upload Image
                      </button>
                      {onCheckStatus && (
                        <button
                          type="button"
                          onClick={async () => {
                            setSaving(true);
                            await onCheckStatus();
                            setSaving(false);
                          }}
                          className="px-3 py-1.5 border border-[#080808] bg-white hover:bg-neutral-100 text-[#080808] font-bold rounded"
                        >
                          Check Image Status
                        </button>
                      )}
                      {onRemoveImage && (
                        <button
                          type="button"
                          onClick={async () => {
                            setSaving(true);
                            await onRemoveImage();
                            setSaving(false);
                            onClose();
                          }}
                          className="px-3 py-1.5 border border-[#F20D18] text-[#C90012] hover:bg-red-50 font-bold rounded"
                        >
                          Remove Image
                        </button>
                      )}
                    </div>
                  </div>
                </>
              ) : (
                <div className="p-8 bg-[#F5F5F5] border-2 border-dashed border-[#F20D18] text-center rounded space-y-3">
                  <p className="text-sm font-bold text-[#C90012]">
                    No featured image available for this news story. Published news requires a verified image.
                  </p>
                  {imageError && <p className="text-xs text-[#707070]">{imageError}</p>}
                  <div className="flex flex-wrap justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => setTab("upload")}
                      className="px-4 py-2 bg-[#F20D18] text-white text-xs font-black uppercase rounded"
                    >
                      Upload &amp; Crop Image
                    </button>
                    <button
                      type="button"
                      onClick={() => setTab("library")}
                      className="px-4 py-2 bg-[#080808] text-white text-xs font-bold uppercase rounded"
                    >
                      Select from Library
                    </button>
                    {onCheckStatus && (
                      <button
                        type="button"
                        onClick={async () => {
                          setSaving(true);
                          await onCheckStatus();
                          setSaving(false);
                          onClose();
                        }}
                        className="px-4 py-2 border border-[#080808] text-[#080808] bg-white text-xs font-bold uppercase rounded"
                      >
                        Try Re-Extract from Source
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === "upload" && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block font-bold mb-1">Choose Image File (JPG/PNG/WebP)</label>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/avif"
                    onChange={handleFilePick}
                    className="w-full px-3 py-2 border border-[#D4D4D4] rounded bg-[#F5F5F5]"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Image Credit / Attribution *</label>
                  <input
                    type="text"
                    value={creditText}
                    onChange={(e) => setCreditText(e.target.value)}
                    placeholder="e.g. PIB / NEWZ LABEL / Agency"
                    className="w-full px-3 py-2 border border-[#D4D4D4] rounded"
                  />
                </div>
              </div>

              {previewSrc && (
                <div className="space-y-3 border border-[#E5E5E5] p-4 rounded bg-[#F5F5F5]">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-1.5 font-bold">
                      <span>Crop Ratio:</span>
                      {(["16:9", "4:3", "free"] as const).map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => setAspect(r)}
                          className={`px-2.5 py-1 rounded border ${aspect === r
                            ? "bg-[#F20D18] text-white border-[#F20D18]"
                            : "bg-white border-[#D4D4D4]"
                            }`}
                        >
                          {r.toUpperCase()}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div
                    className={`relative w-full max-w-xl mx-auto overflow-hidden bg-[#080808] border-2 border-[#F20D18] ${aspect === "16:9" ? "aspect-video" : aspect === "4:3" ? "aspect-[4/3]" : "max-h-72"
                      }`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      ref={imgRef}
                      src={previewSrc}
                      alt="Crop preview"
                      className="w-full h-full object-cover transition-transform"
                      style={{
                        objectPosition: `${panX}% ${panY}%`,
                        transform: `scale(${zoom})`,
                      }}
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    <label className="block">
                      <span className="font-bold">Zoom ({zoom.toFixed(1)}x)</span>
                      <input
                        type="range"
                        min={1}
                        max={2.5}
                        step={0.1}
                        value={zoom}
                        onChange={(e) => setZoom(Number(e.target.value))}
                        className="w-full accent-[#F20D18]"
                      />
                    </label>
                    <label className="block">
                      <span className="font-bold">Horizontal Focus ({panX}%)</span>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={panX}
                        onChange={(e) => setPanX(Number(e.target.value))}
                        className="w-full accent-[#F20D18]"
                      />
                    </label>
                    <label className="block">
                      <span className="font-bold">Vertical Focus ({panY}%)</span>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={panY}
                        onChange={(e) => setPanY(Number(e.target.value))}
                        className="w-full accent-[#F20D18]"
                      />
                    </label>
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={cropAndUpload}
                      className="px-5 py-2 bg-[#F20D18] hover:bg-[#C90012] text-white text-xs font-black uppercase rounded disabled:opacity-50"
                    >
                      {saving ? "Uploading Cropped Image..." : "Crop, Upload & Set Featured Image"}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === "library" && (
            <div className="space-y-3">
              {loadingMedia ? (
                <div className="p-6 text-center text-xs text-[#707070]">Loading media library...</div>
              ) : mediaList.length === 0 ? (
                <div className="p-6 text-center text-xs text-[#707070]">
                  No media items uploaded yet. Use Upload &amp; Crop tab to add authorized photos.
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 max-h-96 overflow-y-auto">
                  {mediaList.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={async () => {
                        setSaving(true);
                        await onSaveImage(m.file_url, m.credit_text || m.source_name);
                        setSaving(false);
                        onClose();
                      }}
                      className="group text-left border border-[#E5E5E5] hover:border-[#F20D18] rounded overflow-hidden bg-white"
                    >
                      <div className="aspect-video bg-neutral-100 overflow-hidden">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={m.file_url} alt={m.title} className="w-full h-full object-cover" />
                      </div>
                      <div className="p-2 text-[11px]">
                        <div className="font-bold truncate text-[#080808] group-hover:text-[#F20D18]">
                          {m.title}
                        </div>
                        <div className="text-[#707070] truncate">{m.credit_text}</div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === "url" && (
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-bold mb-1">Authorized Image URL *</label>
                <input
                  type="url"
                  value={externalUrl}
                  onChange={(e) => setExternalUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full px-3 py-2 border border-[#D4D4D4] rounded"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">Image Credit / Attribution *</label>
                <input
                  type="text"
                  value={creditText}
                  onChange={(e) => setCreditText(e.target.value)}
                  placeholder="Publisher / Photo Agency"
                  className="w-full px-3 py-2 border border-[#D4D4D4] rounded"
                />
              </div>
              {externalUrl && (
                <div className="w-64 aspect-video bg-neutral-100 border rounded overflow-hidden">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={externalUrl} alt="URL preview" className="w-full h-full object-cover" />
                </div>
              )}
              <button
                type="button"
                disabled={saving}
                onClick={saveUrl}
                className="px-5 py-2 bg-[#F20D18] hover:bg-[#C90012] text-white font-black uppercase rounded disabled:opacity-50"
              >
                {saving ? "Saving..." : "Apply Featured Image"}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
