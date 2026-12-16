'use client';

import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Brain,
  Check,
  CheckCircle2,
  Combine,
  Cpu,
  ExternalLink,
  Eye,
  FolderPlus,
  LayoutList,
  Loader2,
  Pencil,
  Scissors,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type {
  OutlineMethod,
  SeriesContinuityMemory,
  SeriesSourceFile,
  SeriesVisualDefaults,
  TextbookChapter,
  TextbookSection,
} from '@/core/textbook-outline-parser';

export interface ClientTextbookSeries {
  id: string;
  title: string;
  shortCode: string;
  domain: string;
  outlineMethod?: OutlineMethod;
  outlineWarning?: string;
  sources: SeriesSourceFile[];
  chapters: TextbookChapter[];
  memory: SeriesContinuityMemory;
  visualDefaults: SeriesVisualDefaults;
  imageAssetsCount: number;
  createdAt: string;
  updatedAt: string;
}

interface Props {
  seriesList: ClientTextbookSeries[];
  activeSeries: ClientTextbookSeries | null;
  selectedSectionId: string | null;
  modalOpen: boolean;
  uploadingSeries: boolean;
  onSetModalOpen: (open: boolean) => void;
  onSelectSeries: (seriesId: string | null, openModal?: boolean) => void;
  onSelectSection: (section: TextbookSection, closeModal?: boolean) => void;
  onUploadNewSeries: (files: FileList | null) => Promise<void>;
  onAppendFilesToSeries: (seriesId: string, files: FileList | null) => Promise<void>;
  onSplitSection: (seriesId: string, sectionId: string) => Promise<void>;
  onMergeSections: (seriesId: string, sectionIds: string[]) => Promise<void>;
  onReparseSeries?: (seriesId: string, mode: 'ai' | 'offline') => Promise<void>;
  onUpdateSection?: (seriesId: string, sectionId: string, patch: { title?: string; rawTextSlice?: string }) => Promise<void>;
  onDeleteSection?: (seriesId: string, sectionId: string) => Promise<void>;
  onRenameSeries: (seriesId: string, title: string, shortCode: string) => Promise<void>;
  onUpdateSeriesMemory: (seriesId: string, toneNote: string, runningSchemas: string[]) => Promise<void>;
  onDeleteSeries: (seriesId: string) => Promise<void>;
  onOpenProject: (projectId: string) => void;
  /** Optional set of currently existing project IDs to guard against stale episode links */
  existingProjectIds?: Set<string>;
}

function formatPages(sec: TextbookSection): string {
  return sec.pageStart === sec.pageEnd ? `tr. ${sec.pageStart}` : `tr. ${sec.pageStart}–${sec.pageEnd}`;
}

function formatMin(sec: number): string {
  const m = Math.max(1, Math.round(sec / 60));
  return `~${m} phút`;
}

