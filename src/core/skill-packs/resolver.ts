import { CORE_PEDAGOGY_KERNEL_VI, DOMAIN_SKILL_PACKS } from './packs';
import type { BeatDataRequirements, BeatVisualPlan, DomainPackId, DomainSkillPack, PedagogicalGoal } from './types';

function matchPackFromText(raw: string): DomainPackId | null {
  const hay = raw.normalize('NFC').toLowerCase().trim();
  if (!hay) return null;

  // 1. Foreign Language (English / Chinese / Japanese) — checked first with strict negative guards against programming languages
  if (
    !/ngôn ngữ lập trình|mô hình ngôn ngữ|\bllm\b|\bnlp\b|xử lý ngôn ngữ tự nhiên/.test(hay) &&
    /tiếng trung|hán ngữ|chữ hán|pinyin|hsk|thanh điệu|tiếng anh|ngoại ngữ|ielts|toeic|ngữ pháp|tiếng nhật|tiếng hàn|ngôn ngữ anh|ngôn ngữ trung|ngôn ngữ nhật|eng-?biz|business english|vocabulary|grammar|phonetics|\bipa\b|phát âm/.test(
      hay,
    )
  ) {
    return 'foreign-language';
  }

  // 2. Electrical & Electronics (checked before CS/AI so circuit/wave/PLC/vi mạch stay in electrical-electronics!)
  if (
    /điện tử|kỹ thuật điện|vi mạch|bán dẫn|mạch điện|mạch xoay chiều|mạch một chiều|tự động hóa|vi điều khiển|viễn thông|oscilloscope|\brlc\b|transistor|diode|op-?amp|khuếch đại|\bpwm\b|\bplc\b|tín hiệu số|tín hiệu tương tự|xung nhịp|máy biến áp|động cơ điện|hệ thống điện|truyền tải điện|lưới điện|cảm biến điện|electronics|circuit|signal processing/.test(
      hay,
    )
  ) {
    return 'electrical-electronics';
  }

  // 3. CS / IT / Networking / Programming / AI / Databases
  if (
    /tìm kiếm nhị phân|binary search|thuật toán|cntt|công nghệ thông tin|\bit\b|tin học|khoa học máy tính|hệ quản trị cơ sở dữ liệu|cơ sở dữ liệu|\bcsdl\b|\bdbms\b|\bsql\b|database|lập trình|kiến trúc hệ thống|kiến trúc phần mềm|kiến trúc máy tính|mạng máy tính|mạng con|\bcidr\b|subnet|ipv4|ipv6|firewall|tường lửa|router|switch|\bdns\b|\bdhcp\b|\btcp\b|\budp\b|\bosi\b|\bhttp\b|\btls\b|\bvpn\b|gói tin|định tuyến|đệ quy|call stack|\bstack\b|\bheap\b|con trỏ|bộ nhớ|cấu trúc dữ liệu|giải thuật|thuật toán|big-?o|hệ điều hành|deadlock|b-?tree|transaction|\bacid\b|học máy|trí tuệ nhân tạo|machine learning|deep learning|cây quyết định|decision tree|transformer|attention|embedding|vector|\brag\b|\bllm\b|\bagent\b|neural|nơ-?ron|heuristic|\bbfs\b|\bdfs\b|an ninh mạng|python|java|javascript|typescript|c\+\+|rust|golang|docker|kubernetes|github|\bgit\b|microservices|redis|api gateway|cloud|backend|frontend/.test(
      hay,
    )
  ) {
    return 'cs-ai';
  }

  // 4. Civil Engineering, Bridges & Roads, Construction Project Management (checked before Architecture so cầu đường / kết cấu / QLDA go here!)
  // Guard against Logistics / Supply Chain multimodal transport ("đường bộ – đường biển") so it routes to finance-econ!
  if (
    !/logistics|chuỗi cung ứng|supply chain|incoterms|cross-?docking|xuất nhập khẩu/.test(hay) &&
    /xây dựng|cầu đường|giao thông|hạ tầng|áo đường|đường bộ|cao tốc|nút giao|thoát nước|cấp nước|hào kỹ thuật|thiết kế cầu|dầm cầu|mố cầu|trụ cầu|nhịp cầu|cầu bê tông|cầu thép|lrfd|tcvn|kết cấu|cơ học kết cấu|sức bền vật liệu|nền móng|cọc|bê tông|cốt thép|địa kỹ thuật|thi công|dự toán|quản lý dự án|\bcpm\b|\bevm\b|\bboq\b|gantt|thủy lực|civil engineering|highway|bridge|structural|concrete|rebar/.test(
      hay,
    )
  ) {
    return 'civil-construction';
  }

  // 5. Architecture, Interior Design & Graphic Design
  if (
    /kiến trúc|quy hoạch|đô thị|nội thất|thiết kế đồ họa|đồ họa|đồ hoạ|mỹ thuật|typography|branding|nhận diện thương hiệu|moodboard|indochine|scandinavian|phối màu|60-30-10|wcag|bezier|không gian sống|mặt bằng|giếng trời|thông gió|lam chắn nắng|chiếu sáng|nhà ống|mật độ xây dựng|khoảng lùi|poster|layout|ui\/ux|ux design|graphic design|interior|architecture/.test(
      hay,
    )
  ) {
    return 'architecture-design';
  }

  // 6. Tourism & Hospitality (checked before Finance so tour costing / hotel RevPAR stay in tourism!)
  if (
    /du lịch|khách sạn|nhà hàng|lữ hành|hướng dẫn viên|tour|di sản|ẩm thực|bàn tiệc|revpar|buồng phòng|lễ tân|hospitality|resort|tourism|travel|hotel/.test(
      hay,
    )
  ) {
    return 'tourism-hospitality';
  }

  // 7. Economics, Accounting, Business Administration, Finance & Banking, Logistics & Supply Chain
  if (
    /kế toán|kiểm toán|định khoản|bút toán|chữ t kế toán|tài khoản chữ t|bảng cân đối|lưu chuyển tiền tệ|điểm hòa vốn|\bbep\b|khấu hao|giá thành|tài chính|ngân hàng|\bnhtw\b|\bnhtm\b|\bcbdc\b|tiền tệ|tiền mặt|tiền gửi|khối tiền|chính sách tiền tệ|thanh toán|ngoại hối|tỷ giá|dự trữ bắt buộc|tín dụng|chứng khoán|cổ phiếu|trái phiếu|vn-index|kinh tế|qtkd|quản trị kinh doanh|quản trị chiến lược|quản trị vận hành|quản trị tài chính|marketing|\bswot\b|\bpestel\b|porter|balanced scorecard|\bbsc\b|\bkpi\b|lạm phát|lãi kép|cung cầu|lãi suất|dòng tiền|\bnpv\b|\birr\b|\bwacc\b|đầu tư|thuế|doanh nghiệp|incoterms|logistics|chuỗi cung ứng|supply chain|\bscm\b|bullwhip|hiệu ứng roi da|\beoq\b|\brop\b|tồn kho|kho bãi|cross-?docking|vận tải đa phương thức|xuất nhập khẩu|\bfob\b|\bcif\b|\bddp\b|\bexw\b|accounting|finance|banking|monetary|economics/.test(
      hay,
    )
  ) {
    return 'finance-econ';
  }

  return null;
}

