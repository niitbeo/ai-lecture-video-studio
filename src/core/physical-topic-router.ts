/**
 * Zero-Token Physical-vs-Conceptual Topic Disambiguator
 *
 * Adapted & localized for Vietnamese + English university courses from Aaryan1524/Visualize router principles.
 * Prevents conceptual computer-science / math / soft-skill topics (Pomodoro, Mutex lock, Transformer
 * self-attention, Differential equations, LRU Cache, Log replication) from ever getting routed to
 * mechanical 3D CAD assemblies (`Cad3DViz` / `ThreeViz`), while routing real physical machines,
 * cutaways, fluid/thermal/optical lab apparatus cleanly to `Cad3DViz.assemble`, and routing cache,
 * queue, pipeline, ring-buffer, and multi-agent state mechanics to `AlgoViz.tactileRail`.
 */

export type PhysicalTopicRoute = 'cad-3d-physical' | 'tactile-2d-conceptual' | 'general';

export interface PhysicalTopicClassification {
  route: PhysicalTopicRoute;
  physicalScore: number;
  conceptualScore: number;
  tactileRailScore: number;
  matchedSignals: string[];
  recommendedEngine?: 'Cad3DViz.assemble' | 'AlgoViz.tactileRail';
}

interface WeightedSignal {
  id: string;
  weight: number;
  re: RegExp;
}

/**
 * High-priority conceptual disambiguators that explicitly outweigh stray physical homonyms
 * (e.g., "mutex lock" vs "pin tumbler lock", "Transformer self-attention" vs "power transformer",
 * "phương trình vi phân" vs "bộ vi sai ô tô", "search engine" vs "jet engine", "Pomodoro timer").
 */
const CONCEPTUAL_TRAP_SIGNALS: readonly WeightedSignal[] = [
  { id: 'trap:pomodoro', weight: 7, re: /\bpomodoro\b|quản (?:trị|lý) thời gian|kỹ năng mềm|thói quen học tập|\bkanban\b|\bscrum\b|\bagile\b/i },
  { id: 'trap:concurrency-lock', weight: 7, re: /\b(?:mutex|deadlock|semaphore|spinlock|rwlock|race condition|critical section)\b|khóa đồng bộ|đồng bộ luồng|tranh chấp tài nguyên|bế tắc tiến trình/i },
  { id: 'trap:transformer-ai', weight: 7, re: /\bself-?attention\b|\bmulti-?head attention\b|kiến trúc\s*transformer|transformer.*(?:attention|llm|nlp|token|encoder|decoder|mô hình ngôn ngữ|trí tuệ nhân tạo)|(?:attention|llm|nlp|mô hình ngôn ngữ).*transformer/i },
  { id: 'trap:diff-eq', weight: 7, re: /phương trình vi phân|vi phân bậc|đạo hàm riêng|differential equation|\b(?:ode|pde)\b/i },
  { id: 'trap:distributed-consensus', weight: 6, re: /\blog replication\b|\b(?:raft|paxos)\b|đồng thuận phân tán|sao chép nhật ký|bộ đồng thuận/i },
  { id: 'trap:software-engine', weight: 6, re: /\b(?:search|game|rule|template|regex|rendering|javascript|v8|query)\s+engine\b|công cụ tìm kiếm/i },
  { id: 'trap:conceptual-model', weight: 5, re: /tư duy (?:cố định|phát triển)|fixed mindset|growth mindset|tháp nhu cầu maslow|phễu aida|chiến lược marketing|hợp đồng dân sự|tố tụng/i },
];

/**
 * Tactile 2D conceptual mechanisms ideally rendered with `AlgoViz.tactileRail`
 * (switchboard strip + milled state rail + single-active-thread Bézier link + eviction drop-off).
 */
