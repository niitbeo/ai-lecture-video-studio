import type { LectureVideoProject } from '@/core/video-dsl';

export interface SimControlMeta {
  id: string;
  label: string;
  min: number;
  max: number;
  step: number;
  unit: string;
  defaultValue: number;
}

export interface SimVariantMeta {
  name: string;
  label: string;
  defaults?: Record<string, number | string | boolean>;
}

export interface SimulationChallenge {
  id: string;
  kind: 'tune' | 'variant' | 'quiz';
  badge: string;
  prompt: string;
  hint?: string;
  explanation: string;
  relatedBeatIndex?: number;
  // Live simModel() check for kind === 'tune'
  targetParamId?: string;
  targetParamLabel?: string;
  targetOp?: '>=' | '<=' | '==' | 'between';
  targetValue?: number;
  targetMax?: number;
  targetUnit?: string;
  // Live variant check for kind === 'variant'
  targetVariantName?: string;
  targetVariantLabel?: string;
  // Multiple-choice check for kind === 'quiz'
  options?: string[];
  correctIndex?: number;
}

export interface ChallengeLiveState {
  params: Record<string, number | string | boolean>;
  activeVariant: string;
}

export function evaluateLiveChallenge(
  challenge: SimulationChallenge,
  state: ChallengeLiveState,
): { passed: boolean; statusText: string } {
  if (challenge.kind === 'tune' && challenge.targetParamId) {
    const raw = state.params[challenge.targetParamId];
    const cur = Number(raw);
    const unit = challenge.targetUnit || '';
    const fmt = (n: number) =>
      Number.isInteger(n) ? `${n}${unit}` : `${Number(n.toFixed(2))}${unit}`;
    if (!Number.isFinite(cur)) {
      return { passed: false, statusText: 'Kéo thanh Tune để thử nghiệm' };
    }
    const target = Number(challenge.targetValue ?? 0);
    const op = challenge.targetOp || '>=';
    let passed = false;
    if (op === '>=') passed = cur >= target - 1e-6;
    else if (op === '<=') passed = cur <= target + 1e-6;
    else if (op === '==') passed = Math.abs(cur - target) <= 0.05;
    else if (op === 'between') {
      const hi = Number(challenge.targetMax ?? target);
      passed = cur >= target - 1e-6 && cur <= hi + 1e-6;
    }
    return {
      passed,
      statusText: passed
        ? `Đạt mục tiêu (${challenge.targetParamLabel || challenge.targetParamId} = ${fmt(cur)})`
        : `Hiện tại: ${fmt(cur)}`,
    };
  }

  if (challenge.kind === 'variant' && challenge.targetVariantName) {
    const passed = state.activeVariant === challenge.targetVariantName;
    return {
      passed,
      statusText: passed
        ? `Đã chuyển sang "${challenge.targetVariantLabel || challenge.targetVariantName}"`
        : `Hãy bấm nút "${challenge.targetVariantLabel || challenge.targetVariantName}" ở thanh đáy`,
    };
  }

  return { passed: false, statusText: 'Chọn 1 đáp án đúng nhất' };
}