export function isValidDomainPackId(value?: string | null): value is DomainPackId {
  return Boolean(value && value in DOMAIN_SKILL_PACKS);
}

// Keep persisted plans readable without offering obsolete API names to the model.
const legacy:ReadonlyMap<string,string> = new Map([
  ['PhysicsViz.circuitSim','PhysicsViz.circuit'], ['AlgoViz.sortingBars','AlgoViz.arraySort'],
  ['AlgoViz.neuralLayer','AlgoViz.neuralNet'], ['AlgoViz.memoryBlocks','AlgoViz.memoryMap'],
  ['MathViz.coordinatePlane','MathViz.createAxes2D'], ['MathViz.graph2D','MathViz.createAxes2D'],
  ['MathViz.functionPlot','MathViz.plotFunction'], ['MathViz.matrixTransform','MathViz.drawMatrixGrid'],
  ['LangViz.conjugationMatrix','LangViz.conjugationBoard'],
]);
export function canonicalPackEngine(id:string){return legacy.get(id.trim()) ?? id.trim();}

// The general pack also serves faculties without a dedicated pack. Expose their
// specialist APIs only for matching subjects. Never mutate the shared pack.
function academicPack(topic:string):DomainSkillPack {
  const pack=DOMAIN_SKILL_PACKS['general-academic'];
  const extra:string[]=[];
  if (/di truyền|kiểu gen|phép lai|giao tử|alen|punnett/iu.test(topic))
    extra.push('BioMedViz.punnettSquare');
  if (/y khoa|y học|y sinh|sinh học|dược|điện tâm đồ|\becg\b|xináp|synap|màng tế bào|bán thải/iu.test(topic))
    extra.push('BioMedViz.ecgMonitor','BioMedViz.cellMembrane','BioMedViz.synapse','BioMedViz.pkCurve');
  if (/h[oó]a học|hoá học|phân tử|nguyên tử|liên kết hoá|\b(?:dna|adn)\b/iu.test(topic))
    extra.push('ChemViz.molecule','ChemViz.reaction','ChemViz.bohrAtom','ChemViz.dnaHelix');
  if (!extra.length) return pack;
  return {...pack,allowedEngines:[...pack.allowedEngines,...extra],
    forbiddenEngines:pack.forbiddenEngines.filter(e=>!extra.includes(e)),
    storyboardCatalogVi:pack.storyboardCatalogVi+'\n- Chỉ dùng khi đúng mô hình trong nguồn: '+extra.join(', ')+'.'};
}

