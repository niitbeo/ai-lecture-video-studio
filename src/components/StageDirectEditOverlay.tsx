'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Image as ImageIcon,
  Loader2,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { AnnotationType, AspectRatio, IngestedAsset, VideoBeat } from '@/core/video-dsl';

export interface PhotoCandidateItem {
  asset: IngestedAsset;
  source: import('@/core/video-dsl').ResolvedPhotoSource;
  providerLabel?: string;
  creditVi: string;
}

export interface ActiveLatexEditState {
  origTex: string;
  currentTex: string;
  targetId?: string;
}

export interface StageDirectEditOverlayProps {
  beat: VideoBeat;
  beatIndex: number;
  aspectRatio: AspectRatio;
  isActiveH5: boolean;
  playing: boolean;
  canvasTool: 'select' | 'focus' | AnnotationType;
  projectAssets: IngestedAsset[];
  photoSearchInput: string;
  onPhotoSearchInputChange: (v: string) => void;
  searchingCandidates: boolean;
  photoCandidates: PhotoCandidateItem[];
  uploadingBeatPhoto: boolean;
  onUploadPhoto: (file: File | null) => Promise<void>;
  onSearchPhotos: (query: string) => Promise<void>;
  onPickCandidate: (cand: PhotoCandidateItem) => void;
  onPickExistingAsset: (assetId: string) => void;
  onUpdateBeat: (patch: Partial<VideoBeat>) => void;
  h5InlineEditing: boolean;
  h5FormulaCount?: number;
  activeLatexEdit?: ActiveLatexEditState | null;
  onChangeLatexDraft?: (nextTex: string) => void;
  onApplyLatexEdit?: () => void;
  onCloseLatexEdit?: () => void;
  onStartH5InlineEdit: () => void;
  onSaveH5InlineEdit: () => void;
  onCancelH5InlineEdit: () => void;
}

