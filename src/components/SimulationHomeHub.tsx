'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Box,
  ChevronDown,
  Cpu,
  FileText,
  Loader2,
  Paperclip,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import {
  SIMULATION_SURFACE_OPTIONS,
  simulationSurfaceToThemeId,
  VOICE_OPTIONS,
  type AspectRatio,
  type IngestedAsset,
  type LectureVideoProject,
  type ProviderId,
  type SimulationSurfaceId,
  type VideoThemeId,
  type VoiceId,
} from '@/core/video-dsl';
import { compressImageInBrowser } from '@/components/ExplainerCanvasRenderer';
import {
  GenerationPipelineStage,
  type LivePipelineProgress,
} from '@/components/GenerationPipelineStage';
import { HomeVideoLibrary } from '@/components/HomeVideoLibrary';

type SimDisciplineTab =
  | 'all'
  | 'mech-3d'
  | 'elec'
  | 'code-ai'
  | 'science-med'
  | 'civil-design';

const SIMULATION_DISCIPLINE_TABS: ReadonlyArray<{
  id: SimDisciplineTab;
  label: string;
  domainHint: string;
}> = [
  { id: 'all', label: 'Nổi bật', domainHint: 'auto' },
  { id: 'mech-3d', label: 'Cơ khí & 3D', domainHint: 'Toán & Kỹ thuật' },
  { id: 'elec', label: 'Điện & Điện tử', domainHint: 'Toán & Kỹ thuật' },
  { id: 'code-ai', label: 'Lập trình & AI', domainHint: 'CNTT & AI' },
  { id: 'science-med', label: 'Toán · Lý · Hóa · Y-Sinh', domainHint: 'Y Dược & Sinh' },
  { id: 'civil-design', label: 'Xây dựng · Cầu đường · Đồ họa', domainHint: 'Kiến trúc & XD' },
];