function pickSmartTuneChallenge(
  controls: SimControlMeta[],
  titleAndPrompt: string,
  beatCount: number,
): SimulationChallenge | null {
  if (!controls.length) return null;
  const ctrl = controls[0]!;
  const idLower = ctrl.id.toLowerCase();
  const unit = ctrl.unit || '';
  const fmt = (n: number) =>
    Number.isInteger(n) ? `${n}${unit}` : `${Number(n.toFixed(2))}${unit}`;

  // Domain-specific rich Tune experiments tied directly to simModel()
  if (/cap|capacity|size|slots/i.test(idLower) && /lru|cache|bộ nhớ đệm/i.test(titleAndPrompt)) {
    const target = ctrl.max >= 5 ? 5 : ctrl.max;
    return {
      id: `tune_${ctrl.id}`,
      kind: 'tune',
      badge: 'Thực hành Tune',
      prompt: `Kéo thanh "${ctrl.label}" lên mức ≥ ${fmt(target)} rồi quan sát liệu khóa mới E có còn phải đẩy rớt (EVICT) phần tử ở đuôi LRU không.`,
      hint: 'Mở nút "Tune" ở thanh điều khiển phía dưới để kéo trực tiếp thông số của simModel().',
      explanation:
        'Khi sức chứa bộ nhớ đệm đủ lớn (≥ 5 ô), toàn bộ 5 khóa A–E nằm gọn trong thanh ray MRU↔LRU nên không xảy ra hiện tượng EVICT khi chèn E.',
      relatedBeatIndex: Math.min(3, Math.max(0, beatCount - 1)),
      targetParamId: ctrl.id,
      targetParamLabel: ctrl.label,
      targetOp: '>=',
      targetValue: target,
      targetUnit: unit,
    };
  }

  if (/window|cwnd/i.test(idLower) && /tcp/i.test(titleAndPrompt)) {
    const target = Math.min(ctrl.max, Math.max(ctrl.defaultValue + ctrl.step, 5));
    return {
      id: `tune_${ctrl.id}`,
      kind: 'tune',
      badge: 'Thực hành Tune',
      prompt: `Tăng "${ctrl.label}" lên ≥ ${fmt(target)} để mở rộng số gói bay đồng thời trên đường truyền và xem thông lượng thay đổi ở góc trên phải.`,
      hint: 'Bấm "Tune" và kéo thanh cửa sổ trượt sang phải.',
      explanation:
        'Cửa sổ trượt (Sliding Window) càng lớn thì số gói tin đang bay song song (in-flight) trước khi cần chờ ACK càng nhiều, giúp tận dụng tốt băng thông khi RTT lớn.',
      relatedBeatIndex: Math.min(3, Math.max(0, beatCount - 1)),
      targetParamId: ctrl.id,
      targetParamLabel: ctrl.label,
      targetOp: '>=',
      targetValue: target,
      targetUnit: unit,
    };
  }

  if (/temp|tau/i.test(idLower) && /attention|transformer|softmax/i.test(titleAndPrompt)) {
    const target = Math.max(ctrl.min, 0.7);
    return {
      id: `tune_${ctrl.id}`,
      kind: 'tune',
      badge: 'Thực hành Tune',
      prompt: `Giảm "${ctrl.label}" xuống ≤ ${fmt(target)} để quan sát phân phối Softmax(Q·Kᵀ / (τ√d_k)) tập trung sắc nét hơn vào từ "mèo".`,
      hint: 'Kéo thanh nhiệt độ τ sang trái trong bảng Tune và xem độ cao cột xác suất thay đổi trực tiếp.',
      explanation:
        'Nhiệt độ τ < 1 làm phóng đại hiệu số giữa các điểm chú ý trước Softmax, khiến mô hình dồn trọng số gần như tuyệt đối vào token có điểm tương đồng cao nhất.',
      relatedBeatIndex: Math.min(2, Math.max(0, beatCount - 1)),
      targetParamId: ctrl.id,
      targetParamLabel: ctrl.label,
      targetOp: '<=',
      targetValue: target,
      targetUnit: unit,
    };
  }

  if (/worker|thread|agent|task/i.test(idLower) && /agent|tác tử|song song/i.test(titleAndPrompt)) {
    const goHigh = ctrl.defaultValue < (ctrl.min + ctrl.max) / 2;
    const target = goHigh ? ctrl.max : ctrl.min;
    return {
      id: `tune_${ctrl.id}`,
      kind: 'tune',
      badge: 'Thực hành Tune',
      prompt: `Điều chỉnh "${ctrl.label}" ${goHigh ? `lên ≥ ${fmt(target)}` : `xuống ≤ ${fmt(target)}`} và đối chiếu hệ số tăng tốc ở góc trên phải.`,
      hint: 'Bấm "Tune" để thay đổi tải thực thi ngay trên mô hình 3D.',
      explanation:
        'Thời gian chạy song song chỉ phụ thuộc vào nhánh chậm nhất (max), trong khi chạy tuần tự cộng dồn toàn bộ các nhánh (sum) theo định luật Amdahl.',
      relatedBeatIndex: Math.min(2, Math.max(0, beatCount - 1)),
      targetParamId: ctrl.id,
      targetParamLabel: ctrl.label,
      targetOp: goHigh ? '>=' : '<=',
      targetValue: target,
      targetUnit: unit,
    };
  }

  // Generic smart target for ANY simulation control (mechanical, electrical, AI, math, civil)
  const span = ctrl.max - ctrl.min;
  if (span <= 0) return null;
  const preferHigh = ctrl.defaultValue - ctrl.min <= span * 0.55;
  const rawTarget = preferHigh
    ? ctrl.min + span * 0.78
    : ctrl.min + span * 0.22;
  const step = ctrl.step > 0 ? ctrl.step : 1;
  const snapped = Math.min(
    ctrl.max,
    Math.max(ctrl.min, Math.round((rawTarget - ctrl.min) / step) * step + ctrl.min),
  );
  const op: '>=' | '<=' = preferHigh ? '>=' : '<=';

  return {
    id: `tune_${ctrl.id}`,
    kind: 'tune',
    badge: 'Thực hành Tune',
    prompt: `Dùng thanh Tune chỉnh "${ctrl.label}" ${preferHigh ? `lên ≥ ${fmt(snapped)}` : `xuống ≤ ${fmt(snapped)}`} và theo dõi phản ứng tức thời của mô hình & thông số góc phải.`,
    hint: 'Bấm nút "Tune" ở thanh đáy rồi kéo thanh trượt tương ứng.',
    explanation: `Mọi chuyển động trên sân khấu và chỉ số telemetry góc phải đều tính trực tiếp từ cùng hàm simModel() theo giá trị "${ctrl.label}", đảm bảo số liệu luôn nhất quán.`,
    relatedBeatIndex: Math.min(1, Math.max(0, beatCount - 1)),
    targetParamId: ctrl.id,
    targetParamLabel: ctrl.label,
    targetOp: op,
    targetValue: snapped,
    targetUnit: unit,
  };
}

