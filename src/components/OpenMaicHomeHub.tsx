'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Bookmark,
  BookOpen,
  Brain,
  Check,
  FileText,
  Film,
  Languages,
  Loader2,
  Lock,
  Palette,
  Paperclip,
  Pencil,
  Play,
  Plus,
  Search,
  Settings2,
  Sparkles,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import {
  SUBTITLE_LANGUAGE_OPTIONS,
  VIDEO_THEMES,
  VOICE_OPTIONS,
  getVideoTheme,
  getVisualArtStyle,
  getVoiceOption,
  type AspectRatio,
  type BrandPaletteId,
  type IngestedAsset,
  type LectureDepthPreset,
  type LectureVideoProject,
  type ProviderId,
  type SubtitleLanguageMode,
  type SubtitlePreset,
  type UniversityFacultyId,
  type VideoThemeId,
  type VisualArtStyleId,
  type VisualMixMode,
  type VoiceId,
} from '@/core/video-dsl';
import { DOMAIN_PACKS, resolveDomainPack } from '@/core/domain-packs';
import { StylePalettePicker } from '@/components/StylePalettePicker';
import { compressImageInBrowser } from '@/components/ExplainerCanvasRenderer';
import {
  GenerationPipelineStage,
  type LivePipelineProgress,
} from '@/components/GenerationPipelineStage';
import { VideoCardThumbnail } from '@/components/VideoCardThumbnail';
import { DurationDepthDropdown } from '@/components/DurationDepthDropdown';
import {
  TextbookSeriesDrawer,
  type ClientTextbookSeries,
} from '@/components/TextbookSeriesDrawer';
import type { SourceGroundingMode } from '@/core/source-grounding';
import type { TextbookSection } from '@/core/textbook-outline-parser';