export function TextbookSeriesDrawer({
  seriesList,
  activeSeries,
  selectedSectionId,
  modalOpen,
  uploadingSeries,
  onSetModalOpen,
  onSelectSeries,
  onSelectSection,
  onUploadNewSeries,
  onAppendFilesToSeries,
  onSplitSection,
  onMergeSections,
  onReparseSeries,
  onUpdateSection,
  onDeleteSection,
  onRenameSeries,
  onUpdateSeriesMemory,
  onDeleteSeries,
  onOpenProject,
  existingProjectIds,
}: Props) {
  const isSectionEffectivelyDone = (sec: TextbookSection): boolean => {
    if (sec.status !== 'done') return false;
    if (sec.linkedProjectId && existingProjectIds && !existingProjectIds.has(sec.linkedProjectId)) {
      return false;
    }
    return true;
  };
  const hasLiveLinkedProject = (sec: TextbookSection): boolean =>
    Boolean(sec.linkedProjectId && (!existingProjectIds || existingProjectIds.has(sec.linkedProjectId)));
  const [activeChapterId, setActiveChapterId] = useState<string | null>(null);
  const [mergeSelectedIds, setMergeSelectedIds] = useState<string[]>([]);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [reparseError, setReparseError] = useState<string | null>(null);
  const [inspectSectionId, setInspectSectionId] = useState<string | null>(null);
  const [inspectLoading, setInspectLoading] = useState(false);
  const [inspectTitle, setInspectTitle] = useState('');
  const [inspectSliceText, setInspectSliceText] = useState('');
  const [editingMeta, setEditingMeta] = useState(false);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftShortCode, setDraftShortCode] = useState('');
  const [editingMemory, setEditingMemory] = useState(false);
  const [draftToneNote, setDraftToneNote] = useState('');
  const [draftSchemasText, setDraftSchemasText] = useState('');

  // Sync active chapter inside the spacious modal when activeSeries or selectedSectionId changes
  useEffect(() => {
    if (!activeSeries) {
      setActiveChapterId(null);
      setMergeSelectedIds([]);
      setEditingMeta(false);
      return;
    }
    const chWithSelected = selectedSectionId
      ? activeSeries.chapters.find((c) => c.sections.some((s) => s.id === selectedSectionId))
      : null;
    const chWithNext = activeSeries.chapters.find((c) => c.sections.some((s) => s.status === 'todo'));
    const currentStillValid = activeSeries.chapters.some((c) => c.id === activeChapterId);
    if (!currentStillValid) {
      setActiveChapterId(chWithSelected?.id ?? chWithNext?.id ?? activeSeries.chapters[0]?.id ?? null);
    }
  }, [activeSeries, selectedSectionId, activeChapterId]);

  // Close modal on Escape
  useEffect(() => {
    if (!modalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onSetModalOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [modalOpen, onSetModalOpen]);

  // Case 1: No active series -> show ONLY slim saved series pills (zero clutter when none exist!)
  if (!activeSeries) {
    if (seriesList.length === 0) return null;
    return (
      <div className="w-full mt-3 flex flex-wrap items-center justify-center gap-1.5">
        <span className="inline-flex items-center gap-1 text-[11px] font-semibold mr-1" style={{ color: 'var(--ink-muted)' }}>
          <BookOpen className="w-3.5 h-3.5 shrink-0" />
          <span>Quản lý chuỗi giáo trình:</span>
        </span>
        {seriesList.slice(0, 4).map((s) => {
          const allSecs = s.chapters.flatMap((c) => c.sections);
          const doneCount = allSecs.filter(isSectionEffectivelyDone).length;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => onSelectSeries(s.id, true)}
              className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-all hover:shadow-sm"
              style={{
                background: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--ink-primary)',
              }}
              title="Bấm để mở hộp quản lý mục lục giáo trình rộng rãi"
            >
              <BookOpen className="w-3.5 h-3.5" style={{ color: 'var(--teal)' }} />
              <span className="max-w-[210px] truncate">{s.title}</span>
              <span
                className="text-[10.5px] font-bold px-1.5 py-0.5 rounded-full"
                style={{ background: 'var(--teal-soft)', color: 'var(--teal)' }}
              >
                {doneCount}/{allSecs.length} tập
              </span>
            </button>
          );
        })}
      </div>
    );
  }

  const allSections = activeSeries.chapters.flatMap((c) => c.sections);
  const completedCount = allSections.filter(isSectionEffectivelyDone).length;
  const nextRecommended = allSections.find((s) => !isSectionEffectivelyDone(s)) ?? allSections[0] ?? null;
  const currentIdx = allSections.findIndex((s) => s.id === selectedSectionId);
  const nextAfterCurrent =
    currentIdx >= 0 && currentIdx + 1 < allSections.length ? allSections[currentIdx + 1] : null;
  const activeChapter: TextbookChapter | null =
    activeSeries.chapters.find((c) => c.id === activeChapterId) ?? activeSeries.chapters[0] ?? null;

  const toggleMergeCheck = (secId: string) => {
    setMergeSelectedIds((prev) =>
      prev.includes(secId) ? prev.filter((id) => id !== secId) : [...prev, secId],
    );
  };

  const handleMergeClick = async () => {
    if (mergeSelectedIds.length < 2 || busyAction) return;
    setBusyAction('merge');
    try {
      await onMergeSections(activeSeries.id, mergeSelectedIds);
      setMergeSelectedIds([]);
    } finally {
      setBusyAction(null);
    }
  };

  const handleSplitClick = async (secId: string) => {
    if (busyAction) return;
    setBusyAction(`split:${secId}`);
    try {
      await onSplitSection(activeSeries.id, secId);
    } finally {
      setBusyAction(null);
    }
  };

  const handleSaveRename = async () => {
    if (!draftTitle.trim() || busyAction) return;
    setBusyAction('rename');
    try {
      await onRenameSeries(
        activeSeries.id,
        draftTitle.trim(),
        draftShortCode.trim().toUpperCase() || activeSeries.shortCode,
      );
      setEditingMeta(false);
    } finally {
      setBusyAction(null);
    }
  };

  const handleSaveMemory = async () => {
    if (busyAction) return;
    setBusyAction('memory');
    try {
      const parsedSchemas = draftSchemasText
        .split(/[,;\n]+/)
        .map((s) => s.trim())
        .filter(Boolean);
      await onUpdateSeriesMemory(activeSeries.id, draftToneNote.trim(), parsedSchemas);
      setEditingMemory(false);
    } finally {
      setBusyAction(null);
    }
  };

  const handleReparseClick = async (mode: 'ai' | 'offline') => {
    if (!activeSeries || !onReparseSeries) return;
    setReparseError(null);
    setBusyAction(`reparse:${mode}`);
    try {
      await onReparseSeries(activeSeries.id, mode);
      setMergeSelectedIds([]);
      setInspectSectionId(null);
    } catch (err) {
      setReparseError(err instanceof Error ? err.message : 'Lỗi phân tích lại mục lục.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleOpenInspectSlice = async (sec: TextbookSection) => {
    if (!activeSeries) return;
    if (inspectSectionId === sec.id) {
      setInspectSectionId(null);
      return;
    }
    setInspectSectionId(sec.id);
    setInspectTitle(sec.title);
    setInspectSliceText(sec.rawTextSlice || '');
    setInspectLoading(true);
    try {
      const res = await fetch(`/api/series/${encodeURIComponent(activeSeries.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'get-slice', sectionId: sec.id }),
      });
      const data = (await res.json()) as { rawTextSlice?: string; title?: string };
      if (typeof data.rawTextSlice === 'string') {
        setInspectSliceText(data.rawTextSlice);
      }
      if (typeof data.title === 'string') {
        setInspectTitle(data.title);
      }
    } finally {
      setInspectLoading(false);
    }
  };

  const handleSaveInspectSection = async (secId: string) => {
    if (!activeSeries || !onUpdateSection) return;
    setBusyAction(`save-sec:${secId}`);
    try {
      await onUpdateSection(activeSeries.id, secId, {
        title: inspectTitle,
        rawTextSlice: inspectSliceText,
      });
      setInspectSectionId(null);
    } finally {
      setBusyAction(null);
    }
  };

  const handleDeleteSectionClick = async (sec: TextbookSection) => {
    if (!activeSeries || !onDeleteSection) return;
    if (!window.confirm(`Xóa mục "${sec.episodeCode} — ${sec.title}" khỏi mục lục?`)) return;
    setBusyAction(`del-sec:${sec.id}`);
    try {
      await onDeleteSection(activeSeries.id, sec.id);
      if (inspectSectionId === sec.id) setInspectSectionId(null);
      setMergeSelectedIds((prev) => prev.filter((id) => id !== sec.id));
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <>
      {/* Ultra-Clean 1-Line Bar under Prompt Box (replaces cramped inline box!) */}
      <div
        className="w-full mt-3 rounded-2xl border px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2"
        style={{
          background: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="flex items-center gap-2 min-w-0">
          <BookOpen className="w-4 h-4 shrink-0" style={{ color: 'var(--teal)' }} />
          <span className="text-xs font-bold truncate max-w-[220px]" style={{ color: 'var(--ink-primary)' }}>
            {activeSeries.title}
          </span>
          <span
            className="text-[10.5px] font-bold px-2 py-0.5 rounded-full shrink-0"
            style={{ background: 'var(--teal-soft)', color: 'var(--teal)' }}
          >
            {completedCount}/{allSections.length} tập · {activeSeries.chapters.length} chương
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {nextAfterCurrent && (
            <button
              type="button"
              onClick={() => onSelectSection(nextAfterCurrent, false)}
              className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors hover:opacity-90"
              style={{
                background: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--ink-primary)',
              }}
              title={`Chuyển nhanh sang ${nextAfterCurrent.episodeCode}: ${nextAfterCurrent.title}`}
            >
              <span>Tập kế: {nextAfterCurrent.episodeCode}</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          )}

          <button
            type="button"
            onClick={() => onSetModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold text-white transition-opacity hover:opacity-95"
            style={{ background: 'var(--teal)' }}
          >
            <LayoutList className="w-3.5 h-3.5" />
            <span>Mở Mục lục ({allSections.length} tập)</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setMergeSelectedIds([]);
              onSetModalOpen(false);
              onSelectSeries(null, false);
            }}
            className="inline-flex items-center gap-0.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold hover:opacity-90"
            style={{
              background: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--ink-secondary)',
            }}
            title="Thoát chuỗi để gõ prompt tạo video / mô phỏng tự do"
          >
            <X className="w-3 h-3" /> Thoát
          </button>
        </div>
      </div>

      {/* SPACIOUS 2-COLUMN TEXTBOOK SERIES MANAGER MODAL */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6"
          style={{ background: 'rgba(15, 23, 42, 0.58)', backdropFilter: 'blur(6px)' }}
          onClick={() => onSetModalOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Quản lý Mục lục Giáo trình & Tách Tập Video"
        >
          <div
            className="w-full max-w-5xl h-[86vh] max-h-[780px] rounded-3xl border shadow-2xl flex flex-col overflow-hidden"
            style={{
              background: 'var(--bg-surface)',
              borderColor: 'var(--border-strong)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Top Header */}
            <div
              className="px-5 py-3.5 border-b flex flex-wrap items-center justify-between gap-3 shrink-0"
              style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
            >
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <div
                  className="w-9 h-9 rounded-2xl flex items-center justify-center shrink-0"
                  style={{ background: 'var(--teal-soft)', color: 'var(--teal)' }}
                >
                  <BookOpen className="w-5 h-5" />
                </div>

                {editingMeta ? (
                  <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0">
                    <input
                      type="text"
                      value={draftTitle}
                      onChange={(e) => setDraftTitle(e.target.value)}
                      placeholder="Tên môn học / giáo trình..."
                      className="flex-1 min-w-[180px] rounded-xl border px-3 py-1.5 text-sm font-bold outline-none"
                      style={{
                        background: 'var(--bg-surface)',
                        borderColor: 'var(--accent)',
                        color: 'var(--ink-primary)',
                      }}
                    />
                    <input
                      type="text"
                      value={draftShortCode}
                      onChange={(e) => setDraftShortCode(e.target.value.toUpperCase().slice(0, 10))}
                      placeholder="Mã (VD: HQTCSDL)"
                      className="w-28 rounded-xl border px-2.5 py-1.5 text-xs font-mono font-bold uppercase outline-none"
                      style={{
                        background: 'var(--bg-surface)',
                        borderColor: 'var(--border-strong)',
                        color: 'var(--ink-primary)',
                      }}
                      title="Mã ngắn gắn đầu tên mỗi tập video (VD: HQTCSDL · C1.1)"
                    />
                    <button
                      type="button"
                      onClick={() => void handleSaveRename()}
                      disabled={busyAction === 'rename'}
                      className="inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold text-white"
                      style={{ background: '#059669' }}
                    >
                      {busyAction === 'rename' ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Check className="w-3.5 h-3.5" />
                      )}
                      Lưu
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingMeta(false)}
                      className="rounded-xl border px-2.5 py-1.5 text-xs font-semibold"
                      style={{ borderColor: 'var(--border-subtle)', color: 'var(--ink-secondary)' }}
                    >
                      Hủy
                    </button>
                  </div>
                ) : (
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      {seriesList.length > 1 ? (
                        <select
                          value={activeSeries.id}
                          onChange={(e) => {
                            setMergeSelectedIds([]);
                            onSelectSeries(e.target.value, true);
                          }}
                          aria-label="Chuyển đổi chuỗi giáo trình"
                          className="rounded-xl border px-2.5 py-1 text-sm font-extrabold w-full max-w-[210px] sm:max-w-[320px] truncate"
                          style={{
                            background: 'var(--bg-surface)',
                            borderColor: 'var(--border-subtle)',
                            color: 'var(--ink-primary)',
                          }}
                        >
                          {seriesList.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.title}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <h2
                          className="text-base font-extrabold truncate"
                          style={{ color: 'var(--ink-primary)' }}
                        >
                          {activeSeries.title}
                        </h2>
                      )}
                      <span
                        className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-lg shrink-0"
                        style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}
                        title="Mã tiền tố đặt tên tập video"
                      >
                        {activeSeries.shortCode}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setDraftTitle(activeSeries.title);
                          setDraftShortCode(activeSeries.shortCode);
                          setEditingMeta(true);
                        }}
                        className="rounded-lg p-1 hover:opacity-80 shrink-0"
                        style={{ color: 'var(--ink-muted)' }}
                        title="Đổi tên môn học hoặc mã viết tắt đặt tên tập"
                        aria-label="Đổi tên chuỗi"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p className="text-xs mt-0.5 flex flex-wrap items-center gap-1.5" style={{ color: 'var(--ink-muted)' }}>
                      <span>
                        {activeSeries.chapters.length} chương · {allSections.length} tập video · Đã hoàn thành{' '}
                        <strong style={{ color: 'var(--teal)' }}>{completedCount}/{allSections.length}</strong>
                      </span>
                      <span>·</span>
                      {activeSeries.outlineMethod === 'ai-semantic' ? (
                        <span
                          className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-bold"
                          style={{ background: 'rgba(13, 148, 136, 0.14)', color: 'var(--teal)' }}
                          title="Mục lục được AI phân tích ngữ nghĩa từ toàn văn tài liệu, cắt 100% nguyên văn"
                        >
                          <Sparkles className="w-3 h-3" /> AI phân tích ngữ nghĩa
                        </span>
                      ) : (
                        <span
                          className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-bold"
                          style={{ background: 'rgba(217, 119, 6, 0.14)', color: '#B45309' }}
                          title="Mục lục được tách cục bộ (Offline) — có thể bấm AI phân tích lại khi online"
                        >
                          <Cpu className="w-3 h-3" /> Tách cục bộ (Offline)
                        </span>
                      )}
                    </p>
                  </div>
                )}
              </div>

              {/* Header Action Buttons */}
              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                {onReparseSeries && (
                  <>
                    <button
                      type="button"
                      onClick={() => void handleReparseClick('ai')}
                      disabled={Boolean(busyAction)}
                      className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold text-white hover:opacity-95 disabled:opacity-60"
                      style={{ background: 'var(--teal)' }}
                      title="Cho AI đọc bản đồ ngữ nghĩa toàn tài liệu và tách lại chương/tập chuẩn xác (không cần upload lại file)"
                    >
                      {busyAction === 'reparse:ai' ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="w-3.5 h-3.5" />
                      )}
                      <span>AI phân tích lại</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleReparseClick('offline')}
                      disabled={Boolean(busyAction)}
                      className="inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-semibold hover:opacity-90 disabled:opacity-60"
                      style={{
                        background: 'var(--bg-surface)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--ink-secondary)',
                      }}
                      title="Tách lại mục lục bằng bộ phân tích cục bộ không tốn token (chế độ Offline)"
                    >
                      {busyAction === 'reparse:offline' ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Cpu className="w-3.5 h-3.5" />
                      )}
                      <span>Tách cục bộ</span>
                    </button>
                  </>
                )}
                <label
                  className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold cursor-pointer hover:opacity-90"
                  style={{
                    background: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--ink-primary)',
                  }}
                  title="Upload thêm file chương mới (VD: tuần sau thêm Chương 2) vào cùng môn này"
                >
                  <input
                    type="file"
                    multiple
                    accept=".pdf,.pptx,.docx,.txt,.md"
                    className="hidden"
                    onChange={(e) => {
                      void onAppendFilesToSeries(activeSeries.id, e.target.files);
                      e.target.value = '';
                    }}
                  />
                  {uploadingSeries ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <FolderPlus className="w-3.5 h-3.5" style={{ color: 'var(--teal)' }} />
                  )}
                  <span>+ Thêm chương</span>
                </label>

                <label
                  className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold cursor-pointer hover:opacity-90"
                  style={{
                    background: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--ink-secondary)',
                  }}
                  title="Tải lên một giáo trình môn học mới khác"
                >
                  <input
                    type="file"
                    multiple
                    accept=".pdf,.pptx,.docx,.txt,.md"
                    className="hidden"
                    onChange={(e) => {
                      void onUploadNewSeries(e.target.files);
                      e.target.value = '';
                    }}
                  />
                  <span>+ Môn mới</span>
                </label>

                <button
                  type="button"
                  onClick={() => {
                    if (
                      window.confirm(
                        `Xóa chuỗi giáo trình "${activeSeries.title}" khỏi tủ? (Các video đã tạo vẫn được giữ nguyên trong Kho Video)`,
                      )
                    ) {
                      void onDeleteSeries(activeSeries.id);
                      onSetModalOpen(false);
                    }
                  }}
                  className="rounded-xl border p-1.5 hover:opacity-80"
                  style={{
                    background: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--ink-muted)',
                  }}
                  title="Xóa chuỗi giáo trình này"
                  aria-label="Xóa chuỗi giáo trình"
                >
                  <Trash2 className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => onSetModalOpen(false)}
                  className="rounded-xl border p-1.5 hover:opacity-80"
                  style={{
                    background: 'var(--bg-surface)',
                    borderColor: 'var(--border-strong)',
                    color: 'var(--ink-primary)',
                  }}
                  aria-label="Đóng hộp quản lý giáo trình"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Modal Body: Spacious 2-Column Layout */}
            <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-[300px_1fr]">
              {/* LEFT SIDEBAR: All Chapters List + Cross-Episode AI Memory */}
              <aside
                className="border-b md:border-b-0 md:border-r flex flex-col min-h-0 max-h-[34vh] md:max-h-none overflow-hidden"
                style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
              >
                <div className="px-4 py-2.5 border-b flex items-center justify-between" style={{ borderColor: 'var(--border-subtle)' }}>
                  <span className="text-[11px] font-extrabold uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>
                    Danh sách Chương ({activeSeries.chapters.length})
                  </span>
                </div>

                <div className="flex-1 overflow-y-auto p-2.5 flex flex-col gap-1.5">
                  {activeSeries.chapters.map((ch) => {
                    const isChActive = activeChapter?.id === ch.id;
                    const chDone = ch.sections.filter(isSectionEffectivelyDone).length;
                    const pct = ch.sections.length > 0 ? Math.round((chDone / ch.sections.length) * 100) : 0;
                    const hasSelectedSec = selectedSectionId && ch.sections.some((s) => s.id === selectedSectionId);
                    return (
                      <button
                        key={ch.id}
                        type="button"
                        onClick={() => setActiveChapterId(ch.id)}
                        className="w-full text-left rounded-2xl border p-3 transition-all"
                        style={{
                          background: isChActive ? 'var(--bg-surface)' : 'transparent',
                          borderColor: isChActive
                            ? 'var(--accent)'
                            : hasSelectedSec
                              ? 'var(--teal)'
                              : 'transparent',
                          boxShadow: isChActive ? 'var(--shadow-sm)' : 'none',
                        }}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className="text-[11px] font-extrabold uppercase tracking-wide"
                            style={{ color: isChActive ? 'var(--accent)' : 'var(--teal)' }}
                          >
                            {ch.codeLabel}
                          </span>
                          <span className="text-[10.5px] font-mono" style={{ color: 'var(--ink-muted)' }}>
                            {chDone}/{ch.sections.length} · tr. {ch.pageStart}–{ch.pageEnd}
                          </span>
                        </div>
                        <div
                          className="text-xs font-bold mt-1 leading-snug line-clamp-2"
                          style={{ color: 'var(--ink-primary)' }}
                        >
                          {ch.title}
                        </div>
                        <div
                          className="mt-2 h-1.5 w-full rounded-full overflow-hidden"
                          style={{ background: 'var(--border-subtle)' }}
                        >
                          <div
                            className="h-full rounded-full transition-all"
                            style={{
                              width: `${pct}%`,
                              background: pct === 100 ? '#059669' : 'var(--teal)',
                            }}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Compact Cross-Episode AI Memory Panel (Editable Course-Wide Rules!) */}
                <div
                  className="p-3.5 border-t shrink-0"
                  style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-[11px] font-extrabold" style={{ color: 'var(--teal)' }}>
                      <Brain className="w-3.5 h-3.5 shrink-0" />
                      <span>Trí nhớ mạch AI ({activeSeries.memory.completedEpisodes.length} tập)</span>
                    </div>
                    {!editingMemory && (
                      <button
                        type="button"
                        onClick={() => {
                          setDraftToneNote(activeSeries.memory.toneNote || '');
                          setDraftSchemasText(activeSeries.memory.runningSchemas.join(', '));
                          setEditingMemory(true);
                        }}
                        className="inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-semibold hover:opacity-85"
                        style={{
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--ink-secondary)',
                          background: 'var(--bg-elevated)',
                        }}
                        title="Ghi chú quy tắc cố định (xưng hô, phiên bản công cụ, bảng ví dụ) để AI tự nhớ xuyên suốt mọi chương"
                      >
                        <Pencil className="w-2.5 h-2.5" /> Ghi nhớ
                      </button>
                    )}
                  </div>

                  {editingMemory ? (
                    <div className="mt-2 flex flex-col gap-1.5">
                      <textarea
                        rows={2}
                        value={draftToneNote}
                        onChange={(e) => setDraftToneNote(e.target.value)}
                        placeholder="VD: Dùng SQL Server 2019, xưng 'các bạn sinh viên', giải thích ngắn gọn..."
                        className="w-full rounded-lg border px-2 py-1.5 text-[11px] leading-snug outline-none resize-none"
                        style={{
                          background: 'var(--bg-elevated)',
                          borderColor: 'var(--teal)',
                          color: 'var(--ink-primary)',
                        }}
                      />
                      <input
                        type="text"
                        value={draftSchemasText}
                        onChange={(e) => setDraftSchemasText(e.target.value)}
                        placeholder="Ví dụ/Bảng xuyên suốt (phẩy): QLSinhVien, QLDonDatHang..."
                        className="w-full rounded-lg border px-2 py-1 text-[10.5px] font-mono outline-none"
                        style={{
                          background: 'var(--bg-elevated)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--ink-primary)',
                        }}
                      />
                      <div className="flex items-center justify-end gap-1.5 mt-0.5">
                        <button
                          type="button"
                          onClick={() => setEditingMemory(false)}
                          className="rounded-lg border px-2 py-1 text-[10.5px] font-semibold"
                          style={{ borderColor: 'var(--border-subtle)', color: 'var(--ink-secondary)' }}
                        >
                          Hủy
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleSaveMemory()}
                          disabled={busyAction === 'memory'}
                          className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[10.5px] font-bold text-white"
                          style={{ background: '#059669' }}
                        >
                          {busyAction === 'memory' ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <Check className="w-3 h-3" />
                          )}
                          Lưu trí nhớ
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      {activeSeries.memory.completedEpisodes.length > 0 && (
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          {activeSeries.memory.completedEpisodes.slice(-4).map((ep) => (
                            <span
                              key={ep.sectionId}
                              className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full"
                              style={{ background: 'rgba(5, 150, 105, 0.12)', color: '#059669' }}
                            >
                              <Check className="w-2.5 h-2.5 shrink-0" />
                              <span>{ep.episodeCode}</span>
                            </span>
                          ))}
                        </div>
                      )}
                      {activeSeries.memory.toneNote && (
                        <p className="text-[11px] mt-1.5 leading-snug line-clamp-2" style={{ color: 'var(--ink-secondary)' }}>
                          {activeSeries.memory.toneNote}
                        </p>
                      )}
                      {activeSeries.memory.runningSchemas.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1">
                          {activeSeries.memory.runningSchemas.slice(0, 5).map((sch) => (
                            <span
                              key={sch}
                              className="text-[10px] font-mono px-1.5 py-0.5 rounded border"
                              style={{
                                background: 'var(--bg-elevated)',
                                borderColor: 'var(--border-subtle)',
                                color: 'var(--ink-secondary)',
                              }}
                            >
                              {sch}
                            </span>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </div>
              </aside>

              {/* RIGHT MAIN PANE: Spacious Episode Cards for Selected Chapter */}
              <div className="flex flex-col min-h-0 overflow-hidden">
                {activeChapter && (
                  <>
                    <div
                      className="px-5 py-3 border-b flex flex-wrap items-center justify-between gap-2 shrink-0"
                      style={{ borderColor: 'var(--border-subtle)' }}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className="text-xs font-extrabold uppercase tracking-wide"
                            style={{ color: 'var(--accent)' }}
                          >
                            {activeChapter.codeLabel}
                          </span>
                          <span className="text-xs font-mono" style={{ color: 'var(--ink-muted)' }}>
                            Trang {activeChapter.pageStart}–{activeChapter.pageEnd}
                          </span>
                        </div>
                        <h3 className="text-sm font-extrabold mt-0.5 truncate" style={{ color: 'var(--ink-primary)' }}>
                          {activeChapter.title}
                        </h3>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {mergeSelectedIds.length >= 2 ? (
                          <button
                            type="button"
                            onClick={() => void handleMergeClick()}
                            disabled={Boolean(busyAction)}
                            className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold text-white"
                            style={{ background: 'var(--teal)' }}
                          >
                            {busyAction === 'merge' ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Combine className="w-3.5 h-3.5" />
                            )}
                            Gộp {mergeSelectedIds.length} mục thành 1 video
                          </button>
                        ) : (
                          <span className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                            Tick ô vuông nhiều mục ngắn để gộp thành 1 tập
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex-1 overflow-y-auto p-4 sm:p-5 flex flex-col gap-3">
                      {(reparseError || activeSeries.outlineWarning) && (
                        <div
                          className="rounded-xl border px-3.5 py-2.5 text-xs flex items-start gap-2"
                          style={{
                            background: reparseError ? 'rgba(225, 29, 72, 0.08)' : 'rgba(217, 119, 6, 0.08)',
                            borderColor: reparseError ? 'rgba(225, 29, 72, 0.3)' : 'rgba(217, 119, 6, 0.3)',
                            color: reparseError ? '#BE123C' : '#92400E',
                          }}
                        >
                          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                          <span>{reparseError || activeSeries.outlineWarning}</span>
                        </div>
                      )}
                      {activeChapter.sections.map((sec) => {
                        const isSelected = sec.id === selectedSectionId;
                        const isDone = isSectionEffectivelyDone(sec);
                        const isNext = nextRecommended?.id === sec.id && !isDone;
                        const isChecked = mergeSelectedIds.includes(sec.id);
                        const isTooShort = sec.charCount < 500;
                        const isInspecting = inspectSectionId === sec.id;
                        const canSplit = sec.charCount >= 2800 || sec.pageEnd - sec.pageStart >= 3;
                        const cleanPreview = (sec.rawTextSlice || '')
                          .replace(/\[(?:Trang|Slide|Mục)\s+\d+[^\]]*\]/gi, '')
                          .replace(/\s+/g, ' ')
                          .trim();

                        return (
                          <div
                            key={sec.id}
                            className="rounded-2xl border p-4 transition-all hover:shadow-sm"
                            style={{
                              background: isSelected
                                ? 'var(--accent-soft)'
                                : isNext
                                  ? 'rgba(13, 148, 136, 0.06)'
                                  : 'var(--bg-elevated)',
                              borderColor: isSelected
                                ? 'var(--accent)'
                                : isNext
                                  ? 'var(--teal)'
                                  : 'var(--border-subtle)',
                            }}
                          >
                            <div className="flex flex-wrap items-start justify-between gap-3">
                              <div className="flex items-start gap-3 min-w-0 flex-1">
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  onChange={() => toggleMergeCheck(sec.id)}
                                  title="Tick để gộp nhiều mục ngắn thành 1 video"
                                  className="mt-1 w-4 h-4 rounded accent-teal-600 shrink-0 cursor-pointer"
                                />
                                <div className="min-w-0 flex-1">
                                  <div className="flex flex-wrap items-center gap-2">
                                    {isDone ? (
                                      <span
                                        className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-bold"
                                        style={{ background: 'rgba(5, 150, 105, 0.14)', color: '#059669' }}
                                      >
                                        <CheckCircle2 className="w-3 h-3" /> Đã tạo
                                      </span>
                                    ) : isNext ? (
                                      <span
                                        className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-bold text-white"
                                        style={{ background: 'var(--teal)' }}
                                      >
                                        <Sparkles className="w-3 h-3" /> Gợi ý tạo tiếp
                                      </span>
                                    ) : null}

                                    <span
                                      className="text-xs font-mono font-extrabold px-2 py-0.5 rounded-lg"
                                      style={{
                                        background: 'var(--bg-surface)',
                                        color: isSelected ? 'var(--accent)' : 'var(--ink-primary)',
                                      }}
                                    >
                                      {sec.episodeCode}
                                    </span>

                                    <span className="text-xs font-mono" style={{ color: 'var(--ink-muted)' }}>
                                      {formatPages(sec)} · {sec.charCount.toLocaleString('vi-VN')} ký tự · {formatMin(sec.estimatedDurationSec)}
                                    </span>

                                    {isTooShort && (
                                      <span
                                        className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-bold"
                                        style={{ background: 'rgba(217, 119, 6, 0.16)', color: '#B45309' }}
                                        title="Đoạn trích này rất ngắn (< 500 ký tự). Nên bấm AI phân tích lại hoặc gộp với mục kế tiếp trước khi tạo video!"
                                      >
                                        <AlertTriangle className="w-3 h-3" /> Ít nội dung
                                      </span>
                                    )}
                                  </div>

                                  <h4
                                    className="text-sm font-extrabold mt-1.5 leading-snug"
                                    style={{ color: 'var(--ink-primary)' }}
                                  >
                                    {sec.title}
                                  </h4>

                                  {cleanPreview && (
                                    <p
                                      className="text-xs mt-1 leading-relaxed line-clamp-2"
                                      style={{ color: 'var(--ink-muted)' }}
                                    >
                                      {cleanPreview}
                                    </p>
                                  )}

                                  {sec.keyEntities.length > 0 && (
                                    <div className="mt-2 flex flex-wrap gap-1">
                                      {sec.keyEntities.slice(0, 5).map((ent) => (
                                        <span
                                          key={ent}
                                          className="text-[10px] font-mono px-1.5 py-0.5 rounded"
                                          style={{
                                            background: 'var(--bg-surface)',
                                            color: 'var(--ink-secondary)',
                                          }}
                                        >
                                          {ent}
                                        </span>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              </div>

                              {/* Spacious Action Buttons on the Right */}
                              <div className="flex flex-wrap items-center gap-1.5 shrink-0 self-center">
                                <button
                                  type="button"
                                  onClick={() => void handleOpenInspectSlice(sec)}
                                  className="inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-semibold hover:opacity-90"
                                  style={{
                                    background: isInspecting ? 'var(--accent-soft)' : 'var(--bg-surface)',
                                    borderColor: isInspecting ? 'var(--accent)' : 'var(--border-subtle)',
                                    color: isInspecting ? 'var(--accent)' : 'var(--ink-secondary)',
                                  }}
                                  title="Xem và chỉnh sửa trực tiếp đoạn nội dung gốc sẽ đưa sang AI"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                  <span>{isInspecting ? 'Ẩn nội dung' : 'Xem nội dung'}</span>
                                </button>

                                {canSplit && (
                                  <button
                                    type="button"
                                    onClick={() => void handleSplitClick(sec.id)}
                                    disabled={Boolean(busyAction)}
                                    className="inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-semibold hover:opacity-90"
                                    style={{
                                      background: 'var(--bg-surface)',
                                      borderColor: 'var(--border-subtle)',
                                      color: 'var(--ink-secondary)',
                                    }}
                                    title="Phần này khá dài — tách đôi thành 2 video tập ngắn"
                                  >
                                    {busyAction === `split:${sec.id}` ? (
                                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                    ) : (
                                      <Scissors className="w-3.5 h-3.5" />
                                    )}
                                    <span>Tách đôi</span>
                                  </button>
                                )}

                                {hasLiveLinkedProject(sec) && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onSetModalOpen(false);
                                      onOpenProject(sec.linkedProjectId!);
                                    }}
                                    className="inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-bold"
                                    style={{
                                      background: 'var(--bg-surface)',
                                      borderColor: '#059669',
                                      color: '#059669',
                                    }}
                                  >
                                    <ExternalLink className="w-3.5 h-3.5" /> Mở video
                                  </button>
                                )}

                                <button
                                  type="button"
                                  onClick={() => onSelectSection(sec, true)}
                                  className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold text-white transition-opacity hover:opacity-95"
                                  style={{
                                    background: isSelected ? 'var(--accent)' : 'var(--ink-primary)',
                                  }}
                                >
                                  <span>{isSelected ? 'Đang chọn · Soạn ngay' : 'Chọn tập này'}</span>
                                  <ArrowRight className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>

                            {/* Expandable Verbatim Source Slice Inspector & Manual Editor */}
                            {isInspecting && (
                              <div
                                className="mt-3 pt-3 border-t flex flex-col gap-2"
                                style={{ borderColor: 'var(--border-subtle)' }}
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <span className="text-[11px] font-bold" style={{ color: 'var(--teal)' }}>
                                    Nội dung nguyên văn sẽ gửi sang AI ({inspectSliceText.length.toLocaleString('vi-VN')} ký tự · {formatPages(sec)})
                                  </span>
                                  <div className="flex items-center gap-1.5">
                                    {onDeleteSection && allSections.length > 1 && (
                                      <button
                                        type="button"
                                        onClick={() => void handleDeleteSectionClick(sec)}
                                        disabled={Boolean(busyAction)}
                                        className="inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold text-rose-600 hover:bg-rose-50"
                                        style={{ borderColor: 'rgba(225, 29, 72, 0.25)' }}
                                      >
                                        <Trash2 className="w-3 h-3" /> Xóa mục
                                      </button>
                                    )}
                                    {onUpdateSection && (
                                      <button
                                        type="button"
                                        onClick={() => void handleSaveInspectSection(sec.id)}
                                        disabled={Boolean(busyAction)}
                                        className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold text-white"
                                        style={{ background: '#059669' }}
                                      >
                                        {busyAction === `save-sec:${sec.id}` ? (
                                          <Loader2 className="w-3 h-3 animate-spin" />
                                        ) : (
                                          <Check className="w-3 h-3" />
                                        )}
                                        Lưu chỉnh sửa
                                      </button>
                                    )}
                                  </div>
                                </div>
                                {inspectLoading ? (
                                  <div className="py-4 flex items-center justify-center gap-2 text-xs" style={{ color: 'var(--ink-muted)' }}>
                                    <Loader2 className="w-4 h-4 animate-spin" /> Đang tải toàn văn đoạn trích...
                                  </div>
                                ) : (
                                  <>
                                    <input
                                      type="text"
                                      value={inspectTitle}
                                      onChange={(e) => setInspectTitle(e.target.value)}
                                      placeholder="Tiêu đề tập bài giảng..."
                                      className="w-full rounded-xl border px-3 py-1.5 text-xs font-bold outline-none"
                                      style={{
                                        background: 'var(--bg-surface)',
                                        borderColor: 'var(--border-subtle)',
                                        color: 'var(--ink-primary)',
                                      }}
                                    />
                                    <textarea
                                      value={inspectSliceText}
                                      onChange={(e) => setInspectSliceText(e.target.value)}
                                      rows={8}
                                      className="w-full rounded-xl border p-3 text-xs font-mono leading-relaxed outline-none resize-y"
                                      style={{
                                        background: 'var(--bg-surface)',
                                        borderColor: 'var(--border-subtle)',
                                        color: 'var(--ink-primary)',
                                      }}
                                    />
                                  </>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
