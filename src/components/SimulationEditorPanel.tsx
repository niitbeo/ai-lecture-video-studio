'use client';

import React, { useEffect, useState } from 'react';
import {
  Code2,
  Download,
  ExternalLink,
  Languages,
  Loader2,
  Plus,
  RefreshCw,
  Sliders,
  Sparkles,
  Trash2,
  Volume2,
  Wand2,
} from 'lucide-react';
import {
  SIMULATION_SURFACE_OPTIONS,
  themeIdToSimulationSurface,
  VOICE_OPTIONS,
  type AspectRatio,
  type LectureVideoProject,
  type VideoBeat,
  type VideoThemeId,
  type VoiceId,
} from '@/core/video-dsl';

export interface SimulationEditorPanelProps {
  project: LectureVideoProject;
  activeBeatIdx: number;
  synthesizing: boolean;
  synthesizingBeatId: string | null;
  generatingH5: boolean;
  translatingEn: boolean;
  exportingMp4: boolean;
  exportingLmsHtml: boolean;
  exportProgress: { pct: number; label: string } | null;
  h5CustomInstruction: string;
  onChangeH5CustomInstruction: (val: string) => void;
  onSelectBeat: (idx: number) => void;
  onUpdateBeat: (beatIdx: number, patch: Partial<VideoBeat>) => void;
  onAddBeat: () => void;
  onRemoveBeat: (beatIdx: number) => void;
  onSynthesizeBeat: (beatIdx: number) => void;
  onSynthesizeAll: () => void;
  onRegenerateStage: () => void;
  onUpdateTheme: (themeId: VideoThemeId) => void;
  onUpdateAspectRatio: (ratio: AspectRatio) => void;
  onUpdateVoice: (voiceId: VoiceId) => void;
  onTranslateBilingual: () => void;
  onApplyRawStageHtml: (nextHtml: string) => void;
  onOpenPresentation: () => void;
  onExportHtml: () => void;
  onExportMp4: () => void;
}

const SIM_REFINE_CHIPS = [
  {
    label: '+ So sánh What-if',
    prompt: 'Bổ sung 2 biến thể so sánh What-if (variants) thực tế để đổi trực tiếp khi trình chiếu.',
  },
  {
    label: '+ Thanh trượt Thông số',
    prompt: 'Bổ sung 1–2 thanh trượt thông số vật lý/kỹ thuật (controls) và hàm getTelemetry cập nhật số liệu trực tiếp.',
  },
  {
    label: '+ Cận cảnh rõ hơn',
    prompt: 'Chỉnh góc camera phóng cận cảnh rõ hơn vào vùng cơ chế hoạt động chính ở giữa sân khấu.',
  },
  {
    label: '+ Chú thích chi tiết',
    prompt: 'Bổ sung nhãn chú thích callout ngắn gọn tiếng Việt cho từng bộ phận cốt lõi theo từng mốc.',
  },
  {
    label: '+ Tăng độ nổi khối',
    prompt: 'Tăng độ tương phản vật liệu, dòng chuyển động và ánh sáng nổi khối rõ ràng hơn trên cả nền sáng và nền tối.',
  },
];