function pickVariantChallenge(
  variants: SimVariantMeta[],
  beatCount: number,
): SimulationChallenge | null {
  if (variants.length < 2) return null;
  const base = variants[0]!;
  const alt = variants[1]!;
  return {
    id: `variant_${alt.name}`,
    kind: 'variant',
    badge: 'So sánh What-if',
    prompt: `Chuyển kịch bản sang "${alt.label}" để so sánh trực tiếp với "${base.label}" trên cùng sân khấu.`,
    hint: `Bấm nút "${alt.label}" nằm ngay cạnh nút Phát ở thanh đáy.`,
    explanation: `Đặt hai kịch bản "${base.label}" và "${alt.label}" trên cùng một hệ trục giúp thấy ngay sự thay đổi về luồng, chiều hoạt động và thông số đầu ra.`,
    relatedBeatIndex: Math.min(2, Math.max(0, beatCount - 1)),
    targetVariantName: alt.name,
    targetVariantLabel: alt.label,
  };
}

function pickDomainQuizzes(
  project: LectureVideoProject,
): SimulationChallenge[] {
  const hay = `${project.title} ${project.prompt || ''}`.toLowerCase();
  const beatCount = Math.max(1, project.beats?.length || 1);
  const clampBeat = (i: number) => Math.min(Math.max(0, i), beatCount - 1);

  if (/\blru\b|bộ nhớ đệm\s*lru/i.test(hay)) {
    return [
      {
        id: 'quiz_lru_o1',
        kind: 'quiz',
        badge: 'Kiểm tra nhanh',
        prompt: 'Vì sao LRU Cache đạt độ phức tạp O(1) cho cả thao tác tìm kiếm (get) lẫn đẩy lên đầu MRU?',
        options: [
          'Nhờ kết hợp HashMap trỏ thẳng tới nút và Danh sách liên kết đôi (DLL) tháo/nối trong O(1)',
          'Nhờ sắp xếp lại toàn bộ mảng theo thứ tự thời gian mỗi khi truy cập',
          'Nhờ dùng cây tìm kiếm nhị phân tự cân bằng lưu chỉ số truy cập',
        ],
        correctIndex: 0,
        explanation:
          'HashMap giúp tra cứu địa chỉ nút trong O(1), còn Danh sách liên kết đôi (Doubly Linked List) cho phép tháo nút khỏi vị trí cũ và gắn lên đầu MRU chỉ bằng vài phép đổi con trỏ.',
        relatedBeatIndex: clampBeat(1),
      },
      {
        id: 'quiz_lru_evict',
        kind: 'quiz',
        badge: 'Kiểm tra nhanh',
        prompt: 'Khi bộ nhớ đệm đã đầy và xuất hiện khóa mới (MISS), phần tử nào bị đẩy rớt (EVICT)?',
        options: [
          'Phần tử vừa được truy cập gần nhất ở đầu MRU',
          'Phần tử lâu chưa được dùng nhất ở đuôi LRU',
          'Phần tử có giá trị khóa lớn nhất trong HashMap',
        ],
        correctIndex: 1,
        explanation:
          'Chính sách Least Recently Used (LRU) luôn loại bỏ phần tử ở đuôi danh sách — phần tử lâu nhất chưa được chạm tới — đồng thời xóa khóa tương ứng khỏi HashMap.',
        relatedBeatIndex: clampBeat(3),
      },
    ];
  }

  if (/\btcp\b.*(?:handshake|bắt tay|retransmit|3 bước)|bắt tay\s*(?:3|ba)\s*bước/i.test(hay)) {
    return [
      {
        id: 'quiz_tcp_ack',
        kind: 'quiz',
        badge: 'Kiểm tra nhanh',
        prompt: 'Nếu Client gửi gói SYN có Seq = 1000, gói SYN-ACK trả về từ Server sẽ mang số xác nhận Ack bằng bao nhiêu?',
        options: ['Ack = 1000', 'Ack = 1001', 'Ack = 2000'],
        correctIndex: 1,
        explanation:
          'Cờ SYN tiêu tốn 1 số thứ tự logic, vì vậy Server xác nhận đã nhận SYN=1000 và sẵn sàng nhận byte tiếp theo bằng Ack = 1001.',
        relatedBeatIndex: clampBeat(1),
      },
      {
        id: 'quiz_tcp_fast',
        kind: 'quiz',
        badge: 'Kiểm tra nhanh',
        prompt: 'Điều kiện nào kích hoạt cơ chế truyền lại nhanh (Fast Retransmit) mà không cần đợi hết RTO timeout?',
        options: [
          'Client nhận 3 gói Duplicate ACK liên tiếp yêu cầu cùng một số thứ tự bị thiếu',
          'Router NAT gửi gói FIN ngắt kết nối tạm thời',
          'Kích thước cửa sổ trượt giảm về 0',
        ],
        correctIndex: 0,
        explanation:
          'Nhận 3× Duplicate ACK báo hiệu các gói sau đã đến nơi nhưng đúng 1 gói giữa bị mất; TCP lập tức phát lại gói mất thay vì chờ hết timer timeout.',
        relatedBeatIndex: clampBeat(3),
      },
    ];
  }

  if (/osi\s*7|7\s*tầng|đóng gói dữ liệu/i.test(hay)) {
    return [
      {
        id: 'quiz_osi_pdu',
        kind: 'quiz',
        badge: 'Kiểm tra nhanh',
        prompt: 'Thứ tự biến đổi đơn vị dữ liệu (PDU) chuẩn khi đóng gói từ Tầng 7 xuống Tầng 1 trong mô hình OSI là gì?',
        options: [
          'Data → Segment → Packet → Frame → Bit 0/1',
          'Data → Frame → Packet → Segment → Bit 0/1',
          'Bit 0/1 → Frame → Segment → Packet → Data',
        ],
        correctIndex: 0,
        explanation:
          'Tầng 7–5 tạo Data, Tầng 4 Giao vận bọc TCP/UDP Header thành Segment, Tầng 3 Mạng bọc IP Header thành Packet, Tầng 2 bọc MAC+FCS thành Frame, Tầng 1 phát chuỗi Bit 0/1.',
        relatedBeatIndex: clampBeat(3),
      },
      {
        id: 'quiz_osi_l2',
        kind: 'quiz',
        badge: 'Kiểm tra nhanh',
        prompt: 'Tầng nào bổ sung cả địa chỉ phần cứng MAC ở đầu khung và mã kiểm lỗi FCS ở cuối khung?',
        options: [
          'Tầng 3 — Mạng (Network)',
          'Tầng 2 — Liên kết dữ liệu (Data Link)',
          'Tầng 4 — Giao vận (Transport)',
        ],
        correctIndex: 1,
        explanation:
          'Tầng Liên kết dữ liệu (L2) đóng khung Ethernet Frame gồm Header chứa địa chỉ MAC nguồn/đích và Trailer FCS (CRC) để phát hiện lỗi bit trên chặng cục bộ.',
        relatedBeatIndex: clampBeat(3),
      },
    ];
  }

  if (/self[\s-]*attention|transformer/i.test(hay)) {
    return [
      {
        id: 'quiz_attn_scale',
        kind: 'quiz',
        badge: 'Kiểm tra nhanh',
        prompt: 'Vì sao công thức Self-Attention phải chia tích vô hướng Q·Kᵀ cho √d_k trước khi đưa qua Softmax?',
        options: [
          'Tránh giá trị tích vô hướng quá lớn làm Softmax bão hòa và gradient bị triệt tiêu',
          'Để giảm số lượng token trong câu xuống còn một nửa',
          'Để biến ma trận trọng số thành ma trận đơn vị',
        ],
        correctIndex: 0,
        explanation:
          'Khi số chiều d_k lớn, phương sai của Q·Kᵀ tăng tỷ lệ theo d_k; chia cho √d_k chuẩn hóa phương sai về 1 giúp Softmax giữ phân phối mượt và ổn định khi huấn luyện.',
        relatedBeatIndex: clampBeat(2),
      },
    ];
  }

  if (/multi[\s-]*agent|đa\s*tác\s*tử/i.test(hay)) {
    return [
      {
        id: 'quiz_ma_time',
        kind: 'quiz',
        badge: 'Kiểm tra nhanh',
        prompt: 'Ba Worker độc lập mất lần lượt 3s, 5s và 4s. Khi Orchestrator chạy song song, tổng thời gian thực thi nhóm Worker bằng bao nhiêu?',
        options: ['12 giây (3 + 5 + 4)', '5 giây = max(3, 5, 4)', '4 giây (trung bình cộng)'],
        correctIndex: 1,
        explanation:
          'Khi 3 luồng chạy đồng thời không phụ thuộc nhau, tổng thời gian hoàn thành chỉ bị giới hạn bởi nhánh lâu nhất (critical path = 5s), tăng tốc 2.4× so với 12s tuần tự.',
        relatedBeatIndex: clampBeat(2),
      },
    ];
  }

  if (/hành tinh|planetary|willis/i.test(hay)) {
    return [
      {
        id: 'quiz_willis',
        kind: 'quiz',
        badge: 'Kiểm tra nhanh',
        prompt: 'Với z_s = 18 và z_r = 36, khi giữ cố định vành răng ngoài (ω_r = 0), tỷ số truyền giảm tốc ω_s / ω_c theo phương trình Willis bằng bao nhiêu?',
        options: ['2,00 : 1', '3,00 : 1', '1,50 : 1'],
        correctIndex: 1,
        explanation:
          'Từ ω_s·z_s + ω_r·z_r = ω_c(z_s + z_r), với ω_r = 0 ta có ω_s / ω_c = (z_s + z_r) / z_s = (18 + 36) / 18 = 3,00 : 1.',
        relatedBeatIndex: clampBeat(2),
      },
    ];
  }

  if (/vi sai|differential/i.test(hay)) {
    return [
      {
        id: 'quiz_diff',
        kind: 'quiz',
        badge: 'Kiểm tra nhanh',
        prompt: 'Khi ô tô vào cua, quy luật động học nào luôn được bảo toàn giữa tốc độ góc hai bánh xe ω_L, ω_R và lồng vi sai ω_c?',
        options: ['ω_L + ω_R = 2·ω_c', 'ω_L · ω_R = ω_c²', 'ω_L = ω_R = ω_c trong mọi tình huống'],
        correctIndex: 0,
        explanation:
          'Khi bánh trong giảm tốc Δω thì bánh ngoài tự động tăng tốc đúng Δω nhờ bánh răng hành tinh côn quay quanh trục riêng, giữ tổng ω_L + ω_R = 2·ω_c.',
        relatedBeatIndex: clampBeat(2),
      },
    ];
  }

  if (/op[\s-]*amp|khuếch đại thuật toán/i.test(hay)) {
    return [
      {
        id: 'quiz_opamp',
        kind: 'quiz',
        badge: 'Kiểm tra nhanh',
        prompt: 'Với mạch Op-Amp mắc đảo có R_f = 10 kΩ và R_in = 2 kΩ, hệ số khuếch đại điện áp G = V_out / V_in bằng bao nhiêu?',
        options: ['+5 (cùng pha)', '-5 (ngược pha 180°)', '-0,2 (suy giảm biên độ)'],
        correctIndex: 1,
        explanation:
          'Ở mạch khuếch đại đảo, điểm nút (-) là đất ảo (0V) nên G = -R_f / R_in = -10 / 2 = -5: biên độ gấp 5 lần và ngược pha 180° so với ngõ vào.',
        relatedBeatIndex: clampBeat(2),
      },
    ];
  }

  if (/ecg|điện tâm đồ/i.test(hay)) {
    return [
      {
        id: 'quiz_ecg',
        kind: 'quiz',
        badge: 'Kiểm tra nhanh',
        prompt: 'Trong một chu chuyển tim bình thường trên điện tâm đồ ECG, phức bộ QRS nhọn cao biểu thị quá trình điện sinh lý nào?',
        options: ['Khử cực tâm nhĩ', 'Khử cực tâm thất', 'Tái cực tâm thất'],
        correctIndex: 1,
        explanation:
          'Sóng P là khử cực tâm nhĩ, phức bộ QRS có biên độ lớn nhất do khối cơ tâm thất dày khử cực nhanh, còn sóng T là quá trình tái cực tâm thất.',
        relatedBeatIndex: clampBeat(1),
      },
    ];
  }

  if (/pipeline|xung nhịp|clock/i.test(hay)) {
    return [
      {
        id: 'quiz_cpu_pipe',
        kind: 'quiz',
        badge: 'Kiểm tra nhanh',
        prompt: 'Khi đường ống CPU Pipeline 5 tầng (IF–ID–EX–MEM–WB) đã nạp đầy lệnh và không có xung đột (hazard), thông lượng lý tưởng đạt mức nào?',
        options: [
          '1 lệnh hoàn tất mỗi chu kỳ xung nhịp (CPI ≈ 1)',
          '1 lệnh hoàn tất sau mỗi 5 chu kỳ xung nhịp',
          '5 lệnh hoàn tất cùng lúc trong tầng IF',
        ],
        correctIndex: 0,
        explanation:
          'Mỗi lệnh vẫn cần 5 tầng để đi hết đường ống, nhưng nhờ 5 lệnh gối đầu xử lý song song ở 5 tầng khác nhau nên sau khi đầy ống, mỗi nhịp Clock cho ra 1 lệnh xong.',
        relatedBeatIndex: clampBeat(2),
      },
    ];
  }

  // Universal fallback: build a crisp concept-sequence check straight from the project's actual beats!
  const beats = project.beats || [];
  if (beats.length >= 3) {
    const cleanTitle = (s: string) =>
      String(s || '')
        .replace(/^\s*(?:mốc|bước|phần|cảnh)?\s*\d+\s*[.:–—-]\s*/i, '')
        .trim();
    const first = cleanTitle(beats[0]?.title || 'Giai đoạn khởi đầu');
    const mid = cleanTitle(beats[Math.floor(beats.length / 2)]?.title || 'Giai đoạn xử lý');
    const last = cleanTitle(beats[beats.length - 1]?.title || 'Giai đoạn kết thúc');
    return [
      {
        id: 'quiz_flow_order',
        kind: 'quiz',
        badge: 'Kiểm tra nhanh',
        prompt: `Trong mô phỏng "${project.title}", diễn biến nào xảy ra ở giai đoạn kết thúc chu trình?`,
        options: [last, first, mid].map((s) => (s.length > 72 ? `${s.slice(0, 71)}…` : s)),
        correctIndex: 0,
        explanation:
          beats[beats.length - 1]?.narration ||
          `Chu trình đi tuần tự từ "${first}" qua "${mid}" rồi hoàn tất tại "${last}".`,
        relatedBeatIndex: beats.length - 1,
      },
    ];
  }

  return [];
}