const SIMULATION_QUICK_PROMPTS: ReadonlyArray<{
  id: string;
  category: Exclude<SimDisciplineTab, 'all'>;
  featured?: boolean;
  label: string;
  badge: string;
  prompt: string;
}> = [
  // 1. Cơ khí & 3D CAD
  {
    id: 'sim-turbofan',
    category: 'mech-3d',
    featured: true,
    label: 'Động cơ phản lực Turbofan 3D',
    badge: '3D CAD',
    prompt:
      'Mô phỏng mặt cắt 3D động cơ phản lực Turbofan dân dụng 2 trục đồng tâm (N1, N2): luồng khí lạnh Bypass 8:1 qua quạt hút 18 cánh, máy nén cao áp 4 tầng ép áp suất 26 lần, buồng đốt vòng 1.650 °C và tuabin dẫn động trục qua loa phụt hội tụ Mach 0.85.',
  },
  {
    id: 'sim-venturi',
    category: 'mech-3d',
    label: 'Bình xịt Venturi · Hiệu ứng Bernoulli',
    badge: '3D CAD',
    prompt:
      'Mô phỏng 3D bình xịt Venturi liền khối (hội tụ – cổ thắt – phân kỳ) giải thích định luật Bernoulli: piston đẩy khí tăng tốc lên 48 m/s tại cổ thắt làm áp suất tĩnh giảm xuống thấp hơn khí quyển (P₂ < P_atm), chênh áp đẩy chất lỏng dâng lên ống nhúng rồi mới tán sương mịn 35 μm.',
  },
  {
    id: 'sim-v6-engine',
    category: 'mech-3d',
    label: 'Động cơ đốt trong 4 kỳ · Chu trình Otto',
    badge: '3D CAD',
    prompt:
      'Mô phỏng mặt cắt 3D động cơ đốt trong 4 kỳ chuẩn cơ cấu tay quay – thanh truyền (trục khuỷu lệch tâm, thanh truyền lắc, piston không lò xo), xupap hình nấm với lò xo đặt trên nắp quy-lát và bugi đánh lửa tại điểm chết trên, chạy đúng chiều 720° qua 4 kỳ: Nạp (đi xuống), Nén (đi lên), Nổ sinh công (đánh lửa ĐCT đẩy xuống) và Xả (đi lên).',
  },
  {
    id: 'sim-differential',
    category: 'mech-3d',
    label: 'Bộ Vi sai Bánh răng Côn Ô tô · Khi Vào Cua',
    badge: '3D CAD',
    prompt:
      'Mô phỏng 3D bộ vi sai cầu ô tô bánh răng côn chuẩn 90°: trục các-đăng kéo bánh răng côn quả dứa ăn khớp vành chậu, dẫn động lồng vi sai hở mang 2 bánh răng hành tinh côn ăn khớp 2 bánh răng bán trục côn gắn liền hai bán trục trái–phải, so sánh đi thẳng (ω_L = ω_R) và vào cua (ω_L + ω_R = 2ω_c).',
  },
  {
    id: 'sim-planetary',
    category: 'mech-3d',
    label: 'Hộp số Bánh răng Hành tinh · Phương trình Willis',
    badge: '3D CAD',
    prompt:
      'Mô phỏng 3D bộ bánh răng hành tinh đồng trục (z_s = 18, z_p = 9, z_r = 36 cùng mô-đun ăn khớp chuẩn 3 bánh hành tinh đối xứng 120°) gồm bánh răng mặt trời, 3 bánh răng hành tinh trên cần dẫn và vành răng ăn khớp trong cắt mặt, kiểm chứng phương trình động học Willis ω_s·z_s + ω_r·z_r = ω_c(z_s + z_r) giữa chế độ giảm tốc 3,00:1 và khóa 1:1.',
  },

  // 2. Điện & Điện tử
  {
    id: 'sim-hbridge',
    category: 'elec',
    featured: true,
    label: 'Mạch cầu H MOSFET đảo chiều động cơ DC',
    badge: 'Điện tử',
    prompt:
      'Mô phỏng mạch cầu H gồm 4 khóa bán dẫn MOSFET Q1–Q4 điều khiển đảo chiều quay động cơ DC: đóng chéo Q1+Q4 quay thuận, khoảng trễ dead-time an toàn và đóng chéo Q2+Q3 quay nghịch.',
  },
  {
    id: 'sim-opamp',
    category: 'elec',
    label: 'Mạch Khuếch đại Thuật toán Op-Amp đảo',
    badge: 'Điện tử',
    prompt:
      'Mô phỏng mạch khuếch đại thuật toán Op-Amp mắc đảo với điện trở hồi tiếp Rf = 10 kΩ và điện trở ngõ vào Rin = 2 kΩ tạo hệ số khuếch đại điện áp ngược pha G = -5.',
  },
  {
    id: 'sim-buck',
    category: 'elec',
    label: 'Mạch Nguồn xung Hạ áp DC-DC Buck Converter',
    badge: 'Công suất',
    prompt:
      'Mô phỏng mạch nguồn xung hạ áp DC-DC Buck Converter từ Vin = 24V xuống Vout = 5V với khóa đóng cắt PWM, cuộn cảm tích phóng năng lượng L = 100μH, diode Schottky và tụ lọc.',
  },
  {
    id: 'sim-pid',
    category: 'elec',
    label: 'Đáp ứng bước Bộ điều khiển Tự động PID',
    badge: 'Điều khiển',
    prompt:
      'Mô phỏng đáp ứng bước của bộ điều khiển PID bậc hai so sánh độ quá điều chỉnh, thời gian tăng và thời gian xác lập khi điều chỉnh các khâu tỷ lệ Kp, tích phân Ki và vi phân Kd.',
  },

  // 3. Lập trình & AI (Cognitive Fit: Crisp 2D Motion for Data Structures/Protocols/Algos + Lightweight 3D Glass/Tensor for AI/Cluster/OSI)
  {
    id: 'sim-lru-cache',
    category: 'code-ai',
    featured: true,
    label: 'LRU Cache O(1) · Ray 2D & Code-Sync',
    badge: '2D Động',
    prompt:
      'Mô phỏng bộ nhớ đệm LRU Cache độ phức tạp O(1) đồng bộ dòng code: bảng băm HashMap trỏ tức thời tới thanh ray danh sách liên kết đôi MRU↔LRU nạp MISS, truy cập HIT nhảy cung parabol lên đầu MRU và đẩy rớt đuôi EVICT khi đầy tải.',
  },
  {
    id: 'sim-tcp-handshake',
    category: 'code-ai',
    featured: true,
    label: 'Bắt tay TCP 3 bước & Fast Retransmit',
    badge: '2D Động',
    prompt:
      'Mô phỏng bắt tay 3 bước TCP Handshake và truyền lại nhanh Fast Retransmit giữa Client, Router NAT và Server qua 2 làn gói tin có nhãn SYN (1000) / SYN-ACK (1001) / ACK / 3× DUP ACK kèm cửa sổ trượt Sliding Window.',
  },
  {
    id: 'sim-multi-agent',
    category: 'code-ai',
    featured: true,
    label: 'Điều phối Đa Tác tử AI (3D Kính mờ)',
    badge: '3D AI',
    prompt:
      'Mô phỏng 3D cơ chế điều phối đa tác tử AI (Multi-Agent Orchestration): khối kính Orchestrator phát 3 gói Brief A/B/C đồng thời vào phân vùng Worker Pool W1–W3 chạy song song và hội tụ vào nút Merge Synthesis, so sánh tốc độ song song 5s và tuần tự 12s.',
  },
  {
    id: 'sim-self-attention',
    category: 'code-ai',
    featured: true,
    label: 'Transformer Self-Attention · Ma trận Tensor 3D',
    badge: '3D AI',
    prompt:
      'Mô phỏng 3D cơ chế Self-Attention trong Transformer: 6 đế Token dựng cột Vector Q–K–V thanh mảnh, ma trận Tensor 3D Q·Kᵀ phát sáng xác suất Softmax và tia trọng số α = 78% từ đại từ "nó" tới "mèo" để tổng hợp Context Σ α·V.',
  },
  {
    id: 'sim-gradient-descent',
    category: 'code-ai',
    label: 'Địa hình Hàm mất mát & Gradient Descent 3D',
    badge: '3D ML',
    prompt:
      'Mô phỏng bề mặt hàm mất mát 3D (Loss Landscape) và thuật toán tối ưu Gradient Descent trượt xuống điểm cực tiểu cục bộ, điểm yên ngựa và cực tiểu toàn cục.',
  },
  {
    id: 'sim-osi-layers',
    category: 'code-ai',
    featured: true,
    label: 'Mô hình mạng OSI 7 tầng & Đóng gói dữ liệu',
    badge: '2D Động',
    prompt:
      'Mô phỏng dòng dữ liệu chạy qua từng tầng của mô hình mạng OSI 7 tầng (Ứng dụng → Trình diễn → Phiên → Giao vận → Mạng → Liên kết dữ liệu → Vật lý) và quá trình đóng gói dữ liệu (Encapsulation): Data → TCP Segment → IP Packet → Ethernet Frame → Chuỗi bit 0/1.',
  },
  {
    id: 'sim-quicksort',
    category: 'code-ai',
    label: 'Sắp xếp nhanh QuickSort · Thanh cột nhảy',
    badge: 'Thuật toán',
    prompt:
      'Mô phỏng trực quan thuật toán sắp xếp nhanh QuickSort trên mảng số [38, 12, 47, 19, 55, 8, 29, 41]: chọn chốt pivot, phân hoạch mảng và hoán đổi vị trí từng bước.',
  },
  {
    id: 'sim-dijkstra',
    category: 'code-ai',
    label: 'Thuật toán Dijkstra tìm đường ngắn nhất',
    badge: 'Đồ thị',
    prompt:
      'Mô phỏng thuật toán tìm đường ngắn nhất Dijkstra trên đồ thị có trọng số từ đỉnh nguồn A qua các cạnh trọng số dương, cập nhật khoảng cách tối ưu và tô sáng cây đường đi ngắn nhất.',
  },
  {
    id: 'sim-cpu-clock',
    category: 'code-ai',
    label: 'Giản đồ xung nhịp Clock & CPU Pipeline',
    badge: 'Phần cứng',
    prompt:
      'Mô phỏng giản đồ xung nhịp thời gian (timing waveform) của tín hiệu Clock và đường ống lệnh CPU Pipeline 5 tầng Fetch, Decode, Execute, Memory, Writeback.',
  },

  // 4. Toán · Lý · Hóa · Y-Sinh
  {
    id: 'sim-cell-membrane',
    category: 'science-med',
    featured: true,
    label: 'Màng tế bào & Kênh bơm Ion Na+/K+',
    badge: 'Y – Sinh',
    prompt:
      'Mô phỏng cấu trúc lớp kép phospholipid của màng tế bào và cơ chế vận chuyển thụ động kết hợp bơm ion chủ động Na+/K+ đi qua kênh protein xuyên màng.',
  },
  {
    id: 'sim-ecg',
    category: 'science-med',
    label: 'Điện tâm đồ ECG · Sóng P – QRS – T',
    badge: 'Y khoa',
    prompt:
      'Mô phỏng điện tâm đồ ECG theo chu chuyển tim: khử cực nhĩ tạo sóng P, khử cực thất tạo phức bộ QRS nhọn cao và tái cực thất tạo sóng T.',
  },
  {
    id: 'sim-bohr-atom',
    category: 'science-med',
    label: 'Nguyên tử Carbon (Z=6) · Mô hình Bohr',
    badge: 'Hóa học',
    prompt:
      'Mô phỏng cấu trúc nguyên tử Carbon (Z = 6) theo mô hình Bohr với hạt nhân 6 proton, 2 lớp vỏ electron [2, 4] và cơ chế liên kết hóa trị ở lớp ngoài cùng.',
  },
  {
    id: 'sim-riemann',
    category: 'science-med',
    label: 'Tích phân Riemann · Diện tích dưới đường cong',
    badge: 'Toán học',
    prompt:
      'Mô phỏng ý nghĩa hình học tích phân xác định tổng Riemann diện tích dưới đường cong y = x^2 trên đoạn [0, 3] khi chia mịn số hình chữ nhật tăng dần.',
  },
  {
    id: 'sim-vector-force',
    category: 'science-med',
    label: 'Phân tích Véc-tơ Lực & Ma sát Mặt phẳng nghiêng',
    badge: 'Vật lý',
    prompt:
      'Mô phỏng phân tích véc-tơ trọng lực P, phản lực pháp tuyến N, thành phần tiếp tuyến và lực ma sát của vật trượt trên mặt phẳng nghiêng góc 30 độ.',
  },

  // 5. Xây dựng · Cầu đường · Kiến trúc · Đồ họa
  {
    id: 'sim-cable-bridge',
    category: 'civil-design',
    featured: true,
    label: 'Cầu dây văng 3D & Cơ chế truyền tải trọng',
    badge: 'Cầu đường 3D',
    prompt:
      'Mô phỏng 3D kết cấu cầu dây văng gồm tháp cầu, hệ cáp dây văng neo đối xứng, dầm mặt cầu chịu tải xe chạy và truyền lực nén xuống mố trụ cầu bên dưới.',
  },
  {
    id: 'sim-road-section',
    category: 'civil-design',
    label: 'Mặt cắt Kết cấu Áo đường 4 làn TCVN 4054',
    badge: 'Cầu đường',
    prompt:
      'Mô phỏng mặt cắt ngang kết cấu áo đường mềm 4 làn xe theo TCVN 4054 gồm lớp bê tông nhựa hạt mịn C12.5, bê tông nhựa C19, cấp phối đá dăm, nền đất đắp K98 và độ dốc thoát nước 2%.',
  },
  {
    id: 'sim-rebar-beam',
    category: 'civil-design',
    label: 'Mặt cắt Dầm Bê tông Cốt thép TCVN 5574',
    badge: 'Xây dựng',
    prompt:
      'Mô phỏng mặt cắt dầm bê tông cốt thép chịu uốn theo TCVN 5574 thể hiện vùng bê tông chịu nén, thép chủ chịu kéo ở đáy dầm, cốt đai chịu cắt và lớp bê tông bảo vệ.',
  },
  {
    id: 'sim-beam-stress',
    category: 'civil-design',
    label: 'Biểu đồ Nội lực M – Q & Độ võng Dầm chịu uốn',
    badge: 'Kết cấu',
    prompt:
      'Mô phỏng biểu đồ nội lực mô-men uốn M, lực cắt Q và đường độ võng đàn hồi của dầm đơn giản đặt trên hai gối tựa khi chịu tải trọng tập trung ở giữa nhịp.',
  },
  {
    id: 'sim-sun-massing',
    category: 'civil-design',
    label: 'Sa bàn Khối 3D & Nghiên cứu Hướng nắng Đổ bóng',
    badge: 'Kiến trúc 3D',
    prompt:
      'Mô phỏng sa bàn khối trắng kiến trúc 3D tổ hợp tòa nhà và nghiên cứu quỹ đạo mặt trời, hướng nắng chiếu cùng bóng đổ thay đổi liên tục từ 6h30 sáng đến 17h30 chiều.',
  },
  {
    id: 'sim-color-wheel',
    category: 'civil-design',
    label: 'Bánh xe màu 12 cung HSL & Hòa sắc Bổ túc',
    badge: 'Đồ họa',
    prompt:
      'Mô phỏng bánh xe màu sắc mỹ thuật 12 cung HSL với quy tắc phối màu bổ túc đối đỉnh 180 độ, thông số RGB/CMYK và cách tạo độ tương phản nổi bật trong thiết kế đồ họa.',
  },
];