export default function SimulationEditorPanel({
  project,
  activeBeatIdx,
  synthesizing,
  synthesizingBeatId,
  generatingH5,
  translatingEn,
  exportingMp4,
  exportingLmsHtml,
  exportProgress,
  h5CustomInstruction,
  onChangeH5CustomInstruction,
  onSelectBeat,
  onUpdateBeat,
  onAddBeat,
  onRemoveBeat,
  onSynthesizeBeat,
  onSynthesizeAll,
  onRegenerateStage,
  onUpdateTheme,
  onUpdateAspectRatio,
  onUpdateVoice,
  onTranslateBilingual,
  onApplyRawStageHtml,
  onOpenPresentation,
  onExportHtml,
  onExportMp4,
}: SimulationEditorPanelProps) {
  const [tab, setTab] = useState<'milestones' | 'stage'>('milestones');
  const [codeDraft, setCodeDraft] = useState(project.sharedStageHtml || '');
  const [codeAppliedFlash, setCodeAppliedFlash] = useState(false);

  useEffect(() => {
    setCodeDraft(project.sharedStageHtml || '');
  }, [project.id, project.sharedStageHtml]);

  const beats = project.beats ?? [];
  const totalSec = Math.round(
    beats.reduce((sum, b) => sum + Math.max(1000, b.durationMs || 4000), 0) / 1000,
  );
  const synthesizedCount = beats.filter((b) => Boolean(b.audioUrl || b.audioId)).length;
  const activeSurface = themeIdToSimulationSurface(project.themeId);

  const appendChip = (text: string) => {
    const cur = h5CustomInstruction.trim();
    if (cur.includes(text)) return;
    onChangeH5CustomInstruction(cur ? `${cur} ${text}` : text);
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
      {/* Dedicated 2-Tab Switcher for Single-Stage Simulation */}
      <div className="p-2 border-b shrink-0" style={{ borderColor: 'var(--border-subtle)' }}>
        <div
          className="grid grid-cols-2 gap-1 p-1 rounded-xl"
          style={{ background: 'var(--bg-elevated)' }}
        >
          <button
            type="button"
            onClick={() => setTab('milestones')}
            className="inline-flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-xs font-bold transition-colors"
            style={{
              background: tab === 'milestones' ? 'var(--accent)' : 'transparent',
              color: tab === 'milestones' ? '#FFFFFF' : 'var(--ink-secondary)',
            }}
          >
            <Volume2 className="w-3.5 h-3.5 shrink-0" />
            <span>Mốc &amp; Giọng ({beats.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('stage')}
            className="inline-flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-xs font-bold transition-colors"
            style={{
              background: tab === 'stage' ? 'var(--accent)' : 'transparent',
              color: tab === 'stage' ? '#FFFFFF' : 'var(--ink-secondary)',
            }}
          >
            <Sliders className="w-3.5 h-3.5 shrink-0" />
            <span>Sân khấu &amp; Xuất</span>
          </button>
        </div>
      </div>

      {tab === 'milestones' ? (
        <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
          <div
            className="px-3.5 py-2.5 border-b flex items-center justify-between gap-2 shrink-0"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <div className="min-w-0">
              <div className="text-xs font-bold truncate" style={{ color: 'var(--ink-primary)' }}>
                Kịch bản các mốc liên tục
              </div>
              <div className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                {beats.length} mốc · ~{totalSec}s · {synthesizedCount}/{beats.length} MP3
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={onSynthesizeAll}
                disabled={synthesizing || generatingH5}
                className="inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold disabled:opacity-50"
                style={{
                  borderColor: 'var(--teal)',
                  color: 'var(--teal)',
                  background: 'var(--bg-elevated)',
                }}
                title="Đọc lại giọng thuyết minh cho toàn bộ các mốc"
              >
                {synthesizing ? <Loader2 className="w-3 h-3 animate-spin" /> : <Volume2 className="w-3 h-3" />}
                Lồng tiếng
              </button>
              <button
                type="button"
                onClick={onAddBeat}
                disabled={beats.length >= 8}
                className="inline-flex items-center gap-0.5 rounded-lg border px-2 py-1 text-[11px] font-semibold disabled:opacity-40"
                style={{
                  borderColor: 'var(--border-strong)',
                  color: 'var(--ink-primary)',
                  background: 'var(--bg-elevated)',
                }}
                title="Thêm 1 mốc thuyết minh mới"
              >
                <Plus className="w-3 h-3" /> Mốc
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
            {beats.map((beat, idx) => {
              const isActive = idx === activeBeatIdx;
              const isReadingThis = synthesizingBeatId === beat.id;
              const hasAudio = Boolean(beat.audioUrl || beat.audioId);
              const durSec = ((beat.durationMs || 4000) / 1000).toFixed(1);
              return (
                <div
                  key={beat.id}
                  onClick={() => onSelectBeat(idx)}
                  className="rounded-xl border p-2.5 transition-all cursor-pointer space-y-2"
                  style={{
                    borderColor: isActive ? 'var(--accent)' : 'var(--border-subtle)',
                    background: isActive ? 'rgba(217, 90, 43, 0.05)' : 'var(--bg-elevated)',
                  }}
                >
                  <div className="flex items-center gap-2">
                    <span
                      className="w-5 h-5 rounded-md text-[10px] font-mono font-bold inline-flex items-center justify-center shrink-0"
                      style={{
                        background: isActive ? 'var(--accent)' : 'var(--bg-surface)',
                        color: isActive ? '#FFFFFF' : 'var(--ink-secondary)',
                      }}
                    >
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <input
                      type="text"
                      value={beat.title}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) => onUpdateBeat(idx, { title: e.target.value })}
                      className="flex-1 min-w-0 bg-transparent text-xs font-bold outline-none border-b border-transparent focus:border-[var(--accent)] py-0.5"
                      style={{ color: 'var(--ink-primary)' }}
                      placeholder={`Tiêu đề mốc ${idx + 1}`}
                    />
                    <span
                      className="text-[10px] font-mono px-1.5 py-0.5 rounded shrink-0"
                      style={{
                        background: hasAudio ? 'rgba(13, 148, 136, 0.12)' : 'rgba(217, 119, 6, 0.12)',
                        color: hasAudio ? 'var(--teal)' : '#B45309',
                      }}
                    >
                      {hasAudio ? `${durSec}s · MP3` : `${durSec}s`}
                    </span>
                  </div>

                  <textarea
                    value={beat.narration}
                    rows={3}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) => onUpdateBeat(idx, { narration: e.target.value })}
                    className="w-full rounded-lg border px-2.5 py-1.5 text-xs leading-relaxed resize-y outline-none focus:border-[var(--accent)]"
                    style={{
                      background: 'var(--bg-surface)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--ink-primary)',
                    }}
                    placeholder="Lời thuyết minh tiếng Việt cho mốc này..."
                  />

                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSynthesizeBeat(idx);
                      }}
                      disabled={synthesizing || isReadingThis}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-1 rounded-lg border disabled:opacity-50"
                      style={{
                        borderColor: 'var(--border-strong)',
                        color: 'var(--ink-secondary)',
                        background: 'var(--bg-surface)',
                      }}
                    >
                      {isReadingThis ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <RefreshCw className="w-3 h-3" />
                      )}
                      Đọc lại mốc #{idx + 1}
                    </button>

                    {beats.length > 2 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onRemoveBeat(idx);
                        }}
                        className="p-1 rounded-lg opacity-60 hover:opacity-100"
                        style={{ color: 'var(--ink-muted)' }}
                        title="Xóa mốc này"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto p-3.5 space-y-3.5">
          {/* 1. AI Refine Single Simulation Stage */}
          <div
            className="rounded-xl border p-3 space-y-2.5"
            style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold inline-flex items-center gap-1.5" style={{ color: 'var(--ink-primary)' }}>
                <Sparkles className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                Tinh chỉnh Sân khấu bằng AI
              </span>
              <span className="text-[10px] font-semibold" style={{ color: 'var(--ink-muted)' }}>
                1 sân khấu duy nhất
              </span>
            </div>

            <textarea
              value={h5CustomInstruction}
              onChange={(e) => onChangeH5CustomInstruction(e.target.value)}
              rows={3}
              placeholder="VD: Thêm chế độ so sánh Tiêm kích 1:1, thêm thanh trượt công suất ga, phóng cận cảnh buồng đốt..."
              className="w-full rounded-lg border px-2.5 py-2 text-xs leading-relaxed resize-y outline-none focus:border-[var(--accent)]"
              style={{
                background: 'var(--bg-surface)',
                borderColor: 'var(--border-strong)',
                color: 'var(--ink-primary)',
              }}
            />

            <div className="flex flex-wrap gap-1.5">
              {SIM_REFINE_CHIPS.map((chip) => (
                <button
                  key={chip.label}
                  type="button"
                  onClick={() => appendChip(chip.prompt)}
                  className="px-2 py-1 rounded-full border text-[10.5px] font-semibold transition-colors hover:border-[var(--accent)]"
                  style={{
                    background: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--ink-secondary)',
                  }}
                >
                  {chip.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onRegenerateStage}
              disabled={generatingH5}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl py-2.5 px-3 text-xs font-bold text-white disabled:opacity-50"
              style={{ background: 'var(--accent)' }}
            >
              {generatingH5 ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Wand2 className="w-3.5 h-3.5" />
              )}
              {generatingH5 ? 'AI đang cập nhật sân khấu...' : 'AI Cập nhật Sân khấu Mô phỏng'}
            </button>
          </div>

          {/* 2. Quick Studio Appearance & Audio */}
          <div
            className="rounded-xl border p-3 space-y-2.5"
            style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
          >
            <div className="text-xs font-bold" style={{ color: 'var(--ink-primary)' }}>
              Hiển thị, Giọng đọc &amp; Tỷ lệ
            </div>

            <div className="space-y-1.5">
              <span className="text-[10.5px] font-semibold" style={{ color: 'var(--ink-muted)' }}>
                Nền sân khấu (Đồng bộ 1:1 với Trình chiếu)
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {SIMULATION_SURFACE_OPTIONS.map((bg) => {
                  const selected = activeSurface === bg.id;
                  return (
                    <button
                      key={bg.id}
                      type="button"
                      onClick={() => onUpdateTheme(bg.themeId)}
                      className="inline-flex items-center gap-2 py-1.5 px-2.5 rounded-lg border text-[11px] font-semibold transition-all text-left"
                      style={{
                        background: selected ? '#16171a' : 'var(--bg-surface)',
                        color: selected ? '#FFFFFF' : 'var(--ink-primary)',
                        borderColor: selected ? '#16171a' : 'var(--border-subtle)',
                      }}
                    >
                      <span
                        className="w-3 h-3 rounded-full shrink-0 border"
                        style={{ background: bg.dot, borderColor: bg.border }}
                      />
                      <span className="truncate">{bg.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-[10.5px] font-semibold shrink-0" style={{ color: 'var(--ink-muted)' }}>
                Tỷ lệ MP4
              </span>
              <div
                className="inline-grid grid-cols-2 gap-1 p-0.5 rounded-lg border w-32"
                style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
              >
                <button
                  type="button"
                  onClick={() => onUpdateAspectRatio('16:9')}
                  className="py-1 rounded-md text-[11px] font-semibold"
                  style={{
                    background: project.aspectRatio === '16:9' ? 'var(--accent)' : 'transparent',
                    color: project.aspectRatio === '16:9' ? '#FFFFFF' : 'var(--ink-secondary)',
                  }}
                >
                  16:9
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateAspectRatio('9:16')}
                  className="py-1 rounded-md text-[11px] font-semibold"
                  style={{
                    background: project.aspectRatio === '9:16' ? 'var(--accent)' : 'transparent',
                    color: project.aspectRatio === '9:16' ? '#FFFFFF' : 'var(--ink-secondary)',
                  }}
                >
                  9:16
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <select
                value={project.voiceId}
                onChange={(e) => onUpdateVoice(e.target.value as VoiceId)}
                className="flex-1 min-w-0 rounded-lg border px-2.5 py-1.5 text-xs outline-none"
                style={{
                  background: 'var(--bg-surface)',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--ink-primary)',
                }}
              >
                {VOICE_OPTIONS.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.labelVi}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={onTranslateBilingual}
                disabled={translatingEn}
                className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold shrink-0 disabled:opacity-50"
                style={{
                  background: 'var(--bg-surface)',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--ink-primary)',
                }}
                title="Dịch phụ đề song ngữ EN/ZH/JA offline 0đ"
              >
                {translatingEn ? <Loader2 className="w-3 h-3 animate-spin" /> : <Languages className="w-3 h-3" />}
                + Song ngữ
              </button>
            </div>
          </div>

          {/* 3. Direct Present & Export (Zero Approval Friction!) */}
          <div
            className="rounded-xl border p-3 space-y-2"
            style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
          >
            <div className="text-xs font-bold" style={{ color: 'var(--ink-primary)' }}>
              Trình chiếu &amp; Xuất bản ngay
            </div>

            {exportProgress && (
              <div className="space-y-1">
                <div className="flex justify-between text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
                  <span>{exportProgress.label}</span>
                  <span className="font-mono font-bold">{exportProgress.pct}%</span>
                </div>
                <div className="w-full h-2 rounded-full overflow-hidden" style={{ background: 'var(--border-subtle)' }}>
                  <div
                    className="h-full transition-all"
                    style={{ width: `${exportProgress.pct}%`, background: 'var(--teal)' }}
                  />
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={onOpenPresentation}
              disabled={generatingH5}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl py-2.5 px-3 text-xs font-bold text-white disabled:opacity-50"
              style={{ background: '#16171a' }}
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Mở Trình chiếu Không viền (Toàn màn hình)
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onExportHtml}
                disabled={exportingLmsHtml || synthesizing || generatingH5}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl py-2 px-2.5 text-xs font-bold text-white disabled:opacity-50"
                style={{ background: 'var(--teal)' }}
              >
                {exportingLmsHtml ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Code2 className="w-3.5 h-3.5" />}
                Tải HTML Offline
              </button>

              <button
                type="button"
                onClick={onExportMp4}
                disabled={exportingMp4 || synthesizing || generatingH5}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl py-2 px-2.5 text-xs font-bold text-white disabled:opacity-50"
                style={{ background: 'var(--accent)' }}
              >
                {exportingMp4 ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                Xuất MP4 1080p
              </button>
            </div>
          </div>

          {/* 4. Collapsible Raw Stage HTML/JS Editor */}
          <details
            className="rounded-xl border p-3 text-xs"
            style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
          >
            <summary className="cursor-pointer font-bold flex items-center gap-1.5" style={{ color: 'var(--ink-secondary)' }}>
              <Code2 className="w-3.5 h-3.5" />
              Nâng cao: Sửa trực tiếp mã Sân khấu (HTML / JS)
            </summary>
            <div className="mt-2.5 space-y-2">
              <textarea
                value={codeDraft}
                onChange={(e) => setCodeDraft(e.target.value)}
                rows={10}
                spellCheck={false}
                className="w-full rounded-lg border p-2 font-mono text-[11px] leading-snug resize-y outline-none"
                style={{
                  background: 'var(--bg-surface)',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--ink-primary)',
                }}
              />
              <button
                type="button"
                onClick={() => {
                  onApplyRawStageHtml(codeDraft);
                  setCodeAppliedFlash(true);
                  window.setTimeout(() => setCodeAppliedFlash(false), 1800);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[11px] font-bold"
                style={{
                  borderColor: 'var(--accent)',
                  color: 'var(--accent)',
                  background: 'var(--bg-surface)',
                }}
              >
                {codeAppliedFlash ? '✓ Đã áp dụng mã lên sân khấu!' : 'Áp dụng mã (0 token AI)'}
              </button>
            </div>
          </details>
        </div>
      )}
    </div>
  );
}
