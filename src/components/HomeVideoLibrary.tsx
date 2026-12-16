'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Film,
  Languages,
  Loader2,
  Pencil,
  Search,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import {
  getVideoTheme,
  getVoiceOption,
  isSceneVisualPending,
  isSingleStageSimulation,
  type LectureVideoProject,
} from '@/core/video-dsl';
import { VideoCardThumbnail } from '@/components/VideoCardThumbnail';

export const DEFAULT_HOME_PAGE_SIZE = 9;
export const HOME_PAGE_SIZE_OPTIONS = [9, 12, 24] as const;

export interface PaginatedSlice<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  startIndex: number;
  endIndex: number;
}

/** Pure deterministic paginator — clamps out-of-range pages (e.g. after deleting last item on final page). */
export function paginateProjects<T>(items: readonly T[], requestedPage: number, pageSize: number): PaginatedSlice<T> {
  const safeSize = Math.max(1, Math.floor(pageSize) || DEFAULT_HOME_PAGE_SIZE);
  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / safeSize));
  const page = Math.min(Math.max(1, Math.floor(requestedPage) || 1), totalPages);
  const startOffset = (page - 1) * safeSize;
  const sliced = items.slice(startOffset, startOffset + safeSize);
  return {
    items: sliced,
    page,
    pageSize: safeSize,
    totalItems,
    totalPages,
    startIndex: totalItems === 0 ? 0 : startOffset + 1,
    endIndex: startOffset + sliced.length,
  };
}

/** Builds compact YouTube/GitHub-style pagination buttons (`[1, 'ellipsis', 4, 5, 6, 'ellipsis', 14]`). */
export function buildPaginationSlots(currentPage: number, totalPages: number): Array<number | 'ellipsis'> {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const slots: Array<number | 'ellipsis'> = [1];
  const left = Math.max(2, currentPage - 1);
  const right = Math.min(totalPages - 1, currentPage + 1);
  if (left > 2) slots.push('ellipsis');
  for (let p = left; p <= right; p += 1) slots.push(p);
  if (right < totalPages - 1) slots.push('ellipsis');
  slots.push(totalPages);
  return slots;
}

interface HomeVideoCardProps {
  project: LectureVideoProject;
  canDelete: boolean;
  onPreview: (project: LectureVideoProject) => void;
  onOpenProject: (projectId: string, initialTab?: 1 | 2 | 3) => void;
  onDeleteProject: (projectId: string) => void;
}