const TACTILE_RAIL_SIGNALS: readonly WeightedSignal[] = [
  { id: 'tactile:cache-eviction', weight: 6, re: /\b(?:lru|lfu|fifo|mru)\s*cache\b|\bcache\s*(?:eviction|hit|miss|line|replacement|policy)\b|bộ nhớ đệm\s*(?:lru|lfu|cache)|thuật toán thay thế trang|thay thế bộ nhớ đệm/i },
  { id: 'tactile:hash-ring-queue', weight: 5, re: /\b(?:hash\s*map|hash\s*table|ring\s*buffer|circular\s*buffer|message\s*queue|priority\s*queue|work\s*queue|deque)\b|bảng băm|bộ đệm vòng|hàng đợi thông điệp|hàng đợi ưu tiên|\b(?:kafka|rabbitmq)\b/i },
  { id: 'tactile:stack-queue', weight: 4, re: /(?:ngăn xếp|stack).*(?:hàng đợi|queue)|(?:hàng đợi|queue).*(?:ngăn xếp|stack)|\b(?:lifo|fifo)\b.*(?:ngăn xếp|hàng đợi|buffer|queue)/i },
  { id: 'tactile:cpu-pipeline', weight: 5, re: /\b(?:cpu|instruction)\s*pipeline\b|đường ống lệnh|pipeline\s*(?:5|năm)\s*tầng|fetch.*decode.*execute/i },
  { id: 'tactile:multi-agent', weight: 5, re: /\bmulti-?agent\b|điều phối tác tử|hệ đa tác tử|hàng đợi điều phối|task\s*scheduler|bộ lập lịch tiến trình|round-?robin\s*scheduling/i },
  { id: 'tactile:wait-queue-lock', weight: 4, re: /\b(?:mutex|semaphore|deadlock)\b.*(?:hàng đợi|queue|slot|luồng|thread|chờ)/i },
  { id: 'tactile:explicit', weight: 7, re: /\btactile\s*rail\b|\brecency\s*rail\b|AlgoViz\.tactileRail/i },
];

/**
 * Genuine physical 3D machines, cutaways, fluid/thermal/optical/acoustic apparatus
 * suited for `Cad3DViz.assemble` (Engine A CAD primitives + GLSL volumetric effects + studio clay PBR).
 */
const PHYSICAL_CAD_3D_SIGNALS: readonly WeightedSignal[] = [
  { id: 'phys:turbofan-jet', weight: 6, re: /động cơ phản lực|\bturbofan\b|\bturbojet\b|\bjet\s*engine\b|tuabin\s*(?:khí|phản lực|hơi|gió)|buồng đốt.*(?:máy nén|tuabin|cánh quạt)/i },
  { id: 'phys:venturi-fluid', weight: 6, re: /\bventuri\b|ống\s*venturi|hiệu ứng\s*bernoulli|\bbernoulli\b.*(?:ống|bình|xịt|dòng chảy|áp suất|vòi)|bình\s*xịt|atomizer|vòi\s*phun|bơm\s*(?:ly tâm|piston|thủy lực)/i },
  { id: 'phys:ice-piston', weight: 6, re: /động cơ đốt trong|động cơ\s*(?:v6|v8|4\s*kỳ|2\s*kỳ|piston|diesel|xăng|điện\s*3\s*pha|không đồng bộ)|xi-?lanh.*piston|piston.*xi-?lanh|trục\s*khuỷu|trục\s*cam|xupap/i },
  { id: 'phys:gear-drivetrain', weight: 5, re: /bộ\s*vi\s*sai(?:\s*ô\s*tô|\s*cầu\s*xe)?|hộp\s*số\s*(?:cơ|tự động|hành tinh)|bánh\s*răng\s*(?:hành tinh|ăn khớp|côn|trụ)|hệ\s*thống\s*treo|giảm\s*xóc|lò\s*xo\s*giảm\s*xóc|phanh\s*đĩa|bộ\s*ly\s*hợp/i },
  { id: 'phys:mechanical-lock-watch', weight: 6, re: /khóa\s*chốt\s*cơ|ổ\s*khóa\s*(?:chốt|cơ|chìa)|\bpin\s*tumbler\b|đồng\s*hồ\s*cơ|bộ\s*thoát\s*đồng\s*hồ|\bescapement\b/i },
  { id: 'phys:power-transformer-battery', weight: 5, re: /máy\s*biến\s*áp(?:\s*(?:tăng áp|hạ áp|cuộn dây|lõi thép))?|\bpower\s*transformer\b|pin\s*lithium(?:-?ion)?|tế\s*bào\s*nhiên\s*liệu|\bfuel\s*cell\b|lò\s*phản\s*ứng\s*hạt\s*nhân/i },
  { id: 'phys:aero-optics-rocket', weight: 5, re: /cánh\s*máy\s*bay|\bairfoil\b|động cơ\s*tên\s*lửa|vòi\s*phun\s*(?:laval|siêu thanh)|kính\s*hiển\s*vi|ống\s*kính\s*máy\s*ảnh|thấu\s*kính\s*hội\s*tụ.*3d/i },
  { id: 'phys:bridge-truss-3d', weight: 6, re: /cầu\s*(?:dây\s*văng|treo|giàn(?:\s*thép)?|vòm|cáp)|giàn\s*(?:thép|không gian)\s*3d|mố\s*trụ\s*cầu.*3d|kết\s*cấu\s*cầu.*(?:3d|chịu\s*tải|dây\s*văng|giàn)/i },
  { id: 'phys:cutaway-hardware', weight: 4, re: /(?:mặt\s*cắt|cắt\s*mở|xuyên\s*thấu)\s*(?:3d|cad)?.*(?:động cơ|tuabin|máy\s*nén|bình\s*(?:xịt|chứa|áp)|bơm|van\s*tim|(?<![\p{L}\p{N}])ống\s*(?:dẫn|venturi|hút)|cơ cấu|cơ khí)|Cad3DViz/iu },
  { id: 'phys:organ-3d', weight: 4, re: /van\s*tim\s*(?:3d|mặt cắt|cấu tạo)|ti\s*thể\s*atp\s*synthase|cấu tạo\s*3d.*(?:tim|phổi|tai trong|ốc tai)/i },
];