interface Props {
  projects: LectureVideoProject[];
  providerId: ProviderId;
  ttsProvider?: string;
  ttsVoice?: string;
  liveProgress?: LivePipelineProgress | null;
  creatingProjectId?: string | null;
  onOpenProject: (projectId: string, initialTab?: 1 | 2 | 3) => void;
  onDeleteProject: (projectId: string) => void;
  onCreateSingleStageSimulation: (params: {
    prompt: string;
    domain?: string;
    aspectRatio: AspectRatio;
    dimensionMode?: 'auto' | '2d' | '3d';
    themeId: VideoThemeId;
    userPickedTheme: boolean;
    voiceId: VoiceId;
    assets: IngestedAsset[];
  }) => Promise<boolean>;
}

export function SimulationHomeHub({
  projects,
  providerId,
  ttsProvider = 'edge-free',
  ttsVoice = '',
  liveProgress = null,
  creatingProjectId = null,
  onOpenProject,
  onDeleteProject,
  onCreateSingleStageSimulation,
}: Props) {
  const [prompt, setPrompt] = useState('');
  const [activeDiscipline, setActiveDiscipline] = useState<SimDisciplineTab>('all');
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>('16:9');
  const [dimensionMode, setDimensionMode] = useState<'auto' | '2d' | '3d'>('auto');
  const [surfaceChoice, setSurfaceChoice] = useState<SimulationSurfaceId>('white');
  const [surfaceMenuOpen, setSurfaceMenuOpen] = useState(false);
  const [voiceId, setVoiceId] = useState<VoiceId>('vi-VN-NamMinhNeural');
  const [assets, setAssets] = useState<IngestedAsset[]>([]);
  const [uploading, setUploading] = useState(false);
  const [creating, setCreating] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const surfaceMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!surfaceMenuOpen) return;
    const onDocDown = (ev: MouseEvent) => {
      if (surfaceMenuRef.current && !surfaceMenuRef.current.contains(ev.target as Node)) {
        setSurfaceMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocDown);
    return () => document.removeEventListener('mousedown', onDocDown);
  }, [surfaceMenuOpen]);

  const activeSurfaceMeta =
    SIMULATION_SURFACE_OPTIONS.find((opt) => opt.id === surfaceChoice) ?? SIMULATION_SURFACE_OPTIONS[0];

  const visibleSuggestions =
    activeDiscipline === 'all'
      ? SIMULATION_QUICK_PROMPTS.filter((p) => p.featured)
      : SIMULATION_QUICK_PROMPTS.filter((p) => p.category === activeDiscipline);
  const selectedDomainHint =
    SIMULATION_DISCIPLINE_TABS.find((tab) => tab.id === activeDiscipline)?.domainHint ?? 'auto';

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

  const handleUploadFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    try {
      const uploaded: IngestedAsset[] = [];
      for (const f of Array.from(files).slice(0, 6)) {
        if (f.type.startsWith('image/')) {
          const compressed = await compressImageInBrowser(f, 1280, 0.82);
          uploaded.push({
            id: `sim_img_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
            name: f.name,
            kind: 'image',
            mimeType: 'image/jpeg',
            dataUrl: compressed.dataUrl,
            width: compressed.width,
            height: compressed.height,
            sizeBytes: compressed.sizeBytes,
          });
        } else {
          const fd = new FormData();
          fd.append('files', f);
          const res = await fetch('/api/ingest', { method: 'POST', body: fd });
          if (res.ok) {
            const data = (await res.json()) as { assets?: IngestedAsset[] };
            if (Array.isArray(data.assets)) uploaded.push(...data.assets);
          }
        }
      }
      if (uploaded.length > 0) setAssets((prev) => [...prev, ...uploaded].slice(0, 8));
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async () => {
    const trimmed = prompt.trim();
    if (!trimmed || creating) return;
    setCreating(true);
    try {
      const themeId: VideoThemeId = simulationSurfaceToThemeId(surfaceChoice);
      const ok = await onCreateSingleStageSimulation({
        prompt: trimmed,
        domain: selectedDomainHint,
        aspectRatio,
        dimensionMode,
        themeId,
        userPickedTheme: true,
        voiceId,
        assets,
      });
      if (ok) {
        setPrompt('');
        setAssets([]);
      }
    } finally {
      setCreating(false);
    }
  };

  const simProjects = projects.filter((p) => p.projectMode === 'simulation');

  return (
    <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-8 flex flex-col gap-9">
      <section className="max-w-3xl w-full mx-auto flex flex-col items-center">
        <div
          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold border mb-3"
          style={{
            background: 'var(--accent-soft)',
            borderColor: 'var(--accent)',
            color: 'var(--accent)',
          }}
        >
          <Box className="w-3.5 h-3.5" />
          <span>Mô phỏng Kỹ thuật · Lập trình · Khoa học · Cầu đường · Đồ họa</span>
        </div>

        <h1
          className="text-2xl sm:text-[32px] font-extrabold text-center tracking-tight leading-tight"
          style={{ color: 'var(--ink-primary)' }}
        >
          Bạn muốn mô phỏng cơ chế hay hình khối nào?
        </h1>
        <p
          className="text-xs sm:text-sm text-center mt-2 max-w-lg"
          style={{ color: 'var(--ink-muted)' }}
        >
          Dựng 1 sân khấu mô phỏng liên tục có chuyển động thực, xoay 3D tự do khi tạm dừng, chú thích &amp; giọng đọc đồng bộ. (Với bài giảng Kinh tế, Luật, Ngoại ngữ hoặc giáo trình đầy đủ nhiều cảnh, hãy dùng tab <strong>Bài giảng Video</strong>).
        </p>

        {/* Minimalist Single-Prompt Simulation Composer */}
        <div
          className="w-full mt-6 rounded-3xl border transition-shadow focus-within:shadow-lg"
          style={{
            background: 'var(--bg-surface)',
            borderColor: 'var(--border-strong)',
            boxShadow: 'var(--shadow-md)',
          }}
        >
          {assets.length > 0 && (
            <div
              className="px-4 pt-3 pb-2 border-b flex flex-wrap items-center gap-1.5"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              {assets.map((a) => (
                <span
                  key={a.id}
                  className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold"
                  style={{
                    background: 'var(--bg-elevated)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--ink-secondary)',
                  }}
                >
                  <FileText className="w-3 h-3 shrink-0" />
                  <span className="max-w-[160px] truncate">{a.name}</span>
                  <button
                    type="button"
                    onClick={() => setAssets((prev) => prev.filter((x) => x.id !== a.id))}
                    className="ml-0.5 hover:opacity-75"
                    aria-label="Xóa tệp đính kèm"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
          )}

          <div className="px-4 pt-4 pb-2">
            <textarea
              ref={textareaRef}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                  e.preventDefault();
                  void handleSubmit();
                }
              }}
              rows={3}
              placeholder="VD: Mô phỏng 3D mặt cắt động cơ phản lực Turbofan với luồng khí Bypass 8:1, máy nén 4 tầng, buồng đốt và luồng phụt Mach..."
              className="w-full resize-none bg-transparent text-sm sm:text-[15px] leading-relaxed outline-none"
              style={{ color: 'var(--ink-primary)' }}
            />
          </div>

          {/* Ultra-Compact 1-Row Control Bar */}
          <div
            className="px-3 py-2.5 border-t flex flex-wrap md:flex-nowrap items-center justify-between gap-1.5"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <div className="flex flex-wrap md:flex-nowrap items-center gap-1.5 min-w-0">
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept="image/*,.pdf,.docx,.pptx,.txt,.md"
                className="hidden"
                onChange={(e) => void handleUploadFiles(e.target.files)}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
                className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors hover:opacity-85 whitespace-nowrap shrink-0"
                style={{
                  background: 'var(--bg-elevated)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--ink-secondary)',
                }}
                title="Đính kèm tài liệu hoặc ảnh tham khảo số liệu (tuỳ chọn)"
              >
                {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Paperclip className="w-3.5 h-3.5" />}
                <span>Đính kèm</span>
              </button>

              {/* 16:9 / 9:16 Pill */}
              <div
                className="inline-flex items-center rounded-full border p-0.5 text-[11px] font-bold shrink-0"
                style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
              >
                {(['16:9', '9:16'] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setAspectRatio(r)}
                    className="px-2 py-0.5 rounded-full transition-colors whitespace-nowrap"
                    style={
                      aspectRatio === r
                        ? { background: 'var(--accent)', color: '#FFFFFF' }
                        : { color: 'var(--ink-secondary)' }
                    }
                  >
                    {r}
                  </button>
                ))}
              </div>

              {/* Auto / 2D / 3D Dimension Mode Pill */}
              <div
                className="inline-flex items-center rounded-full border p-0.5 text-[11px] font-bold shrink-0"
                style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                title="Chọn chiều mô phỏng: Tự động (chọn 2D/3D theo bản chất bài học), 2D Động hoặc 3D"
              >
                {(
                  [
                    { id: 'auto', label: 'Tự động', tip: 'Tự động chọn 2D hoặc 3D theo bài học' },
                    { id: '2d', label: '2D', tip: 'Mô phỏng 2D Động' },
                    { id: '3d', label: '3D', tip: 'Mô phỏng 3D tương tác' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setDimensionMode(opt.id)}
                    title={opt.tip}
                    className="px-2 py-0.5 rounded-full transition-colors whitespace-nowrap"
                    style={
                      dimensionMode === opt.id
                        ? { background: '#2563EB', color: '#FFFFFF' }
                        : { color: 'var(--ink-secondary)' }
                    }
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {/* Compact 4-Surface Popover Selector (matches Cinema Player 1:1, keeps toolbar 1 single row!) */}
              <div ref={surfaceMenuRef} className="relative shrink-0">
                <button
                  type="button"
                  onClick={() => setSurfaceMenuOpen((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold transition-colors hover:opacity-90 whitespace-nowrap"
                  style={{
                    background: 'var(--bg-elevated)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--ink-primary)',
                  }}
                  title="Chọn giao diện nền chuẩn (đồng bộ 1:1 giữa Tạo mới, Trình sửa & Trình chiếu)"
                  aria-haspopup="listbox"
                  aria-expanded={surfaceMenuOpen}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0 border"
                    style={{ background: activeSurfaceMeta.dot, borderColor: activeSurfaceMeta.border }}
                  />
                  <span>{activeSurfaceMeta.shortLabel.replace(' Studio', '').replace(' Obsidian', '')}</span>
                  <ChevronDown className="w-3 h-3 opacity-65 shrink-0" />
                </button>
                {surfaceMenuOpen && (
                  <div
                    role="listbox"
                    className="absolute left-0 top-full mt-1.5 z-40 min-w-[178px] rounded-2xl border p-1.5 shadow-xl flex flex-col gap-0.5"
                    style={{
                      background: 'var(--bg-surface)',
                      borderColor: 'var(--border-strong)',
                    }}
                  >
                    {SIMULATION_SURFACE_OPTIONS.map((opt) => {
                      const active = surfaceChoice === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          role="option"
                          aria-selected={active}
                          onClick={() => {
                            setSurfaceChoice(opt.id);
                            setSurfaceMenuOpen(false);
                          }}
                          className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-left text-xs font-semibold transition-colors"
                          style={
                            active
                              ? { background: 'var(--ink-primary)', color: 'var(--bg-surface)' }
                              : { color: 'var(--ink-primary)' }
                          }
                        >
                          <span
                            className="w-3 h-3 rounded-full shrink-0 border"
                            style={{ background: opt.dot, borderColor: opt.border }}
                          />
                          <span className="truncate">{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Voice Selector */}
              <label
                className="inline-flex items-center gap-1 rounded-full border px-2 py-1 text-[11px] font-semibold shrink-0"
                style={{
                  background: 'var(--bg-elevated)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--ink-secondary)',
                }}
              >
                <Volume2 className="w-3 h-3 shrink-0" />
                <select
                  value={voiceId}
                  onChange={(e) => setVoiceId(e.target.value as VoiceId)}
                  className="bg-transparent outline-none max-w-[96px] truncate cursor-pointer"
                  style={{ color: 'var(--ink-primary)' }}
                  aria-label="Chọn giọng đọc AI"
                >
                  {VOICE_OPTIONS.filter((v) =>
                    ttsProvider === 'local-vieneu' ? v.engine === 'local-vieneu' : v.engine !== 'local-vieneu',
                  ).map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.labelVi.split('(')[0].replace(/^[^—–-]+[—–-]\s*/, '').trim()}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <button
              type="button"
              onClick={() => void handleSubmit()}
              disabled={creating || !prompt.trim()}
              className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold text-white transition-opacity disabled:opacity-45 hover:opacity-95 shrink-0 whitespace-nowrap"
              style={{ background: 'var(--accent)' }}
            >
              {creating ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              <span>{creating ? 'Đang dựng...' : 'Tạo Mô phỏng'}</span>
            </button>
          </div>
        </div>

        {/* Multidisciplinary Discipline Filter + Quick Simulation Suggestions */}
        <div className="w-full mt-4 flex flex-col items-center gap-2.5">
          <div className="flex flex-wrap items-center justify-center gap-1.5">
            {SIMULATION_DISCIPLINE_TABS.map((tab) => {
              const active = activeDiscipline === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveDiscipline(tab.id)}
                  className="rounded-full border px-2.5 py-1 text-[11px] font-bold transition-colors"
                  style={
                    active
                      ? {
                          background: 'var(--ink-primary)',
                          borderColor: 'var(--ink-primary)',
                          color: 'var(--bg-surface)',
                        }
                      : {
                          background: 'var(--bg-elevated)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--ink-secondary)',
                        }
                  }
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="w-full flex flex-wrap items-center justify-center gap-2">
            <span
              className="inline-flex items-center gap-1 text-[11px] font-semibold mr-0.5"
              style={{ color: 'var(--ink-muted)' }}
            >
              <Cpu className="w-3 h-3" />
              Gợi ý nhanh:
            </span>
            {visibleSuggestions.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setPrompt(item.prompt);
                  setTimeout(() => textareaRef.current?.focus(), 20);
                }}
                className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-all hover:opacity-90"
                style={{
                  background: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--ink-secondary)',
                }}
              >
                <span
                  className="text-[10px] font-extrabold px-1.5 py-0.2 rounded-full"
                  style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}
                >
                  {item.badge}
                </span>
                <span>{item.label}</span>
              </button>
            ))}
          </div>
        </div>

        {providerId === 'demo' && (
          <p className="text-[11px] text-center mt-3" style={{ color: 'var(--ink-muted)' }}>
            Chưa gắn API Key AI: Bạn vẫn có thể thử ngay 3 mẫu dựng sẵn (<strong>Turbofan 3D</strong>, <strong>Bình xịt Venturi 3D</strong>, <strong>LRU Cache O(1)</strong>) có đầy đủ giọng đọc &amp; xuất MP4/HTML.
          </p>
        )}

        {liveProgress && (
          <div className="w-full mt-5">
            <GenerationPipelineStage
              active={true}
              mode="full-3d-video"
              topic={prompt || 'Mô phỏng 1 Sân khấu'}
              domain="auto"
              modelName={providerId}
              liveProgress={liveProgress}
            />
          </div>
        )}
      </section>

      {/* Dedicated Library of Single-Stage Simulations */}
      <HomeVideoLibrary
        projects={simProjects}
        creatingProjectId={creatingProjectId}
        creating={creating}
        headingLabel="Kho Mô phỏng Động Đã Dựng"
        emptyLabel="Chưa có mô phỏng động nào trong kho. Hãy nhập 1 câu mô tả cơ chế/vật thể hoặc bấm một gợi ý nhanh ở phía trên!"
        searchPlaceholder="Tìm mô phỏng theo tên, chủ đề..."
        onPreviewProject={(proj) => onOpenProject(proj.id, 2)}
        onOpenProject={onOpenProject}
        onDeleteProject={onDeleteProject}
      />
    </main>
  );
}