/**
 * Deterministic zero-token Skill-Pack Resolver.
 * Priority: explicitPackId -> user-selected domain -> projectTitle -> contentHint -> general-academic.
 */
export function resolveDomainSkillPack(input: {
  explicitPackId?: string | null;
  domain?: string | null;
  projectTitle?: string | null;
  contentHint?: string | null;
}): DomainSkillPack {
  const subject=[input.domain,input.projectTitle,input.contentHint].filter(Boolean).join(' ').normalize('NFC');
  if (input.explicitPackId==='general-academic') return academicPack(subject);
  if (isValidDomainPackId(input.explicitPackId)) {
    return DOMAIN_SKILL_PACKS[input.explicitPackId];
  }

  const cleanDomain = (input.domain || '').trim();
  // Combined catalogue labels contain keywords for several different disciplines.
  const topic = [input.projectTitle, input.contentHint].filter(Boolean).join(' ').normalize('NFC');
  if (/^(?:cs-general|cntt.*điện tử)$/i.test(cleanDomain)) {
    const electrical = matchPackFromText(topic) === 'electrical-electronics' ||
      /điện trở|định luật ôm|điện áp|dòng điện|mắc song song/i.test(topic);
    return DOMAIN_SKILL_PACKS[electrical ? 'electrical-electronics' : 'cs-ai'];
  }
  if (/^(?:physics-eng|Khoa học, Vật lý & Kỹ thuật)$/i.test(cleanDomain) &&
      /vận tốc|chuyển động|quỹ đạo|gia tốc|động học/i.test(topic) && !/kết cấu|xây dựng|dầm cầu/i.test(topic)) {
    return DOMAIN_SKILL_PACKS['general-academic'];
  }
  if (/y khoa|y học|sinh học|hóa học|hoá học|dược học|^bio-med/i.test(cleanDomain)) return academicPack(subject);
  const isGenericDomain =
    !cleanDomain ||
    /^auto$/i.test(cleanDomain) ||
    /tự động|giáo dục\s*&\s*khoa học|đa ngành|chung/i.test(cleanDomain);

  if (!isGenericDomain) {
    const byDomain = matchPackFromText(cleanDomain);
    if (byDomain) return DOMAIN_SKILL_PACKS[byDomain];
  }

  if (input.projectTitle?.trim()) {
    const byTitle = matchPackFromText(input.projectTitle);
    if (byTitle) return DOMAIN_SKILL_PACKS[byTitle];
  }

  if (input.contentHint?.trim()) {
    const byHint = matchPackFromText(input.contentHint);
    if (byHint) return DOMAIN_SKILL_PACKS[byHint];
  }

  return academicPack(subject);
}

