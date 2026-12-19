import {asksForFreeBody,subjectTaskMatches} from './subject-models';
import {visualRequirement, representationIssues, diagramRules} from './visual-semantics';
import {RELATION_TOPIC,relationSource,relationEngine} from './relation-flow-source';
import {CASHFLOW_TOPIC,cashflowSource} from './cashflow-source';
import {MARKET_TOPIC,marketSource} from './market-source';
import {requestedWhiteboard} from './whiteboard-source';
import {h5DelimitedFormulas} from './h5-formula-source';
import {rootSurfaceSource} from './root-surface-source';
import { groupedQuantitySource, groupEngineForScene } from './grouped-quantity-source';
import {STEP_TOPIC,expectedStepForScene} from './step-response-source';
import {supportsBodeModel} from './bode-source';
import {DIGITAL_TIMING_TOPIC} from './wave-timing-source';
import {declaresBezierControls} from './h5-learning-controls';
import {planeProjectionSource} from './plane-projection-source';
import { oscilloscopeSource } from './oscilloscope-source';
import { sourceCpmTable } from './cpm-source';
import { sourceEvmTable } from './evm-source';
import { metricChartTable } from './metric-chart-source';
import {chooseLearningRepresentation,representationDirective,auditRepresentation,type LearningRepresentation} from './learning-representation';
import { VENDOR_REGISTRY } from './vendor-registry';
import type { VideoBeat, BeatStageShell, BeatSimulationFamily } from './video-dsl';