const HomeVideoCard = React.memo(function HomeVideoCardInner({
  project,
  canDelete,
  onPreview,
  onOpenProject,
  onDeleteProject,
}: HomeVideoCardProps) {
  const theme = getVideoTheme(project.themeId);
  const voice = getVoiceOption(project.voiceId);
  const mp3Count = project.beats.filter((b) => Boolean(b.audioUrl)).length;
  const hasEn = project.beats.some((b) => Boolean(b.narrationEn || b.narrationZh || b.narrationJa));

  return (
    <div
      data-home-video-card={project.id}
      onClick={() => onPreview(project)}
      className="rounded-2xl border overflow-hidden flex flex-col transition-shadow hover:shadow-lg cursor-pointer group"
      style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
      title="Nhấn để xem nhanh Video bài giảng dạng HTML5"
    >
      {/* Memoized Live YouTube-Style Thumbnail — zero flicker when typing in prompt composer! */}
      <VideoCardThumbnail project={project} />

      <div className="p-3.5 flex flex-col gap-2.5 flex-1">
        <div className="flex items-start gap-2.5">
          <div
            className="w-8 h-8 rounded-full shrink-0 flex items-center justify-center text-[11px] font-extrabold border mt-0.5"
            style={{
              background: theme.bgMid,
              borderColor: theme.accent,
              color: theme.inkPrimary,
            }}
            title={project.domain}
          >
            {project.domain.slice(0, 2).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <h3
              className="text-sm font-bold line-clamp-2 leading-snug group-hover:underline"
              style={{ color: 'var(--ink-primary)' }}
            >
              {project.title}
            </h3>
            <div className="text-[11px] mt-0.5 truncate" style={{ color: 'var(--ink-muted)' }}>
              {project.domain} • {project.beats.length} cảnh • {voice.gender === 'female' ? 'Giọng Nữ' : 'Giọng Nam'}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-semibold">
          <span
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full"
            style={{ background: 'var(--teal-soft)', color: 'var(--teal)' }}
          >
            <Volume2 className="w-3 h-3" /> {mp3Count}/{project.beats.length} MP3
          </span>
          <span
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full"
            style={{ background: 'var(--bg-subtle)', color: 'var(--ink-secondary)' }}
          >
            <span
              className="w-2 h-2 rounded-full border border-black/15"
              style={{ background: theme.swatchHex }}
            />
            {theme.nameVi.split(' ').slice(0, 2).join(' ')}
          </span>
          {hasEn && (
            <span
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full"
              style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}
            >
              <Languages className="w-3 h-3" /> Song ngữ
            </span>
          )}
        </div>

        <div
          className="flex items-center justify-between gap-2 pt-2.5 mt-auto border-t"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenProject(project.id, 2);
              }}
              className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-[11px] font-bold text-white hover:opacity-95"
              style={{ background: 'var(--accent)' }}
              title="Mở trình soạn thảo Studio để chỉnh sửa bài giảng"
            >
              <Pencil className="w-3 h-3" /> Mở dựng
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenProject(project.id, 3);
              }}
              className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold"
              style={{ borderColor: 'var(--teal)', color: 'var(--teal)', background: 'var(--teal-soft)' }}
            >
              Xuất MP4
            </button>
          </div>
          {canDelete && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDeleteProject(project.id);
              }}
              className="p-1.5 rounded-lg border"
              style={{ borderColor: 'var(--border-subtle)', color: 'var(--ink-muted)' }}
              aria-label={`Xóa ${project.title}`}
              title="Xóa dự án"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
});

export interface HomeVideoLibraryProps {
  projects: LectureVideoProject[];
  creatingProjectId?: string | null;
  creating: boolean;
  headingLabel?: string;
  emptyLabel?: string;
  searchPlaceholder?: string;
  onRefreshProjects?: () => void;
  onPreviewProject: (project: LectureVideoProject) => void;
  onOpenProject: (projectId: string, initialTab?: 1 | 2 | 3) => void;
  onDeleteProject: (projectId: string) => void;
}

/**
 * Fully memo-isolated Home Video Gallery with 9-per-page pagination.
 * Completely decoupled from prompt composer state so typing in the textarea
 * causes ZERO re-renders, ZERO iframe reloads, and ZERO thumbnail flicker!
 */