export function isEngineAllowedInPack(pack: DomainSkillPack, engineId: string): boolean {
  const clean = canonicalPackEngine(engineId);
  if (!clean) return false;
  if (clean === 'custom-svg-metaphor') return true;
  if (pack.forbiddenEngines.includes(clean)) return false;
  // Also guard by vendor prefix for forbidden families (e.g. any LangViz.* or HanziViz.* when forbidden)
  const prefix = clean.split('.')[0];
  if (prefix && pack.forbiddenEngines.some((f) => f.startsWith(`${prefix}.`))) {
    // Only allow if explicitly listed in allowedEngines (e.g. PhysicsViz.vectorDiagram in electrical/general)
    return pack.allowedEngines.includes(clean);
  }
  return pack.allowedEngines.includes(clean);
}

export function isDslAllowedInPack(
  pack: DomainSkillPack,
  dslId: string,
  dataReq?: Partial<BeatDataRequirements>,
): boolean {
  const clean = dslId.replace(/^dsl:/, '').trim();
  if (!clean) return false;
  if (pack.forbiddenDslTemplates.includes(clean)) return false;
  if (!pack.allowedDslTemplates.includes(clean)) return false;
  // Data-requirement semantic guards (zero regex!)
  if ((clean === 'live-code-sim' || clean === 'code-diff-terminal') && dataReq?.hasExplicitCode === false) {
    return false;
  }
  if (clean === 'echarts-compare' && dataReq?.hasNumericData === false) {
    return false;
  }
  return true;
}

/**
 * Same-Family Recovery: returns a guaranteed in-domain deterministic fallback primitive
 * matching the beat's pedagogical goal — NEVER returns cross-genre `pitfall-track` or `matrix-2x2`!
 */
export function resolveSameFamilyFallback(
  pack: DomainSkillPack,
  goal?: PedagogicalGoal,
  dataReq?: Partial<BeatDataRequirements>,
): string | null {
  const candidate = goal ? pack.sameFamilyFallback[goal] : undefined;
  if (candidate) {
    if (candidate === 'live-code-sim' && dataReq?.hasExplicitCode === false) {
      return pack.sameFamilyFallback.mechanism ?? pack.allowedDslTemplates[0] ?? null;
    }
    if (candidate === 'echarts-compare' && dataReq?.hasNumericData === false) {
      return pack.sameFamilyFallback.comparison ?? pack.allowedDslTemplates[0] ?? null;
    }
    return candidate;
  }
  return pack.allowedDslTemplates[0] ?? null;
}

/**
 * Normalizes and validates an LLM-emitted BeatVisualPlan against the active Skill Pack.
 * Guarantees mathematically that no forbidden cross-domain primitive can leak downstream.
 */