function formatClock(ms: number): string {
  const sec = Math.max(0, Math.round(ms / 1000));
  return `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
}

interface SavedPromptTemplate {
  id: string;
  label: string;
  prompt: string;
}

const SAVED_PROMPT_TEMPLATES_KEY = 'alv_saved_prompt_templates_v1';

const MULTIDISCIPLINE_PROMPT_TEMPLATES: ReadonlyArray<{
  id: string;
  label: string;
  hintVi: string;
  template: string;
}> = [
  {
    id: 'concept-sim-3d',
    label: 'Khái niệm & Mô phỏng 3D',
    hintVi: 'Giải thích cơ chế, cấu tạo không gian hoặc nguyên lý vận hành đa ngành',
    template:
      'Giải thích trực quan bản chất và cơ chế hoạt động của [Chủ đề của bạn]: bóc tách cấu tạo/các thành phần cốt lõi bằng mô phỏng động & không gian 3D đa dạng, kèm ví dụ thực tế dễ hiểu.',
  },
  {
    id: 'chapter-textbook',
    label: 'Bám sát Chương Giáo trình',
    hintVi: 'Dạy chuẩn theo mục/chương tài liệu đính kèm, không bịa số liệu ngoài sách',
    template:
      'Soạn bài giảng bám sát chuẩn xác nội dung [Chủ đề của bạn]: trình bày tuần tự các khái niệm, công thức/quy tắc và ví dụ gốc trong tài liệu bằng sơ đồ & mô phỏng sinh động, chốt lại ý trọng tâm cuối bài.',
  },
  {
    id: 'worked-exercise',
    label: 'Giải Bài tập / Từng bước',
    hintVi: 'Hướng dẫn giải toán, bài tập định lượng, thực hành kỹ thuật hoặc chạy lệnh',
    template:
      'Hướng dẫn giải chi tiết từng bước cho [Chủ đề của bạn]: nêu rõ đề bài & dữ kiện đầu vào, mô phỏng trực quan từng bước biến đổi/thực thi từ đầu đến kết quả cuối cùng và lưu ý các lỗi hay mắc.',
  },
  {
    id: 'case-study',
    label: 'Tình huống / Ca thực tế / Án lệ',
    hintVi: 'Phân tích tình huống kinh doanh, ca lâm sàng y khoa, án lệ pháp lý hoặc sự cố kỹ thuật',
    template:
      'Phân tích tình huống thực tế về [Chủ đề của bạn]: đặt bối cảnh vấn đề, mổ xẻ nguyên nhân – dữ kiện cốt lõi, đối chiếu các phương án/quy định áp dụng và rút ra bài học giải quyết thực tiễn.',
  },
  {
    id: 'data-comparison',
    label: 'Số liệu & Đối chiếu Biểu đồ',
    hintVi: 'So sánh chỉ số, xu hướng kinh tế, hiệu năng hoặc thống kê nghiên cứu',
    template:
      'Phân tích và đối chiếu trực quan về [Chủ đề của bạn]: trực quan hóa các chỉ số, tỷ trọng và sự khác biệt giữa các nhóm/phương án bằng biểu đồ động sắc nét kèm nhận xét cốt lõi.',
  },
  {
    id: 'language-dialogue',
    label: 'Ngoại ngữ · Từ vựng & Hội thoại',
    hintVi: 'Dạy từ vựng, cấu trúc câu, phiên âm và hội thoại tình huống tự nhiên',
    template:
      'Bài giảng ngoại ngữ thực hành về [Chủ đề của bạn]: giới thiệu từ vựng trọng tâm kèm phiên âm, phân tích cấu trúc ngữ pháp ghép câu trực quan, đối chiếu lỗi thường gặp với câu chuẩn bản xứ và hội thoại mẫu.',
  },
];

interface Props {
  projects: LectureVideoProject[];
  providerId: ProviderId;
  modelName: string;
  ttsProvider?: string;
  ttsVoice?: string;
  enableAiInfographic?: boolean;
  liveProgress?: LivePipelineProgress | null;
  creatingProjectId?: string | null;
  onRefreshProjects?: () => void;
  onOpenProject: (projectId: string, initialTab?: 1 | 2 | 3) => void;
  onDeleteProject: (projectId: string) => void;
  onQuickCreateAndGenerate: (params: {
    prompt: string;
    domain: string;
    aspectRatio: AspectRatio;
    themeId: VideoThemeId;
    userPickedTheme?: boolean;
    facultyId?: UniversityFacultyId;
    artStyleId?: VisualArtStyleId;
    brandPaletteId?: BrandPaletteId;
    subtitlePreset?: SubtitlePreset;
    subtitleMode: SubtitleLanguageMode;
    voiceId: VoiceId;
    targetDurationSec: number;
    depthPreset: LectureDepthPreset;
    assets: IngestedAsset[];
    auto3dH5: boolean;
    allowAiImages: boolean;
    visualMixMode: VisualMixMode;
    groundingMode?: SourceGroundingMode;
    seriesId?: string;
    seriesSectionId?: string;
    episodeTitle?: string;
  }) => Promise<void>;
}

export function OpenMaicHomeHub({
  projects,
  providerId,
  modelName,
  ttsProvider = 'edge-free',
  ttsVoice = '',
  enableAiInfographic = false,
  liveProgress = null,
  creatingProjectId = null,
  onRefreshProjects,
  onOpenProject,
  onDeleteProject,
  onQuickCreateAndGenerate,
}: Props) {
  const [prompt, setPrompt] = useState('');
  const [domain, setDomain] = useState('auto');
  const [customDomain, setCustomDomain] = useState('');
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>('16:9');
  const [themeId, setThemeId] = useState<VideoThemeId>('cream-editorial');
  const [userPickedTheme, setUserPickedTheme] = useState(false);
  const [facultyId, setFacultyId] = useState<UniversityFacultyId | undefined>(undefined);
  const [artStyleId, setArtStyleId] = useState<VisualArtStyleId>('editorial-flat-vector');
  const [brandPaletteId, setBrandPaletteId] = useState<BrandPaletteId>('style-default');
  const [subtitlePreset, setSubtitlePreset] = useState<SubtitlePreset>('light-box');
  const [subtitleMode, setSubtitleMode] = useState<SubtitleLanguageMode>('vi');
  const [voiceId, setVoiceId] = useState<VoiceId>('vi-VN-NamMinhNeural');
  const [auto3dH5, setAuto3dH5] = useState(true);
  const promptTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [savedTemplates, setSavedTemplates] = useState<SavedPromptTemplate[]>([]);
  const [savingTemplateOpen, setSavingTemplateOpen] = useState(false);
  const [newTemplateName, setNewTemplateName] = useState('');

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(SAVED_PROMPT_TEMPLATES_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as SavedPromptTemplate[];
        if (Array.isArray(parsed)) setSavedTemplates(parsed.slice(0, 20));
      }
    } catch {
      // ignore localStorage errors
    }
  }, []);

  const persistSavedTemplates = (next: SavedPromptTemplate[]) => {
    setSavedTemplates(next);
    try {
      window.localStorage.setItem(SAVED_PROMPT_TEMPLATES_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const applyPromptTemplateText = (rawTemplate: string) => {
    const placeholder = '[Chủ đề của bạn]';
    const filled = activeSection
      ? rawTemplate.replace(placeholder, `${activeSection.episodeCode} (${activeSection.title})`)
      : rawTemplate;
    setPrompt(filled);
    setTimeout(() => {
      const el = promptTextareaRef.current;
      if (!el) return;
      el.focus();
      const idx = filled.indexOf(placeholder);
      if (idx !== -1) {
        el.setSelectionRange(idx, idx + placeholder.length);
      } else {
        el.setSelectionRange(filled.length, filled.length);
      }
    }, 20);
  };

  const handleSaveCurrentPromptTemplate = () => {
    const trimmedPrompt = prompt.trim();
    const label = newTemplateName.trim();
    if (!trimmedPrompt || !label) return;
    const item: SavedPromptTemplate = {
      id: `tpl_${Date.now().toString(36)}`,
      label: label.slice(0, 36),
      prompt: trimmedPrompt,
    };
    persistSavedTemplates([item, ...savedTemplates.filter((t) => t.label !== item.label)].slice(0, 16));
    setNewTemplateName('');
    setSavingTemplateOpen(false);
  };

  const handleDeleteSavedTemplate = (id: string) => {
    persistSavedTemplates(savedTemplates.filter((t) => t.id !== id));
  };

  // Auto-sync Home Hub voice dropdown whenever user switches TTS engine in "Cài đặt AI"
  useEffect(() => {
    if (ttsProvider === 'local-vieneu') {
      const targetId = `vieneu:${ttsVoice.trim() || 'Hải Đăng'}` as VoiceId;
      const matched = VOICE_OPTIONS.find((v) => v.id === targetId);
      setVoiceId(matched ? matched.id : 'vieneu:Hải Đăng');
    } else if (voiceId.startsWith('vieneu:')) {
      setVoiceId('vi-VN-NamMinhNeural');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ttsProvider, ttsVoice]);
  const [allowAiImages, setAllowAiImages] = useState(false);
  const [visualMixMode, setVisualMixMode] = useState<VisualMixMode>('auto-hybrid');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [previewingVoice, setPreviewingVoice] = useState(false);
  const [depthPreset, setDepthPreset] = useState<LectureDepthPreset>('balanced');
  const [targetDurationSec, setTargetDurationSec] = useState(225);
  const [assets, setAssets] = useState<IngestedAsset[]>([]);
  const [ingesting, setIngesting] = useState(false);
  const [creating, setCreating] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Multi-Chapter Textbook Series + Strict Source Grounding state (100% optional — zero interference with free-form prompting!)
  const [seriesList, setSeriesList] = useState<ClientTextbookSeries[]>([]);
  const [activeSeriesId, setActiveSeriesId] = useState<string | null>(null);
  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(null);
  const [episodeTitle, setEpisodeTitle] = useState('');
  const [groundingMode, setGroundingMode] = useState<'strict-source' | 'guided-expand'>('strict-source');
  const [seriesModalOpen, setSeriesModalOpen] = useState(false);
  const [uploadingSeries, setUploadingSeries] = useState(false);
  const [seriesToast, setSeriesToast] = useState<string | null>(null);

  const activeSeries = seriesList.find((s) => s.id === activeSeriesId) ?? null;
  const activeSection: TextbookSection | null = activeSeries
    ? activeSeries.chapters.flatMap((c) => c.sections).find((sec) => sec.id === selectedSectionId) ?? null
    : null;
  const hasTextDocsAttached = assets.some((a) => a.extractedText && a.extractedText.trim().length > 0);
  const isSourceGrounded = Boolean(activeSection || hasTextDocsAttached);

  // Load persisted TextbookSeries from DB/JSON on Home Hub mount
  const reloadSeriesList = async (selectId?: string | null) => {
    try {
      const res = await fetch('/api/series');
      if (!res.ok) return;
      const data = (await res.json()) as { series?: ClientTextbookSeries[] };
      const list = Array.isArray(data.series) ? data.series : [];
      setSeriesList(list);
      if (selectId) {
        const found = list.find((s) => s.id === selectId);
        if (found) {
          applySeriesSelection(found);
        }
      }
    } catch {
      // non-fatal
    }
  };

  const applySeriesSelection = (series: ClientTextbookSeries | null) => {
    if (!series) {
      setActiveSeriesId(null);
      setSelectedSectionId(null);
      setEpisodeTitle('');
      return;
    }
    setActiveSeriesId(series.id);
    const allSecs = series.chapters.flatMap((c) => c.sections);
    const nextSec = allSecs.find((s) => s.status === 'todo') ?? allSecs[0] ?? null;
    if (nextSec) {
      setSelectedSectionId(nextSec.id);
      setEpisodeTitle(nextSec.suggestedVideoTitle);
      setTargetDurationSec(nextSec.estimatedDurationSec);
    }
    // Inherit visual & voice consistency from Episode 1 automatically!
    const vd = series.visualDefaults;
    if (vd.aspectRatio) setAspectRatio(vd.aspectRatio);
    if (vd.themeId) {
      setThemeId(vd.themeId);
      setUserPickedTheme(false);
    } else {
      setUserPickedTheme(false);
    }
    if (vd.artStyleId) setArtStyleId(vd.artStyleId);
    if (vd.brandPaletteId) setBrandPaletteId(vd.brandPaletteId);
    if (vd.subtitlePreset) setSubtitlePreset(vd.subtitlePreset);
    if (vd.subtitleMode) setSubtitleMode(vd.subtitleMode);
    if (vd.voiceId) setVoiceId(vd.voiceId);
    if (series.domain && series.domain !== 'auto') setDomain(series.domain);
    setGroundingMode('strict-source');
  };

  useEffect(() => {
    void reloadSeriesList();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Popup HTML5 Video Player state (opens when clicking a Video Card; "Mở dựng" opens Studio Editor!)
  const [previewProject, setPreviewProject] = useState<LectureVideoProject | null>(null);
  const [previewHtml, setPreviewHtml] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [previewFullscreen, setPreviewFullscreen] = useState(false);
  const [shareCopiedToast, setShareCopiedToast] = useState<string | null>(null);
  const previewIframeRef = useRef<HTMLIFrameElement | null>(null);
  const shareToastTimerRef = useRef<number | null>(null);
  const htmlCacheRef = useRef<Map<string, string>>(new Map());
  const previewReqIdRef = useRef(0);

  const copyShareLinkForProject = async (proj: { id: string; title: string }) => {
    if (typeof window === 'undefined') return;
    const shareUrl = `${window.location.origin}/embed/${proj.id}`;
    let copied = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        copied = true;
      }
    } catch {
      copied = false;
    }
    if (!copied) {
      try {
        const ta = document.createElement('textarea');
        ta.value = shareUrl;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        copied = true;
      } catch {
        copied = false;
      }
    }

    // On touch mobile devices over HTTPS (e.g. Cloudflare Tunnel), offer native share sheet too
    const isCoarsePointer = Boolean(window.matchMedia?.('(pointer: coarse)').matches);
    if (isCoarsePointer && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: proj.title, url: shareUrl });
      } catch {
        // User cancelled native share sheet — clipboard link is still ready
      }
    }

    if (shareToastTimerRef.current) window.clearTimeout(shareToastTimerRef.current);
    setShareCopiedToast(copied ? 'Đã sao chép link chia sẻ!' : shareUrl);
    shareToastTimerRef.current = window.setTimeout(() => setShareCopiedToast(null), 2600);

    try {
      previewIframeRef.current?.contentWindow?.postMessage({ type: 'lms:share-copied' }, '*');
    } catch {
      // ignore
    }
  };

  const openHtmlPreviewModal = async (proj: LectureVideoProject) => {
    const reqId = ++previewReqIdRef.current;
    setPreviewProject(proj);
    setPreviewError(null);
    setPreviewFullscreen(false);

    const isProjectFullyDrawn = !proj.beats.some(
      (b) => b.visualMode === 'diagram-2d' || (b.visualMode === 'h5-scene' && !b.h5Html),
    );
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const shareUrl = origin ? `${origin}/embed/${proj.id}` : '';
    const cacheKey = `${proj.id}:${proj.updatedAt}:${origin}`;
    const cached = isProjectFullyDrawn ? htmlCacheRef.current.get(cacheKey) : undefined;
    if (cached) {
      setPreviewHtml(cached);
      setPreviewLoading(false);
      return;
    }

    setPreviewHtml(null);
    setPreviewLoading(true);
    try {
      const res = await fetch('/api/export-html', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectId: proj.id, shareUrl }),
      });
      if (!res.ok) {
        const errJson = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(errJson?.error || `Không tải được trình phát HTML5 (HTTP ${res.status})`);
      }
      const html = await res.text();
      if (isProjectFullyDrawn && !html.includes('CẢNH ĐANG CHỜ AI VẼ HOẠT HÌNH H5')) {
        htmlCacheRef.current.set(cacheKey, html);
      }
      if (previewReqIdRef.current === reqId) {
        setPreviewHtml(html);
      }
    } catch (err) {
      if (previewReqIdRef.current === reqId) {
        setPreviewError(err instanceof Error ? err.message : 'Lỗi tải video HTML5.');
      }
    } finally {
      if (previewReqIdRef.current === reqId) {
        setPreviewLoading(false);
      }
    }
  };

  const closeHtmlPreviewModal = () => {
    previewReqIdRef.current += 1;
    setPreviewProject(null);
    setPreviewHtml(null);
    setPreviewLoading(false);
    setPreviewError(null);
    setPreviewFullscreen(false);
    setShareCopiedToast(null);
  };

  useEffect(() => {
    if (!previewProject) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (previewFullscreen) {
          setPreviewFullscreen(false);
          try {
            previewIframeRef.current?.contentWindow?.postMessage({ type: 'lms:exit-fullscreen' }, '*');
          } catch {
            // ignore
          }
        } else {
          closeHtmlPreviewModal();
        }
      }
    };
    const onMsg = (e: MessageEvent) => {
      const data = e.data as { type?: string; active?: boolean } | null;
      if (!data || typeof data !== 'object') return;
      if (data.type === 'lms:share-link') {
        void copyShareLinkForProject(previewProject);
      } else if (data.type === 'lms:fullscreen') {
        setPreviewFullscreen(Boolean(data.active));
      }
    };
    document.addEventListener('keydown', onKey);
    window.addEventListener('message', onMsg);
    return () => {
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('message', onMsg);
    };
  }, [previewProject, previewFullscreen]);

  const effectiveDomain = domain === '__custom__' ? (customDomain.trim() || 'Đa lĩnh vực Tổng hợp') : domain;

  const handleAttachFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setIngesting(true);
    try {
      const next: IngestedAsset[] = [];
      const form = new FormData();
      let hasDocs = false;

      for (const file of Array.from(fileList)) {
        if (file.type.startsWith('image/') || /\.(png|jpe?g|webp)$/i.test(file.name)) {
          const comp = await compressImageInBrowser(file, 1024, 0.84);
          next.push({
            id: `img_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            name: file.name,
            kind: 'image',
            mimeType: 'image/jpeg',
            dataUrl: comp.dataUrl,
            width: comp.width,
            height: comp.height,
            sizeBytes: comp.sizeBytes,
            savedVisionPct: comp.savedVisionPct,
          });
        } else {
          form.append('files', file);
          hasDocs = true;
        }
      }

      if (hasDocs) {
        // First ask /api/series with autoOnly=1:
        // - If the uploaded PDF/DOCX is a multi-chapter textbook (>= 2 chapters / >= 10 pages), auto-create a TextbookSeries!
        // - If it is a short standalone file/slide, fall back cleanly to regular attached assets (still auto-locked to strict-source!).
        form.append('autoOnly', '1');
        if (effectiveDomain && effectiveDomain !== 'auto') form.append('domain', effectiveDomain);
        const seriesRes = await fetch('/api/series', { method: 'POST', body: form });
        const seriesData = (await seriesRes.json()) as {
          createdSeries?: boolean;
          series?: ClientTextbookSeries;
          assets?: IngestedAsset[];
        };
        if (seriesData.createdSeries && seriesData.series) {
          const created = seriesData.series;
          setSeriesList((prev) => [created, ...prev.filter((s) => s.id !== created.id)]);
          applySeriesSelection(created);
          setSeriesModalOpen(true);
          const totalSecs = created.chapters.reduce((n, c) => n + c.sections.length, 0);
          setSeriesToast(
            `Đã tự tách "${created.title}" thành ${created.chapters.length} chương · ${totalSecs} tập video (0 token) và khóa bám sát 100% tài liệu!`,
          );
        } else if (Array.isArray(seriesData.assets)) {
          next.push(...seriesData.assets);
          setGroundingMode('strict-source');
        }
      }
      if (next.length > 0) {
        setAssets((prev) => [...prev, ...next]);
      }
    } finally {
      setIngesting(false);
    }
  };

  const handleUploadNewSeries = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setUploadingSeries(true);
    setSeriesToast(null);
    try {
      const form = new FormData();
      for (const f of Array.from(fileList)) form.append('files', f);
      if (effectiveDomain && effectiveDomain !== 'auto') form.append('domain', effectiveDomain);
      const res = await fetch('/api/series', { method: 'POST', body: form });
      const data = (await res.json()) as { series?: ClientTextbookSeries; error?: string };
      if (data.series) {
        setSeriesList((prev) => [data.series!, ...prev.filter((s) => s.id !== data.series!.id)]);
        applySeriesSelection(data.series);
        const totalSecs = data.series.chapters.reduce((n, c) => n + c.sections.length, 0);
        setSeriesToast(`Đã tạo chuỗi "${data.series.title}" (${data.series.chapters.length} chương · ${totalSecs} tập).`);
      } else if (data.error) {
        setSeriesToast(data.error);
      }
    } finally {
      setUploadingSeries(false);
    }
  };

  const handleAppendFilesToSeries = async (seriesId: string, fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setUploadingSeries(true);
    setSeriesToast(null);
    try {
      const form = new FormData();
      form.append('seriesId', seriesId);
      for (const f of Array.from(fileList)) form.append('files', f);
      const res = await fetch('/api/series', { method: 'POST', body: form });
      const data = (await res.json()) as { series?: ClientTextbookSeries; error?: string };
      if (data.series) {
        setSeriesList((prev) => prev.map((s) => (s.id === data.series!.id ? data.series! : s)));
        applySeriesSelection(data.series);
        setSeriesToast(`Đã ghép thêm chương mới vào "${data.series.title}" — giữ nguyên mạch nhớ các tập trước!`);
      } else if (data.error) {
        setSeriesToast(data.error);
      }
    } finally {
      setUploadingSeries(false);
    }
  };

  const handleSplitSection = async (seriesId: string, sectionId: string) => {
    const res = await fetch(`/api/series/${encodeURIComponent(seriesId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'split', sectionId }),
    });
    const data = (await res.json()) as { series?: ClientTextbookSeries; error?: string };
    if (data.series) {
      setSeriesList((prev) => prev.map((s) => (s.id === data.series!.id ? data.series! : s)));
      const firstNew = data.series.chapters.flatMap((c) => c.sections).find((s) => s.status === 'todo');
      if (firstNew) {
        setSelectedSectionId(firstNew.id);
        setEpisodeTitle(firstNew.suggestedVideoTitle);
      }
      setSeriesToast('Đã tách đôi phần dài thành 2 tập video ngắn.');
    } else if (data.error) {
      setSeriesToast(data.error);
    }
  };

  const handleMergeSections = async (seriesId: string, sectionIds: string[]) => {
    const res = await fetch(`/api/series/${encodeURIComponent(seriesId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'merge', sectionIds }),
    });
    const data = (await res.json()) as { series?: ClientTextbookSeries; error?: string };
    if (data.series) {
      setSeriesList((prev) => prev.map((s) => (s.id === data.series!.id ? data.series! : s)));
      setSeriesToast(`Đã gộp ${sectionIds.length} mục thành 1 tập video liền mạch.`);
    } else if (data.error) {
      setSeriesToast(data.error);
    }
  };

  const handleReparseSeries = async (seriesId: string, mode: 'ai' | 'offline') => {
    const res = await fetch(`/api/series/${encodeURIComponent(seriesId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'reparse', mode }),
    });
    const data = (await res.json()) as { series?: ClientTextbookSeries; error?: string };
    if (!res.ok || data.error) {
      throw new Error(data.error || `Không phân tích lại được mục lục (HTTP ${res.status}).`);
    }
    if (data.series) {
      setSeriesList((prev) => prev.map((s) => (s.id === data.series!.id ? data.series! : s)));
      applySeriesSelection(data.series);
      const totalSecs = data.series.chapters.reduce((n, c) => n + c.sections.length, 0);
      setSeriesToast(
        mode === 'ai'
          ? `AI đã phân tích lại ngữ nghĩa toàn tài liệu thành ${data.series.chapters.length} chương · ${totalSecs} tập sạch đẹp!`
          : `Đã tách lại cục bộ (Offline) thành ${data.series.chapters.length} chương · ${totalSecs} tập.`,
      );
    }
  };

  const handleUpdateSection = async (
    seriesId: string,
    sectionId: string,
    patch: { title?: string; rawTextSlice?: string },
  ) => {
    const res = await fetch(`/api/series/${encodeURIComponent(seriesId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'update-section', sectionId, ...patch }),
    });
    const data = (await res.json()) as { series?: ClientTextbookSeries; error?: string };
    if (data.series) {
      setSeriesList((prev) => prev.map((s) => (s.id === data.series!.id ? data.series! : s)));
      setSeriesToast('Đã cập nhật tiêu đề và nội dung đoạn trích.');
    } else if (data.error) {
      setSeriesToast(data.error);
    }
  };

  const handleDeleteSection = async (seriesId: string, sectionId: string) => {
    const res = await fetch(`/api/series/${encodeURIComponent(seriesId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'delete-section', sectionId }),
    });
    const data = (await res.json()) as { series?: ClientTextbookSeries; error?: string };
    if (data.series) {
      setSeriesList((prev) => prev.map((s) => (s.id === data.series!.id ? data.series! : s)));
      applySeriesSelection(data.series);
      setSeriesToast('Đã xóa mục khỏi mục lục giáo trình.');
    } else if (data.error) {
      setSeriesToast(data.error);
    }
  };

  const handleDeleteSeries = async (seriesId: string) => {
    await fetch(`/api/series/${encodeURIComponent(seriesId)}`, { method: 'DELETE' });
    setSeriesList((prev) => prev.filter((s) => s.id !== seriesId));
    if (activeSeriesId === seriesId) {
      applySeriesSelection(null);
      setSeriesModalOpen(false);
    }
  };

  const handleRenameSeries = async (seriesId: string, newTitle: string, newShortCode: string) => {
    const res = await fetch(`/api/series/${encodeURIComponent(seriesId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'rename', title: newTitle, shortCode: newShortCode }),
    });
    const data = (await res.json()) as { series?: ClientTextbookSeries };
    if (data.series) {
      setSeriesList((prev) => prev.map((s) => (s.id === data.series!.id ? data.series! : s)));
      const updatedSec = data.series.chapters
        .flatMap((c) => c.sections)
        .find((s) => s.id === selectedSectionId);
      if (updatedSec) {
        setEpisodeTitle(updatedSec.suggestedVideoTitle);
      }
    }
  };

  const handleUpdateSeriesMemory = async (
    seriesId: string,
    toneNote: string,
    runningSchemas: string[],
  ) => {
    const res = await fetch(`/api/series/${encodeURIComponent(seriesId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'update-memory', toneNote, runningSchemas }),
    });
    const data = (await res.json()) as { series?: ClientTextbookSeries };
    if (data.series) {
      setSeriesList((prev) => prev.map((s) => (s.id === data.series!.id ? data.series! : s)));
      setSeriesToast('Đã lưu quy tắc vào Trí nhớ chung của cả môn học!');
    }
  };

  const handlePreviewVoice = async () => {
    setPreviewingVoice(true);
    try {
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'preview', voiceId }),
      });
      const data = (await res.json()) as { audioUrl?: string };
      if (data.audioUrl) {
        const audio = new Audio(data.audioUrl);
        await audio.play().catch(() => {});
      }
    } finally {
      setPreviewingVoice(false);
    }
  };

  const handleSubmit = async () => {
    let resolvedSection = activeSection;

    // If a series is open and the user typed a natural command like "Làm tiếp Chương 2 phần SELECT",
    // auto-resolve the exact matching section slice on the server (0 tokens)!
    if (activeSeries && prompt.trim().length >= 4 && !resolvedSection) {
      try {
        const matchRes = await fetch(`/api/series/${encodeURIComponent(activeSeries.id)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'match-prompt', prompt: prompt.trim() }),
        });
        const matchData = (await matchRes.json()) as { matchedSectionId?: string | null };
        if (matchData.matchedSectionId) {
          const found = activeSeries.chapters
            .flatMap((c) => c.sections)
            .find((s) => s.id === matchData.matchedSectionId);
          if (found) resolvedSection = found;
        }
      } catch {
        // non-fatal
      }
    }

    const effectivePrompt =
      prompt.trim() ||
      (resolvedSection
        ? `Giảng bài bám sát 100% nội dung mục ${resolvedSection.episodeCode} (${resolvedSection.title}, trang ${resolvedSection.pageStart}–${resolvedSection.pageEnd}) trong giáo trình "${activeSeries?.title}", minh họa trực quan dễ hiểu cho sinh viên.`
        : assets.length > 0
          ? `Phân tích trực quan chính xác nội dung trong học liệu & hình ảnh "${assets[0].name}", bám sát thuật ngữ và ví dụ gốc, vẽ minh họa H5 2D dễ hiểu.`
          : '');
    if (!effectivePrompt || creating) return;
    setCreating(true);
    try {
      await onQuickCreateAndGenerate({
        prompt: effectivePrompt,
        domain: effectiveDomain,
        aspectRatio,
        themeId,
        userPickedTheme,
        facultyId,
        artStyleId,
        brandPaletteId,
        subtitlePreset,
        subtitleMode,
        voiceId,
        targetDurationSec,
        depthPreset,
        assets,
        auto3dH5,
        allowAiImages,
        visualMixMode: !enableAiInfographic && visualMixMode === 'ai-infographic' ? 'auto-hybrid' : visualMixMode,
        groundingMode: resolvedSection || hasTextDocsAttached ? groundingMode : 'open-knowledge',
        seriesId: activeSeries && resolvedSection ? activeSeries.id : undefined,
        seriesSectionId: activeSeries && resolvedSection ? resolvedSection.id : undefined,
        episodeTitle: activeSeries && resolvedSection ? (episodeTitle.trim() || resolvedSection.suggestedVideoTitle) : undefined,
      });
      setPrompt('');
      setAssets([]);
      if (activeSeries) {
        void reloadSeriesList(activeSeries.id);
      }
    } finally {
      setCreating(false);
    }
  };

  // Hide any project that is actively generating (even across F5 page refreshes or second tabs!)
  // so half-built cards NEVER appear in "Kho Video Bài giảng Đã Soạn" until 100% of scenes are drawn!
  const isActivelyBuildingProject = (p: LectureVideoProject): boolean => {
    if (creatingProjectId && p.id === creatingProjectId) return true;
    const hasPendingBeats = p.beats.some(
      (b) => b.visualMode === 'diagram-2d' || (b.visualMode === 'h5-scene' && !b.h5Html),
    );
    if (!hasPendingBeats) return false;
    const updatedMs = Date.parse(p.updatedAt || '');
    return Number.isFinite(updatedMs) && Date.now() - updatedMs < 4 * 60 * 1000;
  };

  const backgroundBuildingProjects = projects.filter(
    (p) => p.id !== creatingProjectId && isActivelyBuildingProject(p),
  );
  const completedProjects = projects.filter((p) => !isActivelyBuildingProject(p));

  useEffect(() => {
    if (backgroundBuildingProjects.length === 0 || !onRefreshProjects) return;
    const timer = window.setInterval(() => {
      onRefreshProjects();
    }, 4000);
    return () => window.clearInterval(timer);
  }, [backgroundBuildingProjects.length, onRefreshProjects]);

  const filteredProjects = completedProjects.filter((p) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      p.title.toLowerCase().includes(q) ||
      p.domain.toLowerCase().includes(q) ||
      p.prompt.toLowerCase().includes(q)
    );
  });

  const activeVoiceSpec = getVoiceOption(voiceId);
  const activeVoiceShort =
    activeVoiceSpec.engine === 'local-vieneu'
      ? `VieNeu ${activeVoiceSpec.vieneuVoice || 'Hải Đăng'}`
      : activeVoiceSpec.labelVi
          .split('(')[0]
          .replace(/^[^—–-]+[—–-]\s*/, '')
          .trim();
  const activeDomainShort =
    domain === 'auto'
      ? ''
      : domain === '__custom__'
        ? customDomain.trim()
        : resolveDomainPack(domain).shortLabelVi;
  const attachedDocChars = assets.reduce((sum, a) => sum + (a.extractedText?.length ?? 0), 0);
  const attachedImageCount = assets.filter((a) => a.kind === 'image').length;

  return (
    <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-8 flex flex-col gap-9">
      {/* TOP HERO COMPOSER — Ultra-Clean Minimalist Prompt Box (Synthesia-inspired) */}
      <section className="max-w-2xl w-full mx-auto flex flex-col items-center">
        <h1
          className="text-2xl sm:text-[32px] font-extrabold text-center tracking-tight leading-tight"
          style={{ color: 'var(--ink-primary)' }}
        >
          Bạn muốn tạo video bài giảng về gì?
        </h1>
        <p className="text-xs sm:text-sm text-center mt-2 max-w-lg" style={{ color: 'var(--ink-muted)' }}>
          Gõ tự do bất kỳ chủ đề/mô phỏng nào, hoặc đính kèm Giáo trình/Slide để tự tách nhiều tập và khóa bám sát 100% tài liệu.
        </p>

        {/* Minimalist Prompt Composer Card */}
        <div
          className="w-full mt-6 rounded-3xl border transition-shadow focus-within:shadow-lg"
          style={{
            background: 'var(--bg-surface)',
            borderColor: showAdvanced || activeSection ? 'var(--accent)' : 'var(--border-strong)',
            boxShadow: 'var(--shadow-md)',
          }}
        >
          {/* Context Chips Bar (ONLY shown when a Textbook Section or Text Document is attached — 100% invisible for free-form prompting!) */}
          {isSourceGrounded && (
            <div
              className="px-4 pt-3 pb-2 border-b flex flex-col gap-2"
              style={{ borderColor: 'var(--border-subtle)', background: 'var(--bg-elevated)', borderTopLeftRadius: '1.5rem', borderTopRightRadius: '1.5rem' }}
            >
              <div className="flex flex-wrap items-center gap-1.5">
                {activeSeries && activeSection && (
                  <button
                    type="button"
                    onClick={() => setSeriesModalOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold transition-opacity hover:opacity-85"
                    style={{
                      background: 'var(--accent-soft)',
                      borderColor: 'var(--accent)',
                      color: 'var(--accent)',
                    }}
                    title="Bấm để mở hộp quản lý mục lục giáo trình rộng rãi và chọn tập khác"
                  >
                    <BookOpen className="w-3 h-3 shrink-0" />
                    <span>
                      {activeSection.episodeCode} · {activeSection.title.slice(0, 34)}
                      {activeSection.title.length > 34 ? '…' : ''} (tr. {activeSection.pageStart}
                      {activeSection.pageEnd !== activeSection.pageStart ? `–${activeSection.pageEnd}` : ''})
                    </span>
                  </button>
                )}

                {/* Auto-Locked Strict Source Grounding Toggle Pill */}
                <button
                  type="button"
                  onClick={() =>
                    setGroundingMode((m) => (m === 'strict-source' ? 'guided-expand' : 'strict-source'))
                  }
                  className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold transition-colors"
                  style={
                    groundingMode === 'strict-source'
                      ? {
                          background: 'rgba(5, 150, 105, 0.12)',
                          borderColor: '#059669',
                          color: '#059669',
                        }
                      : {
                          background: 'var(--teal-soft)',
                          borderColor: 'var(--teal)',
                          color: 'var(--teal)',
                        }
                  }
                  title={
                    groundingMode === 'strict-source'
                      ? 'Đang KHÓA bám sát 100% định nghĩa, bảng ví dụ & cú pháp trong tài liệu (chống AI bịa sai ý). Bấm để cho phép thêm 1 ví dụ liên hệ.'
                      : 'Giữ nguyên lý thuyết trong sách + cho phép thêm ví dụ liên hệ đời thực. Bấm để quay về Khóa 100% tài liệu.'
                  }
                >
                  <Lock className="w-3 h-3 shrink-0" />
                  <span>
                    {groundingMode === 'strict-source'
                      ? 'Bám sát 100% tài liệu'
                      : 'Bám sát + Ví dụ liên hệ'}
                  </span>
                </button>

                {/* Cross-Episode Memory Indicator Pill */}
                {activeSeries && activeSeries.memory.completedEpisodes.length > 0 && (
                  <span
                    className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold"
                    style={{
                      background: 'var(--bg-surface)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--ink-secondary)',
                    }}
                    title={`AI đang nhớ mạch từ: ${activeSeries.memory.completedEpisodes
                      .slice(-4)
                      .map((e) => `${e.episodeCode} (${e.coveredConcepts.slice(0, 2).join(', ')})`)
                      .join(' → ')}`}
                  >
                    <Brain className="w-3 h-3 shrink-0" style={{ color: 'var(--teal)' }} />
                    <span>Nhớ mạch {activeSeries.memory.completedEpisodes.length} tập trước</span>
                  </span>
                )}
              </div>

              {/* Editable Consistent Series Episode Title */}
              {activeSeries && activeSection && (
                <div className="flex items-center gap-2">
                  <span className="text-[10.5px] font-bold shrink-0" style={{ color: 'var(--ink-muted)' }}>
                    Tiêu đề tập:
                  </span>
                  <input
                    type="text"
                    value={episodeTitle}
                    onChange={(e) => setEpisodeTitle(e.target.value)}
                    className="flex-1 min-w-0 rounded-lg border px-2.5 py-1 text-xs font-semibold outline-none"
                    style={{
                      background: 'var(--bg-surface)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--ink-primary)',
                    }}
                    placeholder="Tiêu đề video chuẩn chuỗi..."
                  />
                </div>
              )}
            </div>
          )}

          <div className="px-5 pt-4 pb-2">
            <textarea
              ref={promptTextareaRef}
              rows={activeSection ? 2 : 3}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                  e.preventDefault();
                  void handleSubmit();
                }
              }}
              placeholder={
                activeSection
                  ? `Ghi chú thêm cho tập ${activeSection.episodeCode} (không bắt buộc — VD: giảng chậm phần ví dụ cho SV năm 2, hoặc bấm Tạo Video ngay)...`
                  : 'Mô tả chủ đề hoặc mô phỏng bạn muốn giải thích (VD: Mô phỏng Deadlock trong SQL, hoặc đính kèm PDF giáo trình để tự tách chương)...'
              }
              className="w-full bg-transparent text-[15px] leading-relaxed outline-none resize-none"
              style={{ color: 'var(--ink-primary)' }}
            />

            {/* Attached Files Chips (only shown when files attached) */}
            {assets.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-2">
                {assets.map((a) => (
                  <span
                    key={a.id}
                    className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium"
                    style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                  >
                    {a.kind === 'image' && a.dataUrl ? (
                      <img src={a.dataUrl} alt={a.name} className="w-4 h-4 rounded-full object-cover" />
                    ) : (
                      <FileText className="w-3.5 h-3.5" style={{ color: 'var(--teal)' }} />
                    )}
                    <span className="max-w-[150px] truncate">{a.name}</span>
                    {a.compressionStats && (
                      <span
                        className="text-[9.5px] font-bold px-1.5 py-0.5 rounded-full"
                        style={{ background: 'var(--teal-soft)', color: 'var(--teal)' }}
                        title={`Đã bóc cục bộ 0 token • Lọc rác -${a.compressionStats.savedPct}% ký tự • Trích ${a.compressionStats.extractedImages} hình sạch`}
                      >
                        0 tok{a.compressionStats.savedPct > 0 ? ` · -${a.compressionStats.savedPct}%` : ''}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => setAssets((prev) => prev.filter((x) => x.id !== a.id))}
                      className="hover:opacity-75"
                      style={{ color: 'var(--ink-muted)' }}
                      aria-label={`Gỡ ${a.name}`}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Clean Minimalist Action Bar — Strictly ONE single horizontal row on BOTH Mobile & Desktop! */}
          <div
            className="flex flex-nowrap items-center justify-between gap-1.5 sm:gap-2 px-2.5 sm:px-4 py-2 sm:py-3 border-t"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <div className="flex flex-nowrap items-center gap-1 sm:gap-1.5 min-w-0 flex-1">
              {/* Attach File Icon Pill */}
              <label
                className="inline-flex items-center gap-1.5 rounded-full border px-2 sm:px-3 py-1.5 text-xs font-semibold cursor-pointer transition-colors hover:opacity-90 shrink-0"
                style={{
                  background: 'var(--bg-elevated)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--ink-primary)',
                }}
                title="Đính kèm Ảnh, Slide PPTX, PDF hoặc Word"
              >
                <input
                  type="file"
                  multiple
                  accept="image/*,.pdf,.pptx,.docx,.txt,.md"
                  className="hidden"
                  onChange={(e) => {
                    void handleAttachFiles(e.target.files);
                    e.target.value = '';
                  }}
                />
                {ingesting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Paperclip className="w-3.5 h-3.5" style={{ color: 'var(--ink-secondary)' }} />
                )}
                <span className="hidden sm:inline">Đính kèm</span>
              </label>

              {/* 1-Click Pedagogical Depth & Duration Selector Pill (includes custom duration slider!) */}
              <DurationDepthDropdown
                variant="pill"
                allowCustomSlider
                depthPreset={depthPreset}
                targetDurationSec={targetDurationSec}
                providerId={providerId}
                docChars={attachedDocChars}
                imageCount={attachedImageCount}
                onChange={(next) => {
                  setDepthPreset(next.depthPreset);
                  setTargetDurationSec(next.targetDurationSec);
                }}
              />

              {/* Compact Settings Pill with Live Theme Color Dot */}
              <button
                type="button"
                onClick={() => setShowAdvanced((v) => !v)}
                className="inline-flex items-center gap-1 sm:gap-1.5 rounded-full border px-2 sm:px-2.5 py-1.5 text-xs font-medium transition-colors shrink-0"
                style={{
                  background: showAdvanced ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                  borderColor: showAdvanced ? 'var(--accent)' : 'var(--border-subtle)',
                  color: showAdvanced ? 'var(--accent)' : 'var(--ink-secondary)',
                }}
                title="Cài đặt màu nền, khung hình 16:9/9:16, giọng đọc, phụ đề và chế độ đồ họa"
                aria-label="Cài đặt video"
                aria-expanded={showAdvanced}
              >
                <Settings2 className="w-3.5 h-3.5 shrink-0" />
                <span
                  className="w-2.5 h-2.5 rounded-full border shrink-0"
                  style={{
                    background: getVideoTheme(themeId).bgTop,
                    borderColor: getVideoTheme(themeId).accent,
                  }}
                />
                <span className="truncate text-[11px] font-semibold hidden sm:inline">
                  {aspectRatio} · {activeVoiceShort}
                </span>
              </button>
            </div>

            {/* Clean Primary CTA Button (always inline on the right even on 360px-390px mobile!) */}
            <button
              type="button"
              onClick={() => void handleSubmit()}
              disabled={creating || (!prompt.trim() && assets.length === 0 && !activeSection)}
              className="inline-flex items-center gap-1 sm:gap-1.5 rounded-full px-3 sm:px-5 py-1.5 sm:py-2 text-[11.5px] sm:text-xs font-bold text-white shrink-0 transition-opacity disabled:opacity-45"
              style={{ background: 'var(--accent)' }}
            >
              {creating ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" /> Đang tạo...
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5" />{' '}
                  {activeSection ? `Tạo ${activeSection.episodeCode}` : 'Tạo Video'}
                </>
              )}
            </button>
          </div>

          {/* Ultra-Compact 3-Row Settings Drawer (All full capabilities, single-row mobile controls!) */}
          {showAdvanced && (
            <div
              className="px-2.5 sm:px-4 py-2.5 sm:py-3 border-t rounded-b-3xl flex flex-col gap-2"
              style={{
                background: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              {/* Row 1: Appearance (7 Backgrounds + 12 Palettes) + Subtitle Style + 16:9/9:16 + Close (1 single row on Mobile & Desktop!) */}
              <StylePalettePicker
                compact
                themeId={themeId}
                artStyleId={artStyleId}
                brandPaletteId={brandPaletteId}
                subtitlePreset={subtitlePreset}
                enableAiInfographic={enableAiInfographic}
                onSelectThemeId={(id) => {
                  setThemeId(id);
                  setUserPickedTheme(true);
                }}
                onSelectArtStyle={(stId) => {
                  setArtStyleId(stId);
                  setThemeId(getVisualArtStyle(stId).defaultThemeId);
                  setUserPickedTheme(true);
                }}
                onSelectBrandPalette={setBrandPaletteId}
                onSelectSubtitlePreset={setSubtitlePreset}
                extraRightSlot={
                  <>
                    <div
                      className="inline-flex items-center rounded-lg border p-0.5 shrink-0"
                      style={{ borderColor: 'var(--border-strong)', background: 'var(--bg-surface)' }}
                      role="group"
                      aria-label="Tỷ lệ khung hình"
                    >
                      {(['16:9', '9:16'] as AspectRatio[]).map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => setAspectRatio(r)}
                          className="px-1.5 sm:px-2 py-0.5 rounded-md text-[10.5px] sm:text-[11px] font-bold transition-colors"
                          style={{
                            background: aspectRatio === r ? 'var(--accent)' : 'transparent',
                            color: aspectRatio === r ? '#FFFFFF' : 'var(--ink-secondary)',
                          }}
                          title={r === '16:9' ? 'Khung ngang 16:9 (Máy tính / Máy chiếu)' : 'Khung dọc 9:16 (Điện thoại / Reels / Shorts)'}
                        >
                          {r}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowAdvanced(false)}
                      className="inline-flex items-center justify-center text-[11px] font-semibold p-1 sm:px-2.5 sm:py-1 rounded-lg border transition hover:opacity-85 shrink-0"
                      style={{
                        background: 'var(--bg-surface)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--ink-secondary)',
                      }}
                      aria-label="Đóng cài đặt video"
                      title="Đóng cài đặt video"
                    >
                      <X className="w-3.5 h-3.5 sm:hidden" />
                      <span className="hidden sm:inline">Xong</span>
                    </button>
                  </>
                }
              />

              {/* Row 2: AI Voice (+ Preview) & Subtitle Language — Strictly ONE single line on BOTH Mobile & Desktop! */}
              <div
                className="flex flex-nowrap items-center justify-between gap-1.5 sm:gap-2 pt-2 border-t min-w-0"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <div className="flex flex-nowrap items-center gap-1 sm:gap-1.5 min-w-0 flex-1 sm:flex-initial">
                  <span className="text-[11px] font-semibold shrink-0 hidden sm:inline" style={{ color: 'var(--ink-muted)' }}>
                    Giọng:
                  </span>
                  <select
                    value={voiceId}
                    onChange={(e) => setVoiceId(e.target.value as VoiceId)}
                    aria-label="Giọng đọc"
                    className="min-w-0 flex-1 sm:flex-initial sm:w-[162px] rounded-lg border px-2 py-1 text-[11.5px] font-medium outline-none truncate"
                    style={{
                      background: 'var(--bg-surface)',
                      borderColor: activeVoiceSpec.engine === 'local-vieneu' ? 'var(--teal)' : 'var(--border-subtle)',
                      color: 'var(--ink-primary)',
                    }}
                  >
                    <optgroup label="Microsoft Edge Neural (Online · 0đ)">
                      {VOICE_OPTIONS.filter((v) => v.engine !== 'local-vieneu').map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.labelVi.split('(')[0].trim()}
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label="VieNeu-TTS Cục bộ (48kHz · Offline 0đ)">
                      {VOICE_OPTIONS.filter((v) => v.engine === 'local-vieneu').map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.labelVi.replace(' · Offline 48kHz', '').replace(' · Offline', '')}
                        </option>
                      ))}
                    </optgroup>
                  </select>
                  <button
                    type="button"
                    onClick={() => void handlePreviewVoice()}
                    disabled={previewingVoice}
                    className="rounded-lg border p-1 shrink-0 transition hover:opacity-85"
                    style={{
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--teal)',
                      background: 'var(--bg-surface)',
                    }}
                    title="Nghe thử giọng đọc"
                    aria-label="Nghe thử giọng đọc"
                  >
                    {previewingVoice ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Volume2 className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>

                {/* Mobile (<640px): Compact inline subtitle language select so Voice + Subtitle stay on 1 single row */}
                <label
                  className="sm:hidden inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold shrink-0"
                  style={{
                    background: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--ink-primary)',
                  }}
                >
                  <Languages className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--teal)' }} />
                  <select
                    value={subtitleMode}
                    onChange={(e) => setSubtitleMode(e.target.value as SubtitleLanguageMode)}
                    aria-label="Ngôn ngữ phụ đề"
                    className="bg-transparent text-[11px] font-semibold outline-none"
                    style={{ color: 'var(--ink-primary)' }}
                  >
                    {SUBTITLE_LANGUAGE_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        Phụ đề: {opt.shortLabel}
                      </option>
                    ))}
                  </select>
                </label>

                {/* Desktop (>=640px): 1-click segmented language pills */}
                <div className="hidden sm:flex flex-nowrap items-center gap-1.5 shrink-0">
                  <span className="text-[11px] font-semibold inline-flex items-center gap-1 shrink-0" style={{ color: 'var(--ink-muted)' }}>
                    <Languages className="w-3.5 h-3.5" />
                    <span>Phụ đề:</span>
                  </span>
                  <div
                    className="inline-flex flex-nowrap rounded-lg border p-0.5 gap-0.5"
                    style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
                  >
                    {SUBTITLE_LANGUAGE_OPTIONS.map((opt) => {
                      const active = subtitleMode === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setSubtitleMode(opt.id)}
                          className="rounded-md px-1.5 py-0.5 text-[10.5px] font-semibold transition-colors shrink-0"
                          style={{
                            background: active ? 'var(--teal)' : 'transparent',
                            color: active ? '#FFFFFF' : 'var(--ink-secondary)',
                          }}
                          title={opt.labelVi}
                        >
                          {opt.shortLabel}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Row 3: Visual Mode Pill + Generation Options on one compact bottom line */}
              <div
                className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <div className="flex flex-nowrap items-center gap-1.5 w-full sm:w-auto justify-between sm:justify-start">
                  <span className="text-[11px] font-semibold shrink-0" style={{ color: 'var(--ink-muted)' }}>
                    Đồ họa:
                  </span>
                  <div
                    className="inline-flex flex-nowrap rounded-lg border p-0.5 gap-0.5"
                    style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
                    role="group"
                    aria-label="Phong cách hình ảnh"
                  >
                    {(
                      [
                        {
                          id: 'auto-hybrid' as const,
                          label: 'Tự động',
                          mobileLabel: 'Tự động',
                          tip: 'Ưu tiên 100% hoạt hình & mô phỏng H5 sống động; tự kết hợp biểu đồ/ảnh gốc khi giáo viên tải tệp đính kèm',
                        },
                        {
                          id: 'pure-h5' as const,
                          label: '100% Mô phỏng H5',
                          mobileLabel: 'Thuần H5',
                          tip: '100% hoạt hình mô phỏng tương tác SVG/3D/GSAP (không chèn ảnh Internet)',
                        },
                        {
                          id: 'photo-canva' as const,
                          label: 'Ảnh thật + Canva',
                          mobileLabel: 'Ảnh + Canva',
                          tip: 'Ưu tiên Ảnh thật Wikimedia/Openverse (0đ) + thẻ Canva 3 ý để tiết kiệm token',
                        },
                      ]
                    ).map((opt) => {
                      const active = visualMixMode === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setVisualMixMode(opt.id)}
                          title={opt.tip}
                          className="rounded-md px-2 py-0.5 text-[10.5px] sm:text-[11px] font-semibold transition-colors shrink-0"
                          style={{
                            background: active ? 'var(--accent)' : 'transparent',
                            color: active ? '#FFFFFF' : 'var(--ink-secondary)',
                          }}
                        >
                          <span className="sm:hidden">{opt.mobileLabel}</span>
                          <span className="hidden sm:inline">{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div
                  className="flex flex-wrap items-center gap-x-3.5 gap-y-1 text-[11.5px]"
                  style={{ color: 'var(--ink-secondary)' }}
                >
                  <label
                    className="inline-flex items-center gap-1.5 cursor-pointer select-none"
                    title="Dừng lại để bạn xem & sửa lời thuyết minh trước khi AI vẽ hoạt hình H5"
                  >
                    <input
                      type="checkbox"
                      checked={!auto3dH5}
                      onChange={(e) => setAuto3dH5(!e.target.checked)}
                      className="accent-teal-700 rounded"
                    />
                    Duyệt kịch bản trước
                  </label>

                  {auto3dH5 && (
                    <label
                      className="inline-flex items-center gap-1.5 cursor-pointer select-none"
                      title="Cho phép AI sinh thêm ảnh minh họa ý tưởng khi cần"
                    >
                      <input
                        type="checkbox"
                        checked={allowAiImages}
                        onChange={(e) => setAllowAiImages(e.target.checked)}
                        className="accent-teal-700 rounded"
                      />
                      Thêm ảnh AI
                    </label>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Subtle status notice when a multi-chapter textbook is auto-parsed or updated */}
        {seriesToast && (
          <div
            className="w-full mt-2.5 flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-xs font-medium"
            style={{
              background: 'rgba(5, 150, 105, 0.08)',
              borderColor: 'rgba(5, 150, 105, 0.35)',
              color: '#047857',
            }}
          >
            <span>{seriesToast}</span>
            <button
              type="button"
              onClick={() => setSeriesToast(null)}
              className="opacity-70 hover:opacity-100 shrink-0"
              aria-label="Đóng thông báo"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Compact 1-Line Series Strip + Spacious 2-Column Textbook Manager Modal */}
        {!creating && (
          <TextbookSeriesDrawer
            seriesList={seriesList}
            activeSeries={activeSeries}
            selectedSectionId={selectedSectionId}
            modalOpen={seriesModalOpen}
            uploadingSeries={uploadingSeries}
            onSetModalOpen={setSeriesModalOpen}
            onSelectSeries={(sid, shouldOpenModal) => {
              if (!sid) {
                applySeriesSelection(null);
                setSeriesModalOpen(false);
                return;
              }
              const target = seriesList.find((s) => s.id === sid) ?? null;
              applySeriesSelection(target);
              if (shouldOpenModal) setSeriesModalOpen(true);
            }}
            onSelectSection={(sec, closeModal) => {
              setSelectedSectionId(sec.id);
              setEpisodeTitle(sec.suggestedVideoTitle);
              setTargetDurationSec(sec.estimatedDurationSec);
              setGroundingMode('strict-source');
              if (closeModal) setSeriesModalOpen(false);
            }}
            onUploadNewSeries={handleUploadNewSeries}
            onAppendFilesToSeries={handleAppendFilesToSeries}
            onSplitSection={handleSplitSection}
            onMergeSections={handleMergeSections}
            onReparseSeries={handleReparseSeries}
            onUpdateSection={handleUpdateSection}
            onDeleteSection={handleDeleteSection}
            onRenameSeries={handleRenameSeries}
            onUpdateSeriesMemory={handleUpdateSeriesMemory}
            onDeleteSeries={handleDeleteSeries}
            onOpenProject={(pid) => onOpenProject(pid, 1)}
          />
        )}

        {/* 6 Multi-Discipline Pedagogical Prompt Templates + Personal Saved Templates (NEVER overwrites chosen background color!) */}
        {!creating && (
          <div className="w-full mt-3 flex flex-col items-center gap-2">
            <div className="w-full flex flex-wrap items-center justify-center gap-1.5">
              <span className="text-[11px] font-semibold mr-0.5" style={{ color: 'var(--ink-muted)' }}>
                Mẫu Prompt đa ngành:
              </span>
              {MULTIDISCIPLINE_PROMPT_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => applyPromptTemplateText(tpl.template)}
                  title={tpl.hintVi}
                  className="rounded-full border px-2.5 py-1 text-[11px] font-semibold transition hover:shadow-sm"
                  style={{
                    background: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--ink-primary)',
                  }}
                >
                  {tpl.label}
                </button>
              ))}

              {savedTemplates.map((st) => (
                <span
                  key={st.id}
                  className="inline-flex items-center rounded-full border text-[11px] font-semibold overflow-hidden"
                  style={{
                    background: 'rgba(14,165,233,0.10)',
                    borderColor: 'var(--accent)',
                    color: 'var(--ink-primary)',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => applyPromptTemplateText(st.prompt)}
                    title={st.prompt}
                    className="inline-flex items-center gap-1 pl-2.5 pr-1.5 py-1 hover:opacity-80"
                  >
                    <Bookmark className="w-2.5 h-2.5 shrink-0" style={{ color: 'var(--accent)' }} />
                    <span>{st.label}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteSavedTemplate(st.id)}
                    title="Xóa mẫu đã lưu này"
                    aria-label={`Xóa mẫu ${st.label}`}
                    className="pr-2 pl-0.5 py-1 hover:opacity-75"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    <X className="w-2.5 h-2.5" />
                  </button>
                </span>
              ))}

              {prompt.trim().length >= 8 && !savingTemplateOpen && (
                <button
                  type="button"
                  onClick={() => setSavingTemplateOpen(true)}
                  className="inline-flex items-center gap-1 rounded-full border border-dashed px-2.5 py-1 text-[11px] font-semibold transition"
                  style={{
                    borderColor: 'var(--accent)',
                    color: 'var(--accent)',
                    background: 'var(--bg-surface)',
                  }}
                  title="Lưu khung Prompt đang gõ để dùng lại cho các bài/chương tiếp theo"
                >
                  <Plus className="w-3 h-3" />
                  Lưu mẫu của tôi
                </button>
              )}
            </div>

            {savingTemplateOpen && (
              <div
                className="inline-flex flex-wrap items-center gap-1.5 rounded-2xl border px-3 py-1.5 shadow-sm"
                style={{ background: 'var(--bg-surface)', borderColor: 'var(--accent)' }}
              >
                <Bookmark className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
                <input
                  type="text"
                  value={newTemplateName}
                  onChange={(e) => setNewTemplateName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleSaveCurrentPromptTemplate();
                    } else if (e.key === 'Escape') {
                      setSavingTemplateOpen(false);
                    }
                  }}
                  placeholder="Đặt tên mẫu (VD: Giảng chậm + Ví dụ thực tế)..."
                  className="bg-transparent text-xs outline-none w-56"
                  style={{ color: 'var(--ink-primary)' }}
                  autoFocus
                />
                <button
                  type="button"
                  onClick={handleSaveCurrentPromptTemplate}
                  disabled={!newTemplateName.trim()}
                  className="rounded-full px-2.5 py-0.5 text-[11px] font-bold text-white disabled:opacity-45"
                  style={{ background: 'var(--accent)' }}
                >
                  Lưu
                </button>
                <button
                  type="button"
                  onClick={() => setSavingTemplateOpen(false)}
                  className="rounded-full px-2 py-0.5 text-[11px] font-semibold"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  Hủy
                </button>
              </div>
            )}
          </div>
        )}

        {/* Clean Minimalist Live Pipeline Card */}
        {creating && (
          <div className="w-full mt-3.5">
            <GenerationPipelineStage
              active={creating}
              mode={auto3dH5 ? 'full-3d-video' : 'storyboard'}
              topic={prompt.trim() || assets[0]?.name || 'Phân tích ảnh & mô phỏng 3D'}
              domain={domain}
              modelName={modelName}
              themeId={themeId}
              bilingual={subtitleMode !== 'vi'}
              liveProgress={liveProgress}
            />
          </div>
        )}
        {!creating && backgroundBuildingProjects.length > 0 && (
          <div
            className="w-full mt-3.5 rounded-2xl border px-4 py-2.5 flex items-center justify-between gap-3 text-xs font-medium"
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
                    (b) => b.visualMode === 'title-card' || b.visualMode === 'image-focus' || Boolean(b.h5Html),
                  ).length
                }
                /{backgroundBuildingProjects[0].beats.length} cảnh) — sẽ tự hiện dưới Kho Video ngay khi đủ 100%...
              </span>
            </span>
          </div>
        )}
      </section>

      {/* BOTTOM SECTION — TEACHER'S CREATED VIDEO LIBRARY */}
      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-3" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="flex items-center gap-2">
            <Film className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            <h2 className="text-sm font-bold" style={{ color: 'var(--ink-primary)' }}>
              Kho Video Bài giảng Đã Soạn ({completedProjects.length})
            </h2>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2" style={{ color: 'var(--ink-muted)' }} />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm video theo tên, môn học..."
              className="w-full rounded-lg border pl-8 pr-3 py-1.5 text-xs"
              style={{
                background: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--ink-primary)',
              }}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredProjects.map((proj) => {
            const theme = getVideoTheme(proj.themeId);
            const voice = getVoiceOption(proj.voiceId);
            const mp3Count = proj.beats.filter((b) => Boolean(b.audioUrl)).length;
            const hasEn = proj.beats.some((b) => Boolean(b.narrationEn));

            return (
              <div
                key={proj.id}
                onClick={() => void openHtmlPreviewModal(proj)}
                className="rounded-2xl border overflow-hidden flex flex-col transition-all hover:shadow-lg cursor-pointer group"
                style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
                title="Nhấn để xem nhanh Video bài giảng dạng HTML5"
              >
                {/* Live YouTube-Style Real Frame Thumbnail -> Card click opens HTML5 Video Popup */}
                <VideoCardThumbnail
                  project={proj}
                  onClick={() => {}}
                />

                {/* YouTube-Style Video Info Footer */}
                <div className="p-3.5 flex flex-col gap-2.5 flex-1">
                  <div className="flex items-start gap-2.5">
                    {/* Channel / Theme Avatar Dot */}
                    <div
                      className="w-8 h-8 rounded-full shrink-0 flex items-center justify-center text-[11px] font-extrabold border mt-0.5"
                      style={{
                        background: theme.bgMid,
                        borderColor: theme.accent,
                        color: theme.inkPrimary,
                      }}
                      title={proj.domain}
                    >
                      {proj.domain.slice(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3
                        className="text-sm font-bold line-clamp-2 leading-snug group-hover:underline"
                        style={{ color: 'var(--ink-primary)' }}
                      >
                        {proj.title}
                      </h3>
                      <div className="text-[11px] mt-0.5 truncate" style={{ color: 'var(--ink-muted)' }}>
                        {proj.domain} • {proj.beats.length} cảnh • {voice.gender === 'female' ? 'Giọng Nữ' : 'Giọng Nam'}
                      </div>
                    </div>
                  </div>

                  {/* Compact Status Chips */}
                  <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-semibold">
                    <span
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full"
                      style={{ background: 'var(--teal-soft)', color: 'var(--teal)' }}
                    >
                      <Volume2 className="w-3 h-3" /> {mp3Count}/{proj.beats.length} MP3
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

                  <div className="flex items-center justify-between gap-2 pt-2.5 mt-auto border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenProject(proj.id, 2);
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
                          onOpenProject(proj.id, 3);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold"
                        style={{ borderColor: 'var(--teal)', color: 'var(--teal)', background: 'var(--teal-soft)' }}
                      >
                        Xuất MP4
                      </button>
                    </div>
                    {projects.length > 1 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteProject(proj.id);
                        }}
                        className="p-1.5 rounded-lg border"
                        style={{ borderColor: 'var(--border-subtle)', color: 'var(--ink-muted)' }}
                        aria-label={`Xóa ${proj.title}`}
                        title="Xóa dự án"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        {!creating && backgroundBuildingProjects.length > 0 && (
          <div
            className="w-full mt-3.5 rounded-2xl border px-4 py-2.5 flex items-center justify-between gap-3 text-xs font-medium"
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
                    (b) => b.visualMode === 'title-card' || b.visualMode === 'image-focus' || Boolean(b.h5Html),
                  ).length
                }
                /{backgroundBuildingProjects[0].beats.length} cảnh) — sẽ tự hiện dưới Kho Video ngay khi đủ 100%...
              </span>
            </span>
          </div>
        )}
      </section>

      {/* POPUP HTML5 VIDEO PLAYER MODAL — Centered Bottom Close + Share Link + True Edge-to-Edge Mobile Fullscreen */}
      {previewProject && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Xem bài giảng HTML5: ${previewProject.title}`}
          onClick={() => {
            if (!previewFullscreen) closeHtmlPreviewModal();
          }}
          className={
            previewFullscreen
              ? 'fixed inset-0 z-50 flex flex-col items-center justify-center p-0 bg-black'
              : 'fixed inset-0 z-50 flex flex-col items-center justify-center p-2 sm:p-5 gap-2.5 sm:gap-3 bg-slate-950/88 backdrop-blur-md'
          }
        >
          {/* Floating Share Copied Toast */}
          {shareCopiedToast && (
            <div
              role="status"
              onClick={(e) => e.stopPropagation()}
              className="fixed top-4 left-1/2 -translate-x-1/2 z-[60] inline-flex items-center gap-2 rounded-full bg-emerald-500/95 text-slate-950 px-4 py-1.5 text-xs font-bold shadow-xl shadow-emerald-950/50 backdrop-blur-md animate-fade-in"
            >
              <Check className="w-3.5 h-3.5 stroke-[2.75]" />
              <span>{shareCopiedToast}</span>
            </div>
          )}

          {/* Embedded Standalone Interactive HTML5 LMS Player */}
          <div
            onClick={(e) => e.stopPropagation()}
            className={
              previewFullscreen
                ? 'relative w-full h-[100dvh] rounded-none border-0 overflow-hidden bg-black'
                : 'relative w-full max-w-6xl h-[calc(100dvh-74px)] sm:h-[calc(100dvh-96px)] rounded-xl sm:rounded-2xl border overflow-hidden shadow-2xl bg-[#070B14]'
            }
            style={previewFullscreen ? undefined : { borderColor: 'rgba(255, 255, 255, 0.14)' }}
          >
            {previewLoading && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 text-slate-300">
                <Loader2 className="w-7 h-7 animate-spin" style={{ color: 'var(--accent)' }} />
                <span className="text-xs font-semibold">Đang nạp trình phát bài giảng HTML5...</span>
              </div>
            )}
            {previewError && !previewLoading && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center">
                <div className="text-sm font-bold text-rose-400">{previewError}</div>
                <button
                  type="button"
                  onClick={closeHtmlPreviewModal}
                  className="rounded-full px-5 py-2 text-xs font-bold text-white bg-white/15 hover:bg-white/25 border border-white/20"
                >
                  Đóng
                </button>
              </div>
            )}
            {previewHtml && !previewLoading && (
              <iframe
                ref={previewIframeRef}
                title={previewProject.title}
                srcDoc={previewHtml}
                sandbox="allow-scripts"
                allow="autoplay; fullscreen; clipboard-write"
                className="w-full h-full border-0 block"
              />
            )}
          </div>

          {/* Centered Close Button Directly Below Video (Hidden in Fullscreen) */}
          {!previewFullscreen && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="flex items-center justify-center shrink-0"
            >
              <button
                type="button"
                onClick={closeHtmlPreviewModal}
                aria-label="Đóng trình phát video"
                title="Đóng (Esc)"
                className="inline-flex items-center justify-center gap-1.5 h-9 px-7 rounded-full bg-white/12 hover:bg-white/22 active:scale-95 text-slate-100 hover:text-white border border-white/22 text-xs sm:text-sm font-semibold shadow-lg backdrop-blur-md transition-all cursor-pointer"
              >
                <X className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>Đóng</span>
              </button>
            </div>
          )}
        </div>
      )}
    </main>
  );
}