export const HomeVideoLibrary = React.memo(function HomeVideoLibraryInner({
  projects,
  creatingProjectId = null,
  creating,
  headingLabel = 'Kho Video Bài giảng Đã Soạn',
  emptyLabel = 'Chưa có bài giảng nào trong kho. Hãy nhập chủ đề hoặc đính kèm tài liệu ở phía trên để tạo video đầu tiên!',
  searchPlaceholder = 'Tìm video theo tên, môn học...',
  onRefreshProjects,
  onPreviewProject,
  onOpenProject,
  onDeleteProject,
}: HomeVideoLibraryProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(DEFAULT_HOME_PAGE_SIZE);
  const libraryTopRef = useRef<HTMLElement | null>(null);

  const { backgroundBuildingProjects, completedProjects } = useMemo(() => {
    const now = Date.now();
    const isBuilding = (p: LectureVideoProject): boolean => {
      if (creatingProjectId && p.id === creatingProjectId) return true;
      const hasPendingBeats = isSingleStageSimulation(p) ? false : p.beats.some(isSceneVisualPending);
      if (!hasPendingBeats) return false;
      const updatedMs = Date.parse(p.updatedAt || '');
      return Number.isFinite(updatedMs) && now - updatedMs < 4 * 60 * 1000;
    };
    const bg: LectureVideoProject[] = [];
    const done: LectureVideoProject[] = [];
    for (const p of projects) {
      if (isBuilding(p)) {
        if (p.id !== creatingProjectId) bg.push(p);
      } else {
        done.push(p);
      }
    }
    return { backgroundBuildingProjects: bg, completedProjects: done };
  }, [projects, creatingProjectId]);

  useEffect(() => {
    if (backgroundBuildingProjects.length === 0 || !onRefreshProjects) return;
    const timer = window.setInterval(() => {
      onRefreshProjects();
    }, 4000);
    return () => window.clearInterval(timer);
  }, [backgroundBuildingProjects.length, onRefreshProjects]);

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return completedProjects;
    return completedProjects.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.domain.toLowerCase().includes(q) ||
        p.prompt.toLowerCase().includes(q),
    );
  }, [completedProjects, searchQuery]);

  const paged = useMemo(
    () => paginateProjects(filteredProjects, currentPage, pageSize),
    [filteredProjects, currentPage, pageSize],
  );

  // Sync clamped page when filtering or deleting shrinks total pages
  useEffect(() => {
    if (paged.page !== currentPage) setCurrentPage(paged.page);
  }, [paged.page, currentPage]);

  const pageSlots = useMemo(
    () => buildPaginationSlots(paged.page, paged.totalPages),
    [paged.page, paged.totalPages],
  );

  const goToPage = (nextPage: number) => {
    const clamped = Math.min(Math.max(1, nextPage), paged.totalPages);
    if (clamped === paged.page) return;
    setCurrentPage(clamped);
    libraryTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <section ref={libraryTopRef} className="flex flex-col gap-4 scroll-mt-4" data-home-video-library>
      {!creating && backgroundBuildingProjects.length > 0 && (
        <div
          className="w-full rounded-2xl border px-4 py-2.5 flex items-center justify-between gap-3 text-xs font-medium"
          style={{
            background: 'var(--bg-surface)',
            borderColor: 'var(--accent)',
            color: 'var(--ink-primary)',
          }}
        >
          <span className="inline-flex items-center gap-2 min-w-0 truncate">
            <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" style={{ color: 'var(--accent)' }} />
            <span className="truncate">
              Đang hoàn thiện video <strong>{backgroundBuildingProjects[0].title}</strong> (
              {
                backgroundBuildingProjects[0].beats.filter(
                  (b) => b.visualMode === 'title-card' || b.visualMode === 'image-focus' || Boolean(b.h5Html || b.hasH5),
                ).length
              }
              /{backgroundBuildingProjects[0].beats.length} cảnh) — sẽ tự hiện dưới Kho Video ngay khi đủ 100%...
            </span>
          </span>
          <button
            type="button"
            onClick={() => onOpenProject(backgroundBuildingProjects[0].id)}
            className="shrink-0 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition hover:opacity-85"
            style={{
              background: 'var(--bg-elevated)',
              borderColor: 'var(--border-strong)',
              color: 'var(--ink-primary)',
            }}
          >
            Mở trình sửa
          </button>
        </div>
      )}

      <div
        className="flex flex-wrap items-center justify-between gap-3 border-b pb-3"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <div className="flex flex-wrap items-center gap-2">
          <Film className="w-4 h-4" style={{ color: 'var(--accent)' }} />
          <h2 className="text-sm font-bold" style={{ color: 'var(--ink-primary)' }}>
            {headingLabel} ({completedProjects.length})
          </h2>
          {paged.totalItems > 0 && (
            <span
              className="text-[11px] font-medium px-2 py-0.5 rounded-full"
              style={{ background: 'var(--bg-subtle)', color: 'var(--ink-muted)' }}
            >
              Hiển thị {paged.startIndex}–{paged.endIndex} / {paged.totalItems}
            </span>
          )}
        </div>
        {completedProjects.length > 0 && (
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-64">
              <Search
                className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2"
                style={{ color: 'var(--ink-muted)' }}
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder={searchPlaceholder}
                className="w-full rounded-lg border pl-8 pr-7 py-1.5 text-xs outline-none"
                style={{
                  background: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--ink-primary)',
                }}
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setCurrentPage(1);
                  }}
                  aria-label="Xóa từ khóa tìm kiếm"
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 rounded"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
            <select
              aria-label="Số video mỗi trang"
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value) || DEFAULT_HOME_PAGE_SIZE);
                setCurrentPage(1);
              }}
              className="rounded-lg border pl-2.5 pr-6 py-1.5 text-xs font-semibold shrink-0 outline-none"
              style={{
                background: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--ink-secondary)',
              }}
            >
              {HOME_PAGE_SIZE_OPTIONS.map((n) => (
                <option key={n} value={n}>
                  {n} / trang
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {paged.items.length === 0 ? (
        <div
          className="rounded-2xl border px-6 py-10 text-center text-xs flex flex-col items-center gap-2.5"
          style={{
            background: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--ink-muted)',
          }}
        >
          <div
            className="w-10 h-10 rounded-2xl flex items-center justify-center"
            style={{ background: 'var(--bg-subtle)', color: 'var(--ink-muted)' }}
          >
            <Film className="w-5 h-5" />
          </div>
          <span className="max-w-md leading-relaxed">
            {searchQuery.trim()
              ? `Không tìm thấy mục nào khớp "${searchQuery.trim()}".`
              : emptyLabel}
          </span>
          {searchQuery.trim() && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setCurrentPage(1);
              }}
              className="rounded-lg border px-3 py-1 font-semibold"
              style={{ borderColor: 'var(--border-strong)', color: 'var(--ink-primary)' }}
            >
              Xóa bộ lọc tìm kiếm
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {paged.items.map((proj) => (
            <HomeVideoCard
              key={proj.id}
              project={proj}
              canDelete
              onPreview={onPreviewProject}
              onOpenProject={onOpenProject}
              onDeleteProject={onDeleteProject}
            />
          ))}
        </div>
      )}

      {/* Clean Pagination Bar (only rendered when totalPages > 1) */}
      {paged.totalPages > 1 && (
        <nav
          aria-label="Phân trang kho video"
          data-home-pagination
          className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <span className="text-xs font-medium" style={{ color: 'var(--ink-muted)' }}>
            Trang <strong style={{ color: 'var(--ink-primary)' }}>{paged.page}</strong> / {paged.totalPages} •{' '}
            Hiển thị {paged.startIndex}–{paged.endIndex} trên {paged.totalItems} video
          </span>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => goToPage(paged.page - 1)}
              disabled={paged.page <= 1}
              className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold disabled:opacity-40 transition-colors"
              style={{
                background: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--ink-primary)',
              }}
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Trước</span>
            </button>

            {pageSlots.map((slot, idx) =>
              slot === 'ellipsis' ? (
                <span
                  key={`el-${idx}`}
                  className="px-2 py-1 text-xs select-none"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  …
                </span>
              ) : (
                <button
                  key={slot}
                  type="button"
                  onClick={() => goToPage(slot)}
                  aria-current={slot === paged.page ? 'page' : undefined}
                  className="min-w-[32px] h-8 px-2 rounded-lg border text-xs font-bold transition-colors"
                  style={
                    slot === paged.page
                      ? {
                          background: 'var(--accent)',
                          borderColor: 'var(--accent)',
                          color: '#FFFFFF',
                        }
                      : {
                          background: 'var(--bg-surface)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--ink-primary)',
                        }
                  }
                >
                  {slot}
                </button>
              ),
            )}

            <button
              type="button"
              onClick={() => goToPage(paged.page + 1)}
              disabled={paged.page >= paged.totalPages}
              className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold disabled:opacity-40 transition-colors"
              style={{
                background: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--ink-primary)',
              }}
            >
              <span className="hidden sm:inline">Sau</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </nav>
      )}
    </section>
  );
});