export function StageDirectEditOverlay({
  beat,
  beatIndex,
  aspectRatio,
  isActiveH5,
  playing,
  canvasTool,
  projectAssets,
  photoSearchInput,
  onPhotoSearchInputChange,
  searchingCandidates,
  photoCandidates,
  uploadingBeatPhoto,
  onUploadPhoto,
  onSearchPhotos,
  onPickCandidate,
  onPickExistingAsset,
  onUpdateBeat,
  h5InlineEditing,
  h5FormulaCount = 0,
  activeLatexEdit = null,
  onChangeLatexDraft,
  onApplyLatexEdit,
  onCloseLatexEdit,
  onStartH5InlineEdit,
  onSaveH5InlineEdit,
  onCancelH5InlineEdit,
}: StageDirectEditOverlayProps) {
  const [activePopover, setActivePopover] = useState<null | 'photo' | 'text'>(null);
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Close popovers automatically when changing beat, starting playback, or switching drawing tool
  useEffect(() => {
    setActivePopover(null);
  }, [beat.id, playing, canvasTool]);

  if (playing || canvasTool !== 'select') return null;

  const isVertical = aspectRatio === '9:16';
  const isSplitRight = !isActiveH5 && beat.visualMode === 'image-focus' && beat.photoOverlay === 'canva-split-right';
  const isCanvaSplit =
    !isActiveH5 &&
    beat.visualMode === 'image-focus' &&
    (beat.photoOverlay === 'canva-split' ||
      beat.photoOverlay === 'canva-split-right' ||
      beat.photoOverlay === 'polaroid-collage' ||
      beat.photoOverlay === 'blueprint-callout' ||
      (!beat.photoOverlay && Boolean(beat.diagramLabels?.length)));
  const hasAnnotations = Boolean(beat.annotations && beat.annotations.length > 0);
  const imageAssets = projectAssets.filter((a) => a.kind === 'image' && Boolean(a.dataUrl));

  // Box percentages matching ExplainerCanvasRenderer.ts split/collage/blueprint layouts!
  const photoBoxStyle: React.CSSProperties = isVertical
    ? isSplitRight
      ? { left: '5.2%', top: '45.5%', width: '89.6%', height: '36.5%' }
      : { left: '5.2%', top: '4.5%', width: '89.6%', height: '36.5%' }
    : isSplitRight
      ? { left: '47.2%', top: '7.8%', width: '49.2%', height: '73.5%' }
      : { left: '3.6%', top: '7.8%', width: '49.2%', height: '73.5%' };
  const cardBoxStyle: React.CSSProperties = isVertical
    ? isSplitRight
      ? { left: '5.2%', top: '4.5%', width: '89.6%', height: '39%' }
      : { left: '5.2%', top: '43.2%', width: '89.6%', height: '39%' }
    : isSplitRight
      ? { left: '3.6%', top: '7.8%', width: '41.2%', height: '73.5%' }
      : { left: '55.2%', top: '7.8%', width: '41.2%', height: '73.5%' };

  const currentLabels =
    beat.diagramLabels && beat.diagramLabels.length > 0 ? beat.diagramLabels : [beat.title];

  const handleLabelChange = (idx: number, val: string) => {
    const next = [...currentLabels];
    next[idx] = val;
    onUpdateBeat({ diagramLabels: next });
  };

  const handleAddLabel = () => {
    if (currentLabels.length >= 4) return;
    onUpdateBeat({ diagramLabels: [...currentLabels, 'Ý mới...'] });
  };

  const handleRemoveLabel = (idx: number) => {
    if (currentLabels.length <= 1) return;
    onUpdateBeat({ diagramLabels: currentLabels.filter((_, i) => i !== idx) });
  };

  const openPhotoEditor = () => {
    if (!photoSearchInput.trim()) {
      onPhotoSearchInputChange((beat.imageQuery || beat.title || '').trim());
    }
    setActivePopover((cur) => (cur === 'photo' ? null : 'photo'));
  };

  const openTextEditor = () => {
    setActivePopover((cur) => (cur === 'text' ? null : 'text'));
  };

  return (
    <>
      {/* Hidden file picker for instant on-stage photo replacement */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0] ?? null;
          e.target.value = '';
          if (f) {
            void onUploadPhoto(f).then(() => setActivePopover(null));
          }
        }}
      />

      {/* MODE A: H5 Slide Direct Inline Text Editing Bar */}
      {isActiveH5 && (
        <div className="absolute top-2 right-2 z-20 flex items-center gap-1.5">
          {h5InlineEditing ? (
            <div
              className="flex items-center gap-1.5 rounded-xl border px-2.5 py-1 shadow-lg backdrop-blur-md"
              style={{
                background: 'rgba(15, 23, 42, 0.92)',
                borderColor: 'rgba(56, 189, 248, 0.55)',
                color: '#F8FAFC',
              }}
            >
              <span className="text-[10.5px] font-semibold text-sky-300 hidden sm:inline">
                {h5FormulaCount > 0
                  ? 'Click chữ để gõ · Click công thức (viền tím) để dán LaTeX'
                  : 'Click vào chữ trên slide để sửa trực tiếp'}
              </span>
              <button
                type="button"
                onClick={onSaveH5InlineEdit}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[10.5px] font-bold text-white"
                style={{ background: '#059669' }}
              >
                <Check className="w-3 h-3" /> Lưu chữ
              </button>
              <button
                type="button"
                onClick={onCancelH5InlineEdit}
                className="inline-flex items-center gap-0.5 rounded-lg px-2 py-0.5 text-[10.5px] font-semibold bg-white/10 hover:bg-white/20 text-slate-200"
              >
                <X className="w-3 h-3" /> Hủy
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onStartH5InlineEdit}
              className="inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[10.5px] font-bold shadow-md backdrop-blur-md transition opacity-75 hover:opacity-100"
              style={{
                background: 'rgba(15, 23, 42, 0.78)',
                borderColor: 'rgba(255, 255, 255, 0.22)',
                color: '#F8FAFC',
              }}
              title="Bật chế độ click trực tiếp vào chữ trên slide H5 để chỉnh sửa (0 token)"
            >
              <Pencil className="w-3 h-3 text-sky-300" />
              Sửa chữ
            </button>
          )}
        </div>
      )}

      {/* POPOVER 3: Direct LaTeX Formula Editor (Docked neatly at bottom so user sees live KaTeX preview on slide!) */}
      {isActiveH5 && h5InlineEditing && activeLatexEdit && (
        <div
          className="absolute left-3 right-3 bottom-3 z-30 flex justify-center pointer-events-none"
        >
          <div
            className="pointer-events-auto w-full max-w-[520px] rounded-2xl border p-3 shadow-2xl space-y-2 backdrop-blur-md"
            style={{
              background: 'var(--bg-surface)',
              borderColor: '#A855F7',
              color: 'var(--ink-primary)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-bold flex items-center gap-1.5">
                <span
                  className="inline-flex items-center justify-center rounded-md px-1.5 py-0.5 text-[10px] font-mono font-extrabold text-white"
                  style={{ background: '#9333EA' }}
                >
                  TeX
                </span>
                Sửa / Dán công thức LaTeX (cập nhật trực tiếp trên slide)
              </div>
              <button
                type="button"
                onClick={onCloseLatexEdit}
                className="p-1 rounded-lg hover:opacity-75"
                style={{ color: 'var(--ink-muted)' }}
                aria-label="Đóng sửa LaTeX"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <textarea
              rows={2}
              value={activeLatexEdit.currentTex}
              onChange={(e) => onChangeLatexDraft?.(e.target.value)}
              placeholder="Dán mã LaTeX từ Word / Overleaf / ChatGPT (VD: BIC = L(\hat{\theta}) - \frac{k}{2}\ln(n))..."
              className="w-full rounded-lg border px-2.5 py-1.5 text-xs font-mono outline-none resize-none"
              style={{
                background: 'var(--bg-elevated)',
                borderColor: 'var(--border-strong)',
                color: 'var(--ink-primary)',
              }}
            />

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1">
                {[
                  { label: 'Phân số', tex: '\\frac{a}{b}' },
                  { label: 'Tổng Σ', tex: '\\sum_{i=1}^{n}' },
                  { label: 'Tích phân ∫', tex: '\\int_{a}^{b}' },
                  { label: 'Căn √', tex: '\\sqrt{x}' },
                  { label: 'Mũ ^', tex: 'x^{2}' },
                  { label: 'θ / α', tex: '\\hat{\\theta}' },
                ].map((chip) => (
                  <button
                    key={chip.label}
                    type="button"
                    onClick={() =>
                      onChangeLatexDraft?.(
                        `${activeLatexEdit.currentTex}${activeLatexEdit.currentTex.endsWith(' ') || !activeLatexEdit.currentTex ? '' : ' '}${chip.tex}`,
                      )
                    }
                    className="rounded-md border px-1.5 py-0.5 text-[10px] font-semibold hover:opacity-85"
                    style={{
                      background: 'var(--bg-elevated)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--ink-secondary)',
                    }}
                    title={`Chèn nhanh ${chip.tex}`}
                  >
                    + {chip.label}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={onCloseLatexEdit}
                  className="rounded-lg border px-2.5 py-1 text-[11px] font-semibold"
                  style={{ borderColor: 'var(--border-strong)', color: 'var(--ink-secondary)' }}
                >
                  Hủy
                </button>
                <button
                  type="button"
                  onClick={onApplyLatexEdit}
                  className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold text-white"
                  style={{ background: '#9333EA' }}
                >
                  <Check className="w-3 h-3" /> Áp dụng LaTeX
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODE B: Canva-Split Direct Click Hotspots (Photo Left + Text Card Right) */}
      {isCanvaSplit && !activePopover && (
        <>
          {/* Photo Hotspot */}
          <div
            style={photoBoxStyle}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              const f = e.dataTransfer.files?.[0] ?? null;
              if (f) void onUploadPhoto(f);
            }}
            onClick={hasAnnotations ? undefined : openPhotoEditor}
            className={`group absolute z-10 rounded-xl transition-all ${
              hasAnnotations ? 'pointer-events-none' : 'cursor-pointer hover:ring-2 hover:ring-sky-400/90 hover:bg-sky-500/10'
            } ${dragOver ? 'ring-2 ring-emerald-400 bg-emerald-500/15' : ''}`}
            title={hasAnnotations ? undefined : 'Click vào bức ảnh để thay đổi ảnh mới hoặc kéo thả ảnh từ máy'}
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                openPhotoEditor();
              }}
              aria-label="Click để đổi ảnh cảnh này"
              className={`pointer-events-auto absolute top-2 right-2 inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10.5px] font-bold text-white shadow-md backdrop-blur-md transition-all ${
                hasAnnotations
                  ? 'opacity-80 hover:opacity-100'
                  : 'opacity-75 group-hover:opacity-100 group-hover:scale-105'
              }`}
              style={{
                background: 'rgba(15, 23, 42, 0.82)',
                border: '1px solid rgba(255, 255, 255, 0.24)',
              }}
            >
              <ImageIcon className="w-3 h-3 text-sky-300" />
              Đổi ảnh
            </button>
          </div>

          {/* Text Card Hotspot */}
          <div
            style={cardBoxStyle}
            onClick={hasAnnotations ? undefined : openTextEditor}
            className={`group absolute z-10 rounded-xl transition-all ${
              hasAnnotations ? 'pointer-events-none' : 'cursor-pointer hover:ring-2 hover:ring-amber-400/90 hover:bg-amber-500/5'
            }`}
            title={hasAnnotations ? undefined : 'Click vào thẻ nội dung để sửa tiêu đề & các ý chính trực tiếp'}
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                openTextEditor();
              }}
              aria-label="Click để sửa chữ trên thẻ"
              className={`pointer-events-auto absolute top-2 right-2 inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10.5px] font-bold text-white shadow-md backdrop-blur-md transition-all ${
                hasAnnotations
                  ? 'opacity-80 hover:opacity-100'
                  : 'opacity-75 group-hover:opacity-100 group-hover:scale-105'
              }`}
              style={{
                background: 'rgba(15, 23, 42, 0.82)',
                border: '1px solid rgba(255, 255, 255, 0.24)',
              }}
            >
              <Pencil className="w-3 h-3 text-amber-300" />
              Sửa chữ
            </button>
          </div>
        </>
      )}

      {/* MODE C: Other Canvas Modes (Full-Bleed Image, Diagram-2D, Title-Card) Quick Corner Chips */}
      {!isActiveH5 && !isCanvaSplit && !activePopover && (
        <div className="absolute top-2 right-2 z-10 flex items-center gap-1.5">
          {beat.visualMode === 'image-focus' && (
            <button
              type="button"
              onClick={openPhotoEditor}
              aria-label="Click để đổi ảnh cảnh này"
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10.5px] font-bold text-white shadow-md backdrop-blur-md transition opacity-80 hover:opacity-100"
              style={{
                background: 'rgba(15, 23, 42, 0.82)',
                border: '1px solid rgba(255, 255, 255, 0.22)',
              }}
            >
              <ImageIcon className="w-3 h-3 text-sky-300" />
              Đổi ảnh
            </button>
          )}
          <button
            type="button"
            onClick={openTextEditor}
            aria-label="Click để sửa chữ trên thẻ"
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10.5px] font-bold text-white shadow-md backdrop-blur-md transition opacity-80 hover:opacity-100"
            style={{
              background: 'rgba(15, 23, 42, 0.82)',
              border: '1px solid rgba(255, 255, 255, 0.22)',
            }}
          >
            <Pencil className="w-3 h-3 text-amber-300" />
            Sửa chữ
          </button>
        </div>
      )}

      {/* POPOVER 1: Direct On-Stage Photo Replacer */}
      {activePopover === 'photo' && (
        <div
          className="absolute inset-0 z-30 flex items-center justify-center p-3 bg-slate-950/45 backdrop-blur-[2px]"
          onClick={() => setActivePopover(null)}
        >
          <div
            className="w-full max-w-[440px] max-h-full overflow-y-auto rounded-2xl border p-3.5 shadow-2xl space-y-2.5"
            style={{
              background: 'var(--bg-surface)',
              borderColor: 'var(--border-strong)',
              color: 'var(--ink-primary)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-bold flex items-center gap-1.5">
                <ImageIcon className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                Đổi hình ảnh Cảnh #{beatIndex + 1}
              </div>
              <button
                type="button"
                onClick={() => setActivePopover(null)}
                className="p-1 rounded-lg hover:opacity-75"
                style={{ color: 'var(--ink-muted)' }}
                aria-label="Đóng"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* 1. Upload from computer */}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploadingBeatPhoto}
              className="w-full flex items-center justify-center gap-2 rounded-xl border border-dashed px-3 py-2 text-xs font-bold transition hover:opacity-90"
              style={{
                background: 'var(--bg-elevated)',
                borderColor: 'var(--accent)',
                color: 'var(--accent)',
              }}
            >
              {uploadingBeatPhoto ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Upload className="w-3.5 h-3.5" />
              )}
              {uploadingBeatPhoto ? 'Đang tải ảnh lên...' : 'Tải ảnh từ máy tính (PNG / JPG / WebP)'}
            </button>

            {/* 2. Search 0-token real photos */}
            <div className="space-y-1.5">
              <div className="text-[10.5px] font-semibold" style={{ color: 'var(--ink-secondary)' }}>
                Hoặc tìm ảnh thực tế miễn phí (Wikimedia · Openverse · 0đ):
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={photoSearchInput}
                  onChange={(e) => onPhotoSearchInputChange(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && photoSearchInput.trim()) {
                      e.preventDefault();
                      void onSearchPhotos(photoSearchInput.trim());
                    }
                  }}
                  placeholder="Nhập từ khóa tiếng Anh hoặc Việt (VD: cybersecurity network)..."
                  className="flex-1 rounded-lg border px-2.5 py-1.5 text-xs outline-none"
                  style={{
                    background: 'var(--bg-elevated)',
                    borderColor: 'var(--border-strong)',
                    color: 'var(--ink-primary)',
                  }}
                />
                <button
                  type="button"
                  disabled={searchingCandidates || !photoSearchInput.trim()}
                  onClick={() => void onSearchPhotos(photoSearchInput.trim())}
                  className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold text-white shrink-0 disabled:opacity-50"
                  style={{ background: 'var(--accent)' }}
                >
                  {searchingCandidates ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Search className="w-3.5 h-3.5" />
                  )}
                  Tìm
                </button>
              </div>
            </div>

            {/* Candidate grid */}
            {photoCandidates.length > 0 && (
              <div className="grid grid-cols-2 gap-1.5">
                {photoCandidates.map((cand) => (
                  <button
                    key={cand.asset.id}
                    type="button"
                    onClick={() => {
                      onPickCandidate(cand);
                      setActivePopover(null);
                    }}
                    className="group relative rounded-lg border overflow-hidden text-left transition hover:ring-2 hover:ring-sky-400"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    {cand.asset.dataUrl && (
                      <img
                        src={cand.asset.dataUrl}
                        alt={cand.asset.name}
                        className="w-full h-20 object-cover"
                      />
                    )}
                    <span className="absolute bottom-1 left-1 rounded px-1.5 py-0.5 text-[9px] font-bold bg-slate-900/80 text-white">
                      {cand.providerLabel || 'Ảnh miễn phí'}
                    </span>
                  </button>
                ))}
              </div>
            )}

            {/* 3. Existing images in project */}
            {imageAssets.length > 0 && (
              <div className="space-y-1 pt-1 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                <div className="text-[10px] font-semibold" style={{ color: 'var(--ink-muted)' }}>
                  Ảnh đã có trong bài giảng ({imageAssets.length}):
                </div>
                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                  {imageAssets.slice(0, 8).map((a) => {
                    const selected = beat.assetId === a.id;
                    return (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => {
                          onPickExistingAsset(a.id);
                          setActivePopover(null);
                        }}
                        className="relative shrink-0 rounded-lg border overflow-hidden"
                        style={{
                          borderColor: selected ? 'var(--accent)' : 'var(--border-subtle)',
                          boxShadow: selected ? '0 0 0 2px var(--accent)' : 'none',
                        }}
                        title={a.name}
                      >
                        <img src={a.dataUrl} alt={a.name} className="w-14 h-10 object-cover" />
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* POPOVER 2: Direct On-Stage Live Text Editor (Title + Bullet Points) */}
      {activePopover === 'text' && (
        <div
          className="absolute inset-0 z-30 flex items-center justify-center p-3 bg-slate-950/35 backdrop-blur-[1px]"
          onClick={() => setActivePopover(null)}
        >
          <div
            className="w-full max-w-[400px] max-h-full overflow-y-auto rounded-2xl border p-3.5 shadow-2xl space-y-2.5"
            style={{
              background: 'var(--bg-surface)',
              borderColor: 'var(--border-strong)',
              color: 'var(--ink-primary)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-bold flex items-center gap-1.5">
                <Pencil className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                Sửa chữ trực tiếp trên slide (Cảnh #{beatIndex + 1})
              </div>
              <button
                type="button"
                onClick={() => setActivePopover(null)}
                className="p-1 rounded-lg hover:opacity-75"
                style={{ color: 'var(--ink-muted)' }}
                aria-label="Đóng"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1">
              <label className="text-[10.5px] font-bold" style={{ color: 'var(--ink-secondary)' }}>
                Tiêu đề chính trên slide
              </label>
              <input
                type="text"
                value={beat.title}
                onChange={(e) => onUpdateBeat({ title: e.target.value })}
                className="w-full rounded-lg border px-2.5 py-1.5 text-xs font-semibold outline-none"
                style={{
                  background: 'var(--bg-elevated)',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--ink-primary)',
                }}
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-[10.5px] font-bold" style={{ color: 'var(--ink-secondary)' }}>
                  Các ý chính hiển thị trên thẻ ({currentLabels.length})
                </label>
                {currentLabels.length < 4 && (
                  <button
                    type="button"
                    onClick={handleAddLabel}
                    className="inline-flex items-center gap-0.5 text-[10.5px] font-bold hover:underline"
                    style={{ color: 'var(--accent)' }}
                  >
                    <Plus className="w-3 h-3" /> Thêm ý
                  </button>
                )}
              </div>
              <div className="space-y-1.5">
                {currentLabels.map((lbl, idx) => (
                  <div key={idx} className="flex items-center gap-1.5">
                    <span
                      className="w-5 h-5 rounded-full text-[10px] font-bold flex items-center justify-center text-white shrink-0"
                      style={{ background: idx === 0 ? 'var(--accent)' : idx === 1 ? '#0F766E' : '#2563EB' }}
                    >
                      {idx + 1}
                    </span>
                    <input
                      type="text"
                      value={lbl}
                      onChange={(e) => handleLabelChange(idx, e.target.value)}
                      className="flex-1 rounded-lg border px-2.5 py-1 text-xs outline-none"
                      style={{
                        background: 'var(--bg-elevated)',
                        borderColor: 'var(--border-strong)',
                        color: 'var(--ink-primary)',
                      }}
                    />
                    {currentLabels.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveLabel(idx)}
                        className="p-1 rounded-lg hover:bg-red-500/10 text-red-500 shrink-0"
                        title="Xóa ý này"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => setActivePopover(null)}
                className="inline-flex items-center gap-1 rounded-lg px-3 py-1 text-xs font-bold text-white"
                style={{ background: 'var(--accent)' }}
              >
                <Check className="w-3.5 h-3.5" /> Xong
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