/** Subject evidence is scene-local. A faculty label alone never licenses an unrelated simulator. */
export const SUBJECT_LIBRARY_RULES: ReadonlyArray<{ globals: readonly string[]; evidence: RegExp; checksVi: string }> = [
  { globals:['MathViz'], evidence:/toán|đồ thị.{0,45}(?:hòa vốn|hoà vốn|vị trí|giao điểm)|đồ thị tọa độ|đồ thị vận tốc|đạo hàm|tích phân|hàm số|tiếp tuyến|riemann|ma trận|vectơ|hình chóp|hình hộp|đường chéo không gian|vuông góc với (?:cả )?mặt phẳng|tam giác vuông|pythagor|tứ diện|lăng trụ|hình học|mặt căn bậc hai|miền xác định|square.root surface|oxyz|phương trình|công thức\s*nghiệm|định lý\s*bayes|xác suất\s*(?:có\s*điều\s*kiện|hậu\s*nghiệm|giao)|hoàn thành\s*bình phương|khai\s*căn|đại số|lượng giác/i, checksVi:'Đối chiếu hàm/công thức, miền xác định, hệ trục, đơn vị và kết quả; không dùng đồ thị mẫu thay dữ liệu nguồn.' },
  { globals:['WaveViz'], evidence:DIGITAL_TIMING_TOPIC, checksVi:'Đối chiếu từng hàng, mức logic, cực tính cạnh và nhãn bus theo bản ghi thời gian.' },
  { globals:['PhysicsViz'], evidence:/vật lý|vận tốc|mạch|điện|điện trở|dao động|lực|động cơ|sóng|pid|bode|mosfet|pwm|i2c|spi|uart|dầm|nhiệt/i, checksVi:'Ghi giả thiết, đơn vị và điều kiện biên; phân biệt sơ đồ minh họa với kết quả tính từ tham số.' },
  { globals:['ChemViz'], evidence:/hóa học|phân tử|nguyên tử|electron|phản ứng|hóa trị|adn|dna|arn|bazơ|h2o|ch4|c6h6/i, checksVi:'Đối chiếu nguyên tố, liên kết, hệ số phản ứng và nhãn; không coi quỹ đạo trang trí là mô hình lượng tử chính xác.' },
  { globals:['BioMedViz'], evidence:/y học|sinh học|tế bào|sinh lý|thuốc|liều|dược|tim|ecg|ekg|synap|xináp|thần kinh|thụ thể|màng|bán thải/i, checksVi:'Bám nguồn về cấu trúc/quá trình, đơn vị và giả thiết; mô hình minh họa không phải công cụ chẩn đoán hoặc kê liều.' },
  { globals:['CivilViz'], evidence:/xây dựng|cầu đường|cốt thép|bê tông|dầm|kết cấu|đường bộ|mặt đường|áo đường|giao thông|thủy lực|cấp nước|thoát nước/i, checksVi:'Giữ kích thước, tải trọng, vật liệu, đơn vị và tiêu chuẩn theo nguồn; tiến độ animation không được biến thành kết quả kỹ thuật.' },
  { globals:['ProjectViz'], evidence:/dự án|tiến độ|đường găng|cpm|gantt|evm|cpi|spi|bóc tách|dự toán|boq/i, checksVi:'Đối chiếu quan hệ phụ thuộc, thời lượng, chi phí và phép tính; không tự thêm công việc hoặc số liệu.' },
  { globals:['FinanceViz'], evidence:/tài chính|kế toán|định khoản|tài khoản chữ t|kinh tế|tiền|ngân hàng|ngân sách|doanh thu|dòng vốn|nợ.*có|có.*nợ|bút toán|lãi|npv|irr|cung.*cầu|cầu.*cung|cổ phiếu|chứng khoán|incoterms|fob|cif|ddp|exw|sankey/i, checksVi:'Đối chiếu đơn vị tiền, kỳ tính, dấu dòng tiền, tổng Nợ/Có; biểu đồ không tự tạo dự báo.' },
  { globals:['HospitalityViz'], evidence:/du lịch|khách sạn|nhà hàng|tour|revpar|adr|occupancy|công suất phòng|giá phòng|doanh thu phòng|bàn tiệc|fine.dining|pax|foc/i, checksVi:'Giữ số khách/phòng, đơn vị, kỳ tính và quy tắc nghiệp vụ của nguồn; kiểm lại công thức KPI.' },
  { globals:['GeoViz'], evidence:/bản đồ (?:địa|thế giới|tuyến|hành trình|du lịch|việt nam)|tuyến (?:di sản|du lịch|hành trình|đường|kết nối|miền)|hành trình (?:du lịch|di sản|miền|xuyên)|địa điểm du lịch|điểm đến|đèo hải vân|vĩ độ.{0,24}kinh độ|địa lý|địa lí|đường bay|quy hoạch|đô thị|zoning|tod|metro/i, checksVi:'Đối chiếu địa danh, tọa độ, tỷ lệ và chú giải; không tự đoán khoảng cách hoặc ranh giới.' },
  { globals:['HanziViz'], evidence:/chữ hán|hán ngữ|tiếng trung|pinyin|hsk|thanh điệu|bút thuận/i, checksVi:'Dùng dữ liệu nét/phiên âm đúng chữ trong nguồn; kiểm thứ tự nét và thanh điệu, không tạo chữ thay thế. KHÔNG dùng ô điền tự chữ Hán (HanziViz.mount) cho bài hội thoại/ngữ pháp Tiếng Nhật!' },
  { globals:['LangViz'], evidence:/tiếng anh|tiếng trung|tiếng nhật|tiếng hàn|ngoại ngữ|ngữ pháp|chính tả|spelling|viết hoa|capitaliz|danh từ riêng|danh từ chung|homonym|đồng âm|từ dễ (?:gây )?nhầm|confusing words|tiền tố|hậu tố|prefix|suffix|lỗi sai|sửa lỗi|biên tập|exercise|số nhiều|plural|sáo ngữ|clich[eé]|từ vựng|vocab|từ điển|dictionary|mnemonic|flashcard|mệnh đề|câu cụt|mảnh câu|câu chạy|run-on|fragment|comma splice|fused sentence|cụm giới từ|chủ ngữ|động từ|tân ngữ|trợ từ|thì\b|tense|hội thoại|dialogue|giao tiếp|gọi món|phỏng vấn|chào hỏi|tự giới thiệu|kanji|bộ thủ|chữ hán|pitch accent|cao độ|furigana|pinyin|\bipa\b|romaji|hiragana|katakana|fanboys|gerund|infinitive|business english|sentence writing|writing basics|english|japanese|chinese|[\u3040-\u30ff\u4e00-\u9fff]/i, checksVi:'Giữ nguyên câu gốc, phiên âm IPA/Pinyin/Furigana và ví dụ bám đúng giáo trình; ưu tiên thao tác trực tiếp trên câu thật thay vì hộp sơ đồ IT.' },
  { globals:['AlgoViz'], evidence:/thuật toán|lập trình|code|sql|select|join|commit|rollback|python|java|theo dõi biến|biến số|mảng|cây|bfs|dfs|dijkstra|neuron|nơ.?ron|neural|perceptron|relu|sigmoid|git|docker|terminal|cache|lru|lfu|bộ nhớ đệm|hàng đợi|queue|stack|ngăn xếp|ring\s*buffer|pipeline|multi-?agent|điều phối tác tử|hash\s*map|bảng băm|mutex|deadlock|semaphore|\btcp\b|\btls\b|\bssl\b|handshake|bắt tay|\bhttp\b|\bgrpc\b|\boauth\b|\bjwt\b|webhook|api\s*gateway|microservice|client|server|router|gói tin|giao thức|\braft\b|\bpaxos\b|retry|backoff/i, checksVi:'Đối chiếu chương trình và dữ liệu đầu vào/đầu ra bằng ca chuẩn; tô dòng code không đồng nghĩa đã thực thi chương trình.' },
  { globals:['DesignViz'], evidence:/thiết kế|đồ họa|đồ hoạ|màu|typography|bezier|bézier|casteljau|font|chữ|bố cục|wcag|poster|logo|grid/i, checksVi:'Giữ thông số hình học/màu/tỷ lệ; kiểm phép tính riêng nếu hiển thị tương phản hoặc nội suy.' },
  { globals:['InteriorViz','SketchViz'], evidence:/nội thất|kiến trúc|mặt bằng|không gian|giếng trời|thông gió|kính|kelvin|chiếu sáng|vật liệu|phối cảnh|tỷ lệ|tỉ lệ|điểm tụ|bóng đổ|mỹ thuật|hình họa/i, checksVi:'Giữ kích thước, tỷ lệ, vật liệu và giả thiết; phân biệt hình minh họa với tính toán chiếu sáng/kết cấu.' },
  { globals:['Cyber3DViz'], evidence:/3d|ba chiều|mạng|network|osi|7\s*tầng|phân\s*tầng|đóng\s*gói\s*dữ\s*liệu|\btcp\b|\btls\b|\bssl\b|\budp\b|handshake|bắt tay|\bhttp\b|\bgrpc\b|\bdns\b|\bcdn\b|\boauth\b|\bjwt\b|api\s*gateway|microservice|client|server|router|nat|gói tin|giao thức|cloud|kubernetes|\bk8s\b|docker|load\s*balancer|cân bằng tải|\braft\b|\bpaxos\b|cache|lru|lfu|bộ nhớ đệm|hash\s*map|bảng băm|queue|stack|ring\s*buffer|pipeline|multi[\s-]*agent|đa\s*tác\s*tử|điều\s*phối|transformer|self[\s-]*attention|attention|softmax|tensor|token|rag|llm|vector\s*db|embedding|mạng\s*nơ[\s-]*ron|neural|ai/i, checksVi:'Dùng các khối kính mờ và luồng gói tin có nhãn rõ ràng bám đúng giao thức/thuật toán nguồn; không dựng khối cơ khí nặng.' },
  { globals:['ThreeViz','Cad3DViz'], evidence:/3d|ba chiều|không gian|cắt|lắp ráp|động cơ|tuabin|turbofan|piston|xi-?lanh|bánh răng|venturi|bernoulli|bình xịt|bơm ly tâm|vi sai|máy biến áp|lò phản ứng|cánh máy bay|airfoil|khóa chốt cơ|cầu\s*(?:dây\s*văng|treo|giàn|vòm)|giàn\s*thép|mố\s*trụ\s*cầu|bóc tách|kết cấu|quỹ đạo|vệ tinh|hành tinh|mặt cong|helix|xoắn kép|adn|dna|\.obj|\.stl|\.glb|mô hình\s*osi|osi\s*7\s*tầng|7\s*tầng\s*mạng|phân\s*tầng|đóng\s*gói\s*dữ\s*liệu|docker|kubernetes|hàm\s*mất\s*mát|loss\s*landscape|gradient\s*descent|mặt\s*yên\s*ngựa/i, checksVi:'Chỉ dùng khi quan hệ không gian cần thiết; đối chiếu hình học/nhãn, không coi chuyển động trang trí là mô phỏng vật lý.' },
];
/** Resolve a named sort only when the scene identifies a single algorithm. */
export function namedSortAlgorithm(text: string): string | undefined {
  const patterns: Record<string, RegExp> = {
    bubble: /\bbubble[ -]?sort\b|sắp xếp nổi bọt/i,
    selection: /\bselection[ -]?sort\b|sắp xếp chọn/i,
    insertion: /\binsertion[ -]?sort\b|sắp xếp chèn/i,
    quick: /\bquick[ -]?sort\b|sắp xếp nhanh/i,
    merge: /\bmerge[ -]?sort\b|sắp xếp (?:trộn|hòa nhập)/i,
  };
  const matches = Object.keys(patterns).filter(key => patterns[key].test(text));
  return matches.length === 1 ? matches[0] : undefined;
}
/** Only compare a literal explicitly identified as the input, never an output or index list. */
export function sortInputFromSource(text: string): number[] | undefined {
  const matches = Array.from(text.matchAll(/(?:mảng (?:ban đầu|đầu vào)|input array|initial array)\s*(?:là|is|[:=])?\s*\[([^\[\]]*)\]/gi));
  if (!matches.length) return undefined;
  let first: number[] | undefined;
  for (const match of matches) {
    const fields = match[1].trim() ? match[1].split(',').map(s => s.trim()) : [];
    if (fields.some(s => !/^[+−-]?(?:\d+(?:\.\d+)?|\.\d+)(?:e[+-]?\d+)?$/i.test(s))) return undefined;
    const values = fields.map(s => Number(s.replace('−', '-')));
    if (!values.every(Number.isFinite) || (first && JSON.stringify(first) !== JSON.stringify(values))) return undefined;
    first = values;
  }
  return first;
}
export function sortModelExpectation(beat: Pick<VideoBeat,'title'|'narration'|'sourceExcerpt'>, excerpt?: string) {
  const source = excerpt || beat.sourceExcerpt || beat.narration || '';
  const directions = Array.from(source.matchAll(/(?:sắp xếp(?:\s+(?:chọn|chèn|nổi bọt|nhanh|trộn|hòa nhập))?(?:\s+theo(?:\s+thứ tự)?)?|kết quả)\s+(tăng|giảm)\s+dần|sort(?:ed)?\s+(?:in\s+)?(ascending|descending)/gi),
    match => /^(?:tăng|ascending)$/i.test(match[1] || match[2]) ? 'asc' as const : 'desc' as const);
  const sourceAlgorithm = namedSortAlgorithm(source);
  const narratedAlgorithm = namedSortAlgorithm([beat.title,beat.narration].join(' '));
  return {
    algorithm: sourceAlgorithm ?? narratedAlgorithm,
    conflictingAlgorithm: Boolean(sourceAlgorithm && narratedAlgorithm && sourceAlgorithm !== narratedAlgorithm),
    input: sortInputFromSource(source),
    order: directions.length && directions.every(item=>item === directions[0]) ? directions[0] : undefined,
  };
}
/** Recognize an explicit height equation in a lesson about a surface. */
export function hasExplicitSurfaceEquation(text: string): boolean {
  if (!/mặt phẳng|mặt cong|bề mặt|đồ thị|hàm hai biến|surface|\b3d\b/i.test(text)) return false;
  return Array.from(text.matchAll(/\bz\s*=([^;\n!?]{1,100})/gi), match => match[1].trim())
    .some(rhs => !/^f\s*\(/i.test(rhs) && /^(?:[−+\-\d\s()*\/^²³]|[.,](?=\d)|sin|cos|tan|exp|log|sqrt|pi|π)*[xy]/i.test(rhs));
}
const globals = new Set(VENDOR_REGISTRY.map(v=>v.globalName));
export function requiredTeachingEngine(design?: TeachingDesign): string | undefined {
  const engine = design?.engine;
  return engine && globals.has(engine.split('.')[0]) ? engine : undefined;
}
export function hasCadFileModel(content: string): boolean {
  return /(?:\.(?:obj|stl|glb)\b|(?:tệp|tập tin|định dạng|mô hình|lưới|file)\s+(?:obj|stl|glb)\b|\b(?:obj|stl|glb)\s+(?:file|mesh|model|format)\b|wavefront\s*obj|\bgltf\b|nạp\s*mô hình\s*(?:3d|cad|bim)|tệp\s*(?:3d|cad|bim)|xuất\s*mô hình\s*3d.*(?:sketchup|revit|rhino|autocad|blender)|(?:sketchup|revit|rhino|autocad\s*3d).*(?:mô hình\s*3d|obj|stl|glb))/i.test(content);
}

const parcelTopic=/lô đất|thửa đất|mật độ xây dựng|khoảng lùi (?:trước|sau)/iu;
export function subjectEngineAllowed(engine: string, content: string, candidates: readonly string[] = []): boolean {
  const task = subjectTaskMatches(engine,content);
  if (task !== undefined) return task;
  if (engine==='SketchViz.drawDimensionLine') return /bản vẽ|mặt bằng|đường kích thước|đường gióng|thước đo|ghi kích thước|dimension line/iu.test(content);
  if(engine==='InteriorViz.lotSetback' && parcelTopic.test(content))return true;
  if(engine==='PhysicsViz.pidStepResponse') {
    if (!STEP_TOPIC.test(content)) return false;
    if (/\b[PGH]\s*\(\s*s\s*\)\s*=|(?:ζ|zeta|ω_?n|wn|k_?[pid])\s*=/iu.test(content)) {
      return Boolean(expectedStepForScene(content,content));
    }
    return /\bPID\b|bậc (?:hai|2) chuẩn|second.order/iu.test(content);
  }
  if(engine==='PhysicsViz.bodePlot' && !supportsBodeModel(content))return false;
  if(engine==='MathViz.renderTex' && [...h5DelimitedFormulas(content)].some(tex=>tex.includes('=')))return true;
  if(engine==='custom-svg-metaphor') return true;
  if (engine === 'PhysicsViz.beamStress' && /áp lực (?:dưới )?đáy móng|phân bố áp lực|footing pressure/iu.test(content)) return false;
  if (engine === 'PhysicsViz.beamStress' && /lệch tâm|ngoài giữa nhịp|lực.{0,45}cách (?:gối )?[AB] |eccentric load|off.centre/iu.test(content)) return false;
  if (engine === 'PhysicsViz.beamStress' && /tải (?:phân bố|đều|lệch)|công xôn|\bngàm\b|nhiều tải/i.test(content)) return false;
  if (engine === 'ThreeViz.loadModel' && hasCadFileModel(content)) return true;
  if (engine === 'ThreeViz.surfacePlot3D' && hasExplicitSurfaceEquation(content)) return true;
  const global=engine.split('.')[0];
  if(!globals.has(global))return false;
  const policy=SUBJECT_LIBRARY_RULES.find(p=>p.globals.includes(global));
  return !policy || candidates.includes(engine) || policy.evidence.test(content);
}
/** Generic presentation tools must never bypass the repetition guard as a subject simulator. */
export function isPrecisionSubjectEngine(engine:string,content:string):boolean {
  const task = subjectTaskMatches(engine,content);
  if (task !== undefined) return task;
  if (engine === 'SketchViz.drawDimensionLine') return subjectEngineAllowed(engine,content);
  if (engine === 'InteriorViz.lotSetback') return parcelTopic.test(content);
  if (engine === 'HospitalityViz.revparKpi') return /revpar|\badr\b|occupancy|công suất phòng|giá phòng|doanh thu phòng/i.test(content);
  if (engine === 'EditorialViz.timeline') return /trục (?:năm|thời gian)|dòng thời gian|niên biểu|mốc (?:lịch sử|sự kiện)/iu.test(content) && new Set(content.match(/\b(?:1\d{3}|20\d{2})\b/g)).size>=2;
  if (engine === 'EditorialViz.syntaxTree') return /cây cú pháp|syntax tree|constituency|phân tích cú pháp|cụm (?:danh|động) từ|cấu trúc (?:câu )?phủ định|s\s*(?:→|->)\s*np/i.test(content);
  if (engine === 'EditorialViz.englishIntonation') return /ngữ điệu|intonation|trọng âm|word stress|sentence stress|lên giọng|xuống giọng/i.test(content);
  const rule=SUBJECT_LIBRARY_RULES.find(p=>p.globals.includes(engine.split('.')[0]));
  return Boolean(rule && (rule.evidence.test(content) || (engine === 'ThreeViz.loadModel' && hasCadFileModel(content)) || (engine === 'ThreeViz.surfacePlot3D' && hasExplicitSurfaceEquation(content))) && subjectEngineAllowed(engine,content));
}
export function subjectLibraryDirective(content:string, candidates:readonly string[]):string {
  const selected=SUBJECT_LIBRARY_RULES.filter(p=>p.globals.some(g=>candidates.some(c=>c.startsWith(g+'.'))) || p.evidence.test(content));
  return selected.map(p=>`${p.globals.join('/')}: ${p.checksVi}`).join('\n') || 'Dùng bảng, sơ đồ hoặc SVG bám nguồn. Không chọn thư viện chuyên ngành khác chỉ để làm mới hình.';
}
export type LearningInteraction = 'none' | 'parameter' | 'predict-reveal' | 'state-controls';
export interface TeachingDesign {
  operation: string;
  /** Preserve the learning model through every repair/fallback, across all subjects. */
  preserveModel?: boolean;
  model?: LearningRepresentation;
  representation: string;
  motion: string;
  interaction: LearningInteraction;
  phase: 'opening'|'explanation'|'closing';
  engine?: string;
  shell: BeatStageShell;
  family: BeatSimulationFamily;
  directiveVi: string;
}
export type TeachingBeat = Pick<VideoBeat,'id'|'title'|'narration'|'visualConcept'|'animationAction'|'sourceExcerpt'|'visualMode'>;
/** Use positive scene directions for tool selection. A prohibition such as
 * “không vẽ mạch điện” is not a request for that subject's simulator. */
export function teachingSceneContent(beat:TeachingBeat):string {
  const directions=[beat.visualConcept,beat.animationAction].filter(Boolean).join('; ');
  const positive=directions.split(/[;!?\n]+|\.(?=\s|$)/u)
    .map(clause=>clause.split(/(?:không (?:được |cần |nên )?(?:vẽ|dùng|hiện|sử dụng|mô phỏng)|tránh (?:vẽ|dùng|hiện|sử dụng)|đừng (?:vẽ|dùng|hiện))/iu)[0]);
  return [beat.title,beat.narration,...positive].filter(Boolean).join(' ');
}
export function interactionRequirement(beat: TeachingBeat, instruction=''): LearningInteraction {
  const t=[beat.title,beat.visualConcept,beat.animationAction,beat.narration,instruction].filter(Boolean).join(' ');
  if(/không (?:có|cần|yêu cầu|tạo|dùng|thêm) (?:tương tác|nút bấm|nút điều khiển|điều khiển)|chỉ (?:là )?hoạt hình minh họa/i.test(instruction))return 'none';
  const tNoTactileRail = t.replace(
    /thanh trượt\s+(?:cửa sổ|quét|x-quang|so sánh|cắt|dữ liệu|bộ đệm|thời gian|tiến độ|ống|danh sách|trạng thái|ưu tiên|lru|lfu|ray|tactile)/gi,
    'hiệu ứng cửa sổ trượt',
  );
  if(/thanh trượt|slider|điều chỉnh tham số|thay đổi tham số/i.test(tNoTactileRail))return 'parameter';
  if(/dự đoán.*(?:đáp án|kết quả)|đoán.*(?:3|4|số hàng)|chọn đáp án|kiểm tra đáp án/i.test(t))return 'predict-reveal';
  if(/mô phỏng tương tác|thực hành tương tác|người học.*tương tác|bấm|nhấn nút|nút.*(?:reset|đặt lại)|thực hành.*(?:chọn|thử|giao dịch)|(?:chọn|thử).*thực hành/i.test(t))return 'state-controls';
  return 'none';
}
const CLOSINGS = [
  {operation:'retrieve-relations',representation:'retrieval-map',motion:'reconstruct',text:'Kết bài bằng tái dựng quan hệ giữa các khái niệm đã học theo từng bước; dùng nhãn gắn đối tượng, không lưới thẻ tổng kết.'},
  {operation:'explain-a-mistake',representation:'annotated-example',motion:'correct',text:'Kết bài bằng chỉ ra và sửa một hiểu nhầm đã có trong nguồn/ví dụ của bài. Nếu nguồn không có lỗi mẫu, đặt câu hỏi kiểm tra ngay trên ví dụ đúng, không bịa lỗi hay dữ liệu.'},
  {operation:'choose-a-method',representation:'decision-path',motion:'branch',text:'Kết bài bằng lựa chọn phương pháp theo các điều kiện đã học, làm sáng nhánh quyết định phù hợp. Không tạo điều kiện mới ngoài nguồn.'},
  {operation:'replay-a-case',representation:'state-replay',motion:'state-transition',text:'Kết bài bằng phát lại trạng thái đầu → thao tác → kết quả của ví dụ trong bài; nhãn gắn trực tiếp vào thay đổi, không thẻ trụ cột.'},
];
/** Plan a learning action, not a quota of unrelated engine names. No source numbers are manufactured here. */
export function planTeachingDesign(beat:TeachingBeat,index:number,total:number,candidates:readonly string[],ordinal=0,priorOperations:readonly string[]=[]):TeachingDesign {
  const content=teachingSceneContent(beat);
  const interaction=interactionRequirement(beat);
  const model=chooseLearningRepresentation(beat.title,beat.narration);
  const table = metricChartTable(beat.sourceExcerpt);
  const chartRequest = table && {radar:/radar|đa trục/i,funnel:/phễu|funnel/i,gauge:/đồng hồ|gauge/i}[table.method];
  const requestedChart = table && chartRequest?.test(content) ? 'EChartsViz.' + table.method : undefined;
  const evmChart = /\bEVM\b|giá trị thu được|earned value/i.test(content) && sourceEvmTable(beat.sourceExcerpt) ? 'ProjectViz.evmCurve' : undefined;
  const cpmChart = /\bcpm\b|đường găng|gantt/i.test(content) && sourceCpmTable(beat.sourceExcerpt)?.tasks.length ? 'ProjectViz.cpmGantt' : undefined;
  const scopeModel = /máy hiện sóng|dao động ký|dạng sóng|oscilloscope|\bpwm\b/i.test(content) && oscilloscopeSource(beat.sourceExcerpt)?.signals.length ? 'PhysicsViz.oscilloscope' : undefined;
  const rootModel = /mặt căn bậc hai|mặt (?:cong|3d)|bề mặt|đồ thị|square.root surface/iu.test(content) &&
    rootSurfaceSource(beat.sourceExcerpt ?? '') ? 'MathViz.drawSurface3D' : undefined;
  const planeModel = /hình chiếu|chiếu vuông góc|chân chiếu/i.test(content) && planeProjectionSource(beat.sourceExcerpt) ? 'MathViz.drawPlane3D' : undefined;
  const stepModel = expectedStepForScene(content,beat.sourceExcerpt) ? 'PhysicsViz.pidStepResponse' : undefined;
  const groupEngine = groupEngineForScene(content, '', groupedQuantitySource(beat.sourceExcerpt));
  const formulaModel = interaction==='none' && (!model || model.operation==='derive-result') &&
    /trung bình cộng|thế số|thay số|biến đổi biểu thức|rút gọn phân số/iu.test(beat.title) &&
    Array.from(h5DelimitedFormulas(beat.sourceExcerpt ?? '')).some(tex=>tex.includes('=')) ? 'MathViz.renderTex' : undefined;
  const board = interaction === 'none' && (!model || ['trace-sequence','follow-flow'].includes(model.operation)) ? requestedWhiteboard([beat.title,beat.visualConcept,beat.animationAction].join(' '),beat.sourceExcerpt) : undefined;
  const market = MARKET_TOPIC.test(content) ? marketSource(beat.sourceExcerpt) : undefined;
  const marketEngine = market && !('invalid' in market) ? 'FinanceViz.supplyDemand' : undefined;
  const flows=CASHFLOW_TOPIC.test(content)?cashflowSource(beat.sourceExcerpt):undefined;
  const flowEngine=flows && !('invalid' in flows)?'FinanceViz.npvCashflow':undefined;
  const relation = RELATION_TOPIC.test(content) ? relationEngine(relationSource(beat.sourceExcerpt)) : undefined;
  const precisionEngine=relation ?? flowEngine ?? marketEngine ?? groupEngine ?? stepModel ?? rootModel ?? planeModel ?? scopeModel ?? cpmChart ?? evmChart ?? requestedChart ?? formulaModel ?? (interaction==='predict-reveal' ? undefined : candidates.find(e=>{
    if (e === 'EditorialViz.englishIntonation') {
      return /ngữ điệu|intonation|trọng âm|word stress|sentence stress|lên giọng|hạ giọng|xuống giọng/i.test(beat.title || '');
    }
    return isPrecisionSubjectEngine(e,content);
  })) ?? board;
  const closing=/^(?:tổng kết|tóm tắt|kết luận|khép lại|chốt kiến thức|kết thúc|ghi nhớ)(?:\s|[:—–-]|$)/i.test(beat.title) || (total>=3 && index===total-1 && /tóm lại|tổng kết|khép lại/i.test(beat.narration));
  const base:TeachingDesign={operation:'explain-relations',representation:'source-objects',motion:'guided-focus',interaction,phase:index===0?'opening':'explanation',shell:'frameless-canvas',family:'live-flow-sankey',directiveVi:''};
  let instruction='Biểu diễn đối tượng và quan hệ có thật trong nguồn; nhãn đặt cạnh đối tượng. Làm rõ một thay đổi hoặc một quan hệ mỗi nhịp; không chỉ fade cả slide rồi đọc bullet.';
  if(closing){
    const choices=[...CLOSINGS.slice(ordinal%CLOSINGS.length),...CLOSINGS.slice(0,ordinal%CLOSINGS.length)];
    // A return to the opening experiment needs its original model, even if
    // the rotation would assign a decision tree with no real decision.
    const replay = /quay lại|trở lại|phát lại|tái hiện|nhìn lại/iu.test(beat.visualConcept || '')
      && !/chọn (?:cách|phương pháp|quy tắc)|ra quyết định/iu.test(beat.title+' '+beat.narration);
    const c=(replay ? choices.find(c=>c.operation==='replay-a-case') : undefined)
      ?? choices.find(c=>!priorOperations.slice(-2).includes(c.operation)) ?? choices[0];
    Object.assign(base,{operation:c.operation,representation:c.representation,motion:c.motion,phase:'closing',engine:precisionEngine ?? 'custom-svg-metaphor',family:'editorial-hero-poster'});instruction=c.text;
    if(precisionEngine) instruction+=' Dựng ví dụ kết bài bằng '+precisionEngine+' với dữ liệu của cảnh; dùng hoạt động kết bài để dẫn người học quan sát kết quả trên chính mô hình.';
    if(c.operation==='replay-a-case') instruction+=' Tái hiện một ví dụ CỤ THỂ trong nguồn bằng ba trạng thái có dữ liệu: ban đầu, thao tác, kết quả. Đánh dấu các vùng nhìn thấy tương ứng data-learning-phase="initial", "action", "result". Không dùng ba nhãn này để bọc lưới khái niệm; phải thấy đối tượng/dữ liệu thay đổi. Nếu lời kết bao quát nhiều ý, giữ đầy đủ các ý bằng nhãn ngắn quanh ví dụ, không dựng lại bốn thẻ trụ cột.';
    if(c.operation==='replay-a-case' && /COMMIT|ROLLBACK/.test(beat.sourceExcerpt??'')) instruction+=' Ví dụ phát lại lấy từ phần giao dịch trong trích đoạn cảnh: trạng thái trước BEGIN, thay đổi đang làm, trạng thái sau COMMIT hoặc ROLLBACK. Không lấy tập kết quả SELECT làm trạng thái đã COMMIT của ví dụ khác. Giữ số liệu và tên bảng đúng trích đoạn.';
    if(c.operation==='replay-a-case') instruction+=' Dùng MỘT mô hình trung tâm thay đổi theo thời gian, không ba cột/thẻ cùng hiện. Ba vùng phase là các trạng thái nối tiếp của cùng đối tượng; __seek hiển thị ban đầu, thao tác, rồi kết quả. Các ý tổng kết khác chỉ là chú thích ngắn.';
  }else if(/\b(?:COMMIT|ROLLBACK|transaction)\b|BEGIN\s+TRAN|giao dịch[^.!?]{0,40}(?:SQL|CSDL)|trạng thái giao dịch/i.test(content)){
    Object.assign(base,{operation:'transaction-state',representation:'working-committed-stores',motion:'state-transition',engine:'custom-svg-metaphor',family:'interactive-workbench'});
    instruction='Dùng hai vùng dữ liệu đang làm và đã chốt; chuyển trạng thái BEGIN → thay đổi → COMMIT hoặc ROLLBACK. Giữ đúng trạng thái/giá trị nguồn. Không dùng đồng hồ phần trăm cho trạng thái giao dịch; không giả định rollback đảo được commit.';
    // "Ghép khối ... hàng chữ" in language or primary maths describes
  // spatial arrangement. Require a relational cue for ambiguous verbs.
  }else if(/\b(?:inner|left|right|full|cross)\s+join\b|hai bảng nối|khóa nối/iu.test(content) ||
    (/\b(?:SQL|CSDL|JOIN)\b|bản ghi|cơ sở dữ liệu|hai bảng|khóa (?:chính|ngoại)|cột khóa/iu.test(content) &&
      /điều kiện nối|nối (?:bằng|theo)|ghép.{0,45}(?:hàng|bản ghi)/iu.test(content))){
    Object.assign(base,{operation:'relational-join',representation:'row-pairing',motion:'match-and-expand',engine:'custom-svg-metaphor',family:'live-flow-sankey'});
    instruction='Vẽ bằng bảng HTML thực hoặc nhóm SVG có data-learning-record cho từng bản ghi. Đặt bảng nguồn và vùng kết quả; làm sáng cặp hàng khớp khóa, tạo từng hàng kết quả, giữ đủ bội số. Hàng không khớp trong outer join hiện ô NULL đúng phía. SQL có thể là chú thích, không được thay toàn bộ minh họa bằng codeStepper hoặc biểu đồ đếm.';
  }else if(/\b(?:SELECT|WHERE|GROUP BY|ORDER BY)\b/.test(content) || /\bSELECT\s+.+\s+FROM\b|\bGROUP\s+BY\b|\bORDER\s+BY\b/i.test(content)){
    const grouping=/group by|gom nhóm/i.test(beat.title);
    Object.assign(base,{operation:grouping?'relational-group':'relational-filter',representation:grouping?'grouped-records':'source-result-table',motion:grouping?'partition-and-count':'filter-project-sort',engine:'custom-svg-metaphor',family:'interactive-workbench'});
    instruction='Dùng bản ghi nguồn thật: đánh dấu giữ/loại từng hàng, chọn cột, đổi thứ tự hoặc gom nhóm đúng câu hỏi cảnh. Giữ bảng nguồn nguyên vẹn; phân biệt số dòng với số thực thể. Biểu đồ chỉ bổ sung khi có số liệu phù hợp, không thay bảng biến đổi.';
  }else if(/(?<!từ\s)khóa chính|khóa ngoại|primary key|foreign key|lược đồ\s+(?:quan hệ|csdl|dữ liệu|bảng)|\berd\b/i.test(content)){
    Object.assign(base,{operation:'relational-constraints',representation:'linked-records',motion:'validate-record',engine:interaction==='none'&&candidates.includes('FlowLayout.erdDiagram')?'FlowLayout.erdDiagram':'custom-svg-metaphor',family:'interactive-workbench'});
    instruction='Hiện các hàng, cột khóa và liên kết nguồn–đích; giải thích hợp lệ/vi phạm trên dữ liệu có thật. Không chèn lại khóa đã có rồi gắn nhãn hợp lệ. Dùng ERD cho cấu trúc; dùng bảng trạng thái khi cần thử thao tác.';
  }else if(model){
    Object.assign(base,{operation:model.operation,representation:model.representation,motion:model.motion,engine:precisionEngine??'custom-svg-metaphor',model,preserveModel:true});
    instruction=precisionEngine?`${model.instruction} Dùng ${precisionEngine} cho mô hình chuyên ngành, chỉ dùng dữ liệu nguồn.`:representationDirective(model);
  }else if(precisionEngine){
    base.engine=precisionEngine;base.operation=`subject:${precisionEngine}`;base.representation=precisionEngine.split('.')[0];base.motion=interaction==='parameter'?'parameter-response':'domain-process';
    instruction='Dùng công cụ chuyên ngành phù hợp với đối tượng cần giải thích. Giữ đúng API, dữ liệu nguồn và giả thiết. Nếu dùng lại công cụ, thay nhiệm vụ học hoặc trình tự quan sát, không đổi sang công cụ sai ngành để né trùng.';
  }else if(/so sánh|đối chiếu|trước.*sau/i.test(content)){
    Object.assign(base,{operation:'compare-evidence',representation:'aligned-comparison',motion:'paired-highlight',shell:'split-contrast-arena',family:'dramatic-split-contrast'});
  }
  // Distinct learning tasks within one model: do not flatten savepoints, comparisons
  // and worked traces into the same two-store diagram.
  if(base.phase!=='closing' && base.operation==='transaction-state') {
    if(/savepoint|điểm lưu|SAVE TRAN/i.test(content)) {
      Object.assign(base,{operation:'transaction-checkpoint',representation:'checkpoint-timeline',motion:'restore-checkpoint',shell:'journey-timeline',family:'causal-timeline'});
      instruction='Theo dõi chuỗi thay đổi và điểm lưu theo nguồn; rollback đến điểm lưu chỉ hoàn tác phần tương ứng. Không thay bằng khẳng định hủy toàn bộ giao dịch. Giữ đúng hệ quản trị được giảng.';
    }else if(/lồng nhau|trancount/i.test(content)) {
      Object.assign(base,{operation:'transaction-nesting',representation:'nested-state-trace',motion:'push-pop',family:'layered-cutaway'});
      instruction='Vẽ các tầng giao dịch và biến đếm/trạng thái theo đúng hệ quản trị trong nguồn; theo dõi BEGIN/COMMIT/ROLLBACK qua từng tầng. Không suy diễn mọi hệ quản trị có cùng ngữ nghĩa.';
    }else if(/đối chiếu|so sánh/i.test(beat.title)) {
      Object.assign(base,{operation:'transaction-compare',representation:'branching-outcomes',motion:'branch',shell:'split-contrast-arena',family:'dramatic-split-contrast'});
    }else if(/chạy từng|cú pháp|từng bước/i.test(beat.title)) {
      Object.assign(base,{operation:'transaction-trace',representation:'statement-state-trace',motion:'trace-and-update',shell:'journey-timeline',family:'causal-timeline'});
      instruction+=' Gắn mỗi câu lệnh với biến đổi tương ứng trong bảng trạng thái; không chỉ tô dòng code.';
    }
  }
  if(flowEngine && base.engine===flowEngine && flows && !('invalid' in flows)) instruction+=' Dựng biểu đồ bằng FinanceViz.npvCashflow với cashflows='+JSON.stringify(flows.cashflows)+', ratePct='+flows.ratePct+', unit='+JSON.stringify(flows.unit)+'. Giữ cả kỳ 0, kỳ không có tiền và dấu của từng khoản. Phân biệt kỳ thu hồi quan sát được với thời điểm nội suy.';
  if(marketEngine && base.engine===marketEngine) instruction+=' Dùng FinanceViz.supplyDemand với schedule gồm từng dòng {price,demand,supply}, đơn vị và priceCeiling hoặc priceFloor đúng bảng. Tính theo nội suy tuyến tính nêu trong nguồn. Trường hợp giá không ràng buộc giữ cân bằng thị trường. Cấu hình từ nguồn: '+JSON.stringify(market);
  if(board && base.engine===board) instruction+=' Dùng '+board+' với đúng nhãn và hướng nối trong nguồn. Với chu trình, đặt cyclic:true để vẽ cả cạnh quay lại. Với phân nhánh, truyền centerLabel và branches. Nối setProgress của sơ đồ với __seek.';
  if(base.engine==='MathViz.renderTex') instruction+=' Dựng từng phép thế số bằng MathViz.renderTex. Đặt nhãn điều kiện cạnh kết quả, giữ dấu âm, tử và mẫu số theo nguồn. Tô bước đang giảng và xếp các bước theo chiều dọc trên điện thoại.';
  const task = visualRequirement(beat);
  if (task && interaction === 'none' && !stepModel && !scopeModel && !planeModel && !rootModel && !marketEngine) {
    // Do not substitute a simulator with different axes or boundary conditions.
    base.engine = task.kind === 'xy' && precisionEngine === 'MathViz.plotFunction' ? precisionEngine : 'custom-svg-metaphor';
    base.operation = task.kind;
    base.representation = task.kind;
    base.motion = 'guided-focus';
    base.family = task.kind === 'contact-pressure' ? 'physical-metaphor' : 'metric-chart-gauge';
    delete base.model;
    instruction = task.instruction;
  }
  base.preserveModel=base.preserveModel || base.engine==='custom-svg-metaphor' || Boolean(precisionEngine) || interaction!=='none';
  const interactionText=interaction==='none'?'Đây là hoạt hình giải thích; không yêu cầu người học bấm/kéo nếu không có điều khiển.':
    `TƯƠNG TÁC THẬT (${interaction}): có điều khiển nhìn thấy và dùng được bằng bàn phím, vùng kết quả đánh dấu data-learning-state, nút Đặt lại. Khi người học thao tác, __seek chỉ điều khiển phần trình bày, không ghi đè trạng thái/đáp án/tham số. Reset khôi phục trạng thái ban đầu. ${interaction==='parameter'?'Cần input[type=range] và đầu ra phụ thuộc giá trị.':''} ${interaction==='predict-reveal'?'Đánh dấu lựa chọn bằng data-learning-choice, đáp án bằng data-learning-answer. Ẩn đáp án và kết quả trước khi người học chọn và bấm nút Kiểm tra; đổi lựa chọn phải ẩn đáp án và xóa phản hồi cũ.':''}`;
  base.directiveVi=[`THIẾT KẾ HOẠT ĐỘNG HỌC: ${base.operation}; biểu diễn=${base.representation}; chuyển động=${base.motion}; giai đoạn=${base.phase}.`,instruction,diagramRules,interactionText,subjectLibraryDirective(content,task ? [] : candidates),'Nhãn thao tác rút gọn dùng ngôn ngữ tự nhiên (ví dụ: giảm một chỗ, thêm đăng ký). Nếu hiện mã lệnh SQL thì giữ nguyên cú pháp đầy đủ trong nguồn; không viết INSERT thiếu INTO hoặc UPDATE tên_bảng (-1).','Không coi gọi thư viện là chứng minh đúng công thức. Thiếu dữ liệu/giả thiết thì ghi rõ minh họa hoặc cần kiểm chứng, không bịa kết quả.','Giữ nền/chủ đạo nhất quán trong chương, màu nhấn hỗ trợ trọng tâm; màu dữ liệu/đúng/sai giữ nguyên ý nghĩa.'].join('\n');
  return base;
}

/** Observations from rendered source, never copied from planned family/shell labels. */
export function observeTeachingOutput(html:string){
  const scripts=Array.from(html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi),m=>m[1]).join('\n');
  const engines=[...new Set(Array.from(scripts.matchAll(/\b([A-Z][A-Za-z0-9]+)\s*\.\s*([A-Za-z_$][\w$]*)\s*\(/g),m=>m[1]+'.'+m[2]).filter(e=>globals.has(e.split('.')[0])))];
  const controls=(html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').match(/<(?:input|button|select)\b/gi)||[]).length;
  const representation=engines.includes('AlgoViz.codeStepper')?'code-window':engines.find(e=>/EChartsViz\.(?:bar|line|pie)/.test(e))?'chart':/st-takeaway|editorial-takeaway/.test(html)?'summary-cards':/<table\b/i.test(html)?'table':/<svg\b/i.test(html)?'svg':'html';
  return {engines,controls,representation};
}
export const CHAPTER_TEACHING_DIRECTIVE='PLAN TOÀN CHƯƠNG: Mỗi cảnh xác định mục tiêu học, đối tượng nguồn, biến đổi cần quan sát và thao tác người học trước khi chọn thư viện. Giữa các bài thay hoạt động giải thích (quan sát, biến đổi dữ liệu, đối chiếu, dự đoán, thực hành), không chỉ đổi màu/tên engine. Chỉ mô tả tương tác khi sẽ tạo điều khiển thật; cảnh tiếp nối có lý do được giữ cùng mô hình. Mỗi bài kết bằng hoạt động phù hợp nội dung, tránh mặc định cùng lưới thẻ tổng kết. Công cụ chuyên ngành phải khớp nội dung; không tuyên bố chính xác chỉ vì gọi thư viện.';

export function auditTeachingOutput(html:string,beat:TeachingBeat,design?:TeachingDesign){
  const observed=observeTeachingOutput(html),violations=representationIssues(beat,html);
  const content=`${teachingSceneContent(beat)} ${beat.sourceExcerpt ?? ''}`;
  const offSubject=observed.engines.filter(e=>!subjectEngineAllowed(e,content));
  const required = requiredTeachingEngine(design);
  if (observed.engines.includes('CivilViz.pointLoadBeam') && asksForFreeBody(teachingSceneContent(beat)) &&
      !/CivilViz\.pointLoadBeam\s*\([^;]*?['"]?\bview['"]?\s*:\s*['"]freeBody['"]/u.test(html)) {
    violations.push('Dùng CivilViz.pointLoadBeam với view:"freeBody" trong đối tượng tham số trực tiếp. Bỏ gối, chỉ hiện H_A, V_A, V_B, chưa hiện trị số phản lực đứng.');
  }
  if (required && !observed.engines.includes(required)) {
    violations.push(`Cảnh cần gọi trực tiếp ${required} để dựng mô hình đã chọn. Hãy đặt thư viện vào vùng chính, giữ hình tự vẽ cho chú thích hoặc phần bổ trợ.`);
  }
  if(/SQL|CSDL|cơ sở dữ liệu/i.test(content) && /\bINSERT\s+(?!INTO\b|OR\b|IGNORE\b|ALL\b|FIRST\b)[A-Za-z_]\w*\s*\(|\bUPDATE\s+[A-Za-z_]\w*\s*\(\s*[-+]?\d/i.test(html))violations.push('Nhãn đang hiển thị SQL sai/rút gọn như INSERT thiếu INTO hoặc UPDATE bảng (-1). Đổi thành mô tả thao tác bằng lời hoặc giữ câu SQL đầy đủ đúng nguồn; không trình bày mã giả như SQL thực thi.');
  if(design?.model && design.engine==='custom-svg-metaphor')violations.push(...auditRepresentation(html,design.model));
  if(offSubject.length)violations.push(`Thư viện không có căn cứ trong nội dung cảnh: ${offSubject.join(', ')}.`);
  if(design?.interaction!=='none'&&design?.interaction&&observed.controls===0&&!declaresBezierControls(html))violations.push('Cảnh yêu cầu tương tác nhưng đầu ra chỉ là hoạt hình, không có điều khiển.');
  if(design?.phase==='closing'&&observed.representation==='summary-cards')violations.push(`Kết bài vẫn dùng thẻ tổng kết; cần thể hiện hoạt động ${design.operation} trên ví dụ/kiến thức của bài.`);
  if(design?.operation==='replay-a-case' && ['initial','action','result'].some(phase=>!new RegExp(`data-learning-phase=["']${phase}["']`).test(html)))violations.push('Kết bài chưa có ví dụ phát lại: cần vùng dữ liệu ban đầu → thao tác → kết quả, đánh dấu data-learning-phase="initial"/"action"/"result". Không thay bằng các thẻ khái niệm.');
  if(observed.engines.includes('PhysicsViz.circuit')) {
    for(const match of html.matchAll(/currentLabel\s*:\s*(["'])(.*?)\1/g)) {
      if(match[2].length>44)violations.push('PhysicsViz.circuit cắt currentLabel sau 44 ký tự: dùng nhãn ngắn và hiển thị đầy đủ các trường hợp/công thức bằng chú thích HTML riêng; không mất dữ liệu nguồn.');
    }
  }
  if(design?.operation.startsWith('relational-')&&observed.representation==='code-window'&&!/<table\b|data-row-id/i.test(html))violations.push('Cần biến đổi/ghép các hàng dữ liệu; đầu ra chỉ có cửa sổ tô dòng code, thiếu mô hình bản ghi.');
  if(design && ['relational-join','relational-filter','relational-group','relational-constraints'].includes(design.operation) && design.engine==='custom-svg-metaphor' && !/<table\b|data-learning-record/i.test(html))violations.push('Mất mô hình bản ghi: cần bảng HTML hoặc các hàng SVG đánh dấu data-learning-record; sơ đồ hộp/quy trình dự phòng không thay thế biến đổi dữ liệu.');
  if(design?.operation==='transaction-state'&&observed.engines.some(e=>/gauge/i.test(e)))violations.push('Giao dịch cần mô hình chuyển trạng thái, không phải đồng hồ đo tiến độ.');
  return {ok:!violations.length,violations,observed};
}