export function classifyPhysicalVsConceptualTopic(text: string): PhysicalTopicClassification {
  const normalized = (text || '').trim();
  if (!normalized) {
    return {
      route: 'general',
      physicalScore: 0,
      conceptualScore: 0,
      tactileRailScore: 0,
      matchedSignals: [],
    };
  }

  let physicalScore = 0;
  let conceptualTrapScore = 0;
  let tactileRailScore = 0;
  const matchedSignals: string[] = [];

  for (const sig of CONCEPTUAL_TRAP_SIGNALS) {
    if (sig.re.test(normalized)) {
      conceptualTrapScore += sig.weight;
      matchedSignals.push(sig.id);
    }
  }
  for (const sig of TACTILE_RAIL_SIGNALS) {
    if (sig.re.test(normalized)) {
      tactileRailScore += sig.weight;
      matchedSignals.push(sig.id);
    }
  }
  for (const sig of PHYSICAL_CAD_3D_SIGNALS) {
    if (sig.re.test(normalized)) {
      physicalScore += sig.weight;
      matchedSignals.push(sig.id);
    }
  }

  const conceptualScore = conceptualTrapScore + tactileRailScore;

  // Priority 1: Explicit tactile-rail data/system structures (Cache, Queue, Ring Buffer, Pipeline, Multi-Agent)
  if (tactileRailScore >= 4 && tactileRailScore >= physicalScore) {
    return {
      route: 'tactile-2d-conceptual',
      physicalScore,
      conceptualScore,
      tactileRailScore,
      matchedSignals,
      recommendedEngine: 'AlgoViz.tactileRail',
    };
  }

  // Priority 2: Conceptual trap (Pomodoro, Mutex/Deadlock, Transformer AI, Differential Equations, Log Replication)
  // blocks accidental physical 3D routing unless physical evidence is overwhelmingly higher.
  if (conceptualTrapScore >= 5 && physicalScore <= conceptualScore) {
    return {
      route: tactileRailScore >= 4 ? 'tactile-2d-conceptual' : 'general',
      physicalScore,
      conceptualScore,
      tactileRailScore,
      matchedSignals,
      recommendedEngine: tactileRailScore >= 4 ? 'AlgoViz.tactileRail' : undefined,
    };
  }

  // Priority 3: Genuine physical 3D CAD machine / cutaway / lab apparatus
  if (physicalScore >= 4 && physicalScore > conceptualScore) {
    return {
      route: 'cad-3d-physical',
      physicalScore,
      conceptualScore,
      tactileRailScore,
      matchedSignals,
      recommendedEngine: 'Cad3DViz.assemble',
    };
  }

  return {
    route: 'general',
    physicalScore,
    conceptualScore,
    tactileRailScore,
    matchedSignals,
  };
}