export function buildSimulationChallenges(input: {
  project: LectureVideoProject;
  controls: SimControlMeta[];
  variants: SimVariantMeta[];
  activeVariant: string;
  customChallenges?: SimulationChallenge[];
}): SimulationChallenge[] {
  const out: SimulationChallenge[] = [];
  const seen = new Set<string>();
  const pushUnique = (c: SimulationChallenge | null | undefined) => {
    if (!c || !c.id || seen.has(c.id)) return;
    seen.add(c.id);
    out.push(c);
  };

  if (Array.isArray(input.customChallenges)) {
    for (const c of input.customChallenges.slice(0, 4)) pushUnique(c);
  }

  const hay = `${input.project.title} ${input.project.prompt || ''}`;
  const beatCount = Math.max(1, input.project.beats?.length || 1);

  if (!out.some((c) => c.kind === 'tune')) {
    pushUnique(pickSmartTuneChallenge(input.controls, hay, beatCount));
  }
  if (!out.some((c) => c.kind === 'variant')) {
    pushUnique(pickVariantChallenge(input.variants, beatCount));
  }
  if (!out.some((c) => c.kind === 'quiz')) {
    for (const q of pickDomainQuizzes(input.project)) {
      pushUnique(q);
      if (out.length >= 4) break;
    }
  }

  return out.slice(0, 4);
}