export function sanitizeBeatVisualPlan(
  raw: unknown,
  pack: DomainSkillPack,
): BeatVisualPlan | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  const rawPrimitive = typeof obj.visualPrimitive === 'string' ? obj.visualPrimitive.trim() : '';
  const rawGoal = typeof obj.pedagogicalGoal === 'string' ? obj.pedagogicalGoal.trim() : 'mechanism';
  const validGoals: PedagogicalGoal[] = [
    'mechanism',
    'comparison',
    'data-evidence',
    'code-trace',
    'hierarchy',
    'vocabulary',
    'dialogue',
    'blueprint',
    'circuit-signal',
    'financial-ledger',
    'metaphor',
    'summary',
  ];
  const pedagogicalGoal: PedagogicalGoal = validGoals.includes(rawGoal as PedagogicalGoal)
    ? (rawGoal as PedagogicalGoal)
    : 'mechanism';

  const rawData = (obj.dataRequirements && typeof obj.dataRequirements === 'object'
    ? obj.dataRequirements
    : {}) as Record<string, unknown>;
  const dataRequirements: BeatDataRequirements = {
    hasNumericData: Boolean(rawData.hasNumericData),
    hasExplicitCode: Boolean(rawData.hasExplicitCode),
    hasDiagramStructure: Boolean(rawData.hasDiagramStructure),
  };

  let visualPrimitive = canonicalPackEngine(rawPrimitive);
  const allowedAsEngine = isEngineAllowedInPack(pack, visualPrimitive);
  const allowedAsDsl = isDslAllowedInPack(pack, visualPrimitive, dataRequirements);
  if (!allowedAsEngine && !allowedAsDsl) {
    visualPrimitive =
      resolveSameFamilyFallback(pack, pedagogicalGoal, dataRequirements) ?? 'custom-svg-metaphor';
  }

  // Guard SimViz.isotypeGrid / ECharts without numeric data
  if (
    !dataRequirements.hasNumericData &&
    (visualPrimitive === 'SimViz.isotypeGrid' || visualPrimitive === 'echarts-compare')
  ) {
    visualPrimitive =
      resolveSameFamilyFallback(pack, 'comparison', dataRequirements) ?? 'custom-svg-metaphor';
  }

  // Guard code tools without explicit code
  if (
    !dataRequirements.hasExplicitCode &&
    (visualPrimitive === 'live-code-sim' ||
      visualPrimitive === 'code-diff-terminal' ||
      visualPrimitive === 'AlgoViz.codeStepper')
  ) {
    visualPrimitive =
      resolveSameFamilyFallback(pack, dataRequirements.hasDiagramStructure ? 'hierarchy' : 'mechanism', dataRequirements) ??
      'custom-svg-metaphor';
  }

  const isTypedCompiler = pack.typedCompilers.includes(visualPrimitive.replace(/^dsl:/, ''));
  const lane =
    obj.lane === 'typed-compiler' && isTypedCompiler
      ? 'typed-compiler'
      : isTypedCompiler && obj.lane !== 'creative-sandbox'
        ? 'typed-compiler'
        : 'creative-sandbox';

  return {
    domainPackId: pack.id,
    lane,
    visualPrimitive,
    pedagogicalGoal,
    dataRequirements,
    metaphorConcept:
      typeof obj.metaphorConcept === 'string' && obj.metaphorConcept.trim()
        ? obj.metaphorConcept.trim().slice(0, 220)
        : undefined,
  };
}

/**
 * Compact Storyboard prompt block scoped ONLY to the active Skill Pack (~1.8k–2.5k chars instead of 15k+ God Prompt!).
 */
export function buildScopedStoryboardCatalog(pack: DomainSkillPack): string {
  return [
    `=== GÓI KỸ NĂNG NGÀNH ĐANG BẬT: ${pack.labelVi} (packId="${pack.id}") ===`,
    CORE_PEDAGOGY_KERNEL_VI,
    '',
    pack.storyboardCatalogVi,
    '',
    `CẤM CHÉO NGÀNH: TUYỆT ĐỐI KHÔNG chọn bất kỳ công cụ nào ngoài danh sách của gói "${pack.id}" ở trên.`,
  ].join('\n');
}

/**
 * Focused H5 craft brief scoped ONLY to the active Skill Pack (~800–1.2k chars).
 */
export function buildScopedH5DomainBrief(pack: DomainSkillPack): string {
  return [
    `=== HỒ SƠ CHUYÊN NGÀNH ĐANG ÁP DỤNG: ${pack.labelVi} (${pack.id}) ===`,
    pack.h5CraftGuideVi,
  ].join('\n');
}
