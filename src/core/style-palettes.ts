import type {
  SubtitleLanguageMode,
  SubtitlePreset,
  VideoThemeId,
  VisualMixMode,
} from '@/core/video-dsl';

export type VisualArtStyleCategory = 'university' | 'education' | 'business' | 'tech' | 'creative';

export type VisualArtStyleId =
  | 'edu-whiteboard'
  | 'edu-blueprint'
  | 'edu-data-story'
  | 'edu-dark-keynote'
  | 'edu-swiss-academic'
  | 'edu-arch-massing'
  | 'edu-chalkboard'
  | 'edu-case-dossier'
  | 'editorial-flat-vector'
  | 'isometric-3d'
  | 'classic-clean'
  | 'white-on-navy'
  | 'sketch-notebook'
  | 'hand-drawn-edu'
  | 'classic-whiteboard'
  | 'earthy-organic'
  | 'ivory-navy-gold'
  | 'navy-red-editorial'
  | 'distibyte-terminal'
  | 'bauhaus-poster'
  | 'doodle-color-pop'
  | 'soft-3d-coral'
  | 'edu-light-grid'
  | 'edu-mesh-sky'
  | 'edu-mesh-mint'
  | 'edu-charcoal-matte';

export interface VisualArtStyleSpec {
  id: VisualArtStyleId;
  nameVi: string;
  nameEn: string;
  category: VisualArtStyleCategory;
  categoryLabelVi: string;
  domainHintVi: string;
  defaultThemeId: VideoThemeId;
  recommendedSubtitlePreset?: SubtitlePreset;
  featuredUniversity?: boolean;
  previewBg: string;
  previewPrimary: string;
  previewAccent: string;
  previewInk: string;
  h5DirectiveEn: string;
  infographicPromptEn: string;
}

export const VISUAL_ART_STYLES: readonly VisualArtStyleSpec[] = [
  {
    id: 'edu-whiteboard',
    nameVi: 'Bảng Trắng Bút Lông',
    nameEn: 'Whiteboard Marker Explainer',
    category: 'university',
    categoryLabelVi: 'Chuẩn Đại học · Giảng bài',
    domainHintVi: 'Toán cơ sở, Luật, Sư phạm, Quy trình, Giải thích khái niệm',
    defaultThemeId: 'cream-editorial',
    recommendedSubtitlePreset: 'handwritten',
    featuredUniversity: true,
    previewBg: '#F7F7F5',
    previewPrimary: '#18181B',
    previewAccent: '#D96B43',
    previewInk: '#18181B',
    h5DirectiveEn:
      'Felo-inspired Whiteboard Marker Explainer style: clean warm off-white whiteboard surface (#F7F7F5), bold dry-erase black marker outlines (#18181B), coral-orange marker highlights (#D96B43), sequential hand-drawn step diagrams (prefer WhiteboardViz.sketchFlow / WhiteboardViz.conceptPin when explaining processes or concepts), crisp handwritten/clean academic notes.',
    infographicPromptEn:
      'Clean university whiteboard marker explainer illustration on warm off-white dry-erase board (#F7F7F5), bold black marker line drawings with coral-orange highlight accents (#D96B43), clear step-by-step pedagogical diagram, ultra crisp, zero garbled text.',
  },
  {
    id: 'edu-blueprint',
    nameVi: 'Bản Vẽ Kỹ Thuật Blueprint',
    nameEn: 'Engineering CAD Blueprint',
    category: 'university',
    categoryLabelVi: 'Chuẩn Đại học · Kỹ thuật',
    domainHintVi: 'Xây dựng, Kiến trúc, Giao thông, Hạ tầng, Điện – Điện tử',
    defaultThemeId: 'midnight-tech',
    recommendedSubtitlePreset: 'academic-dark',
    featuredUniversity: true,
    previewBg: '#0D2448',
    previewPrimary: '#38BDF8',
    previewAccent: '#F59E0B',
    previewInk: '#F0F9FF',
    h5DirectiveEn:
      'Engineering CAD Blueprint style: deep Prussian blueprint navy (#0D2448) with subtle precision drafting grid, luminous ice-white and cyan (#7DD3FC) technical linework, monospace CAD callout tags, amber warning highlights, authoritative engineering clarity.',
    infographicPromptEn:
      'Precision architectural and civil engineering CAD blueprint illustration on deep Prussian navy grid (#0D2448), crisp white and cyan isometric technical linework with amber dimension callouts, authentic university engineering drawing.',
  },
  {
    id: 'edu-data-story',
    nameVi: 'Kể Chuyện Dữ Liệu (NYT)',
    nameEn: 'Editorial Data Journalism',
    category: 'university',
    categoryLabelVi: 'Chuẩn Đại học · Kinh tế',
    domainHintVi: 'Tài chính, Kế toán, QTKD, Logistics, Du lịch & Thống kê',
    defaultThemeId: 'cream-editorial',
    recommendedSubtitlePreset: 'reel-beige',
    featuredUniversity: true,
    previewBg: '#F5F4F0',
    previewPrimary: '#3B6E9C',
    previewAccent: '#D95F43',
    previewInk: '#111827',
    h5DirectiveEn:
      'NYT / Economist Editorial Data Journalism style: warm newsprint editorial surface (#F5F4F0), authoritative serif display headline above crisp hairline divider, steel blue (#3B6E9C) and terracotta coral (#D95F43) data storytelling charts and KPI tables, publication-grade clarity.',
    infographicPromptEn:
      'New York Times and Economist data journalism visual explainer on warm off-white editorial paper (#F5F4F0), crisp thin hairline dividers, steel blue and muted coral analytical charts, authoritative academic business clarity.',
  },
  {
    id: 'edu-dark-keynote',
    nameVi: 'Keynote Công Nghệ Nền Tối',
    nameEn: 'Dark Tech Keynote',
    category: 'university',
    categoryLabelVi: 'Chuẩn Đại học · CNTT & AI',
    domainHintVi: 'CNTT, Lập trình, AI/ML, CSDL, Hệ thống Nhúng & Mạng',
    defaultThemeId: 'midnight-tech',
    recommendedSubtitlePreset: 'word-box',
    featuredUniversity: true,
    previewBg: '#090B10',
    previewPrimary: '#38BDF8',
    previewAccent: '#A78BFA',
    previewInk: '#F8FAFC',
    h5DirectiveEn:
      'Apple / Vercel Dark Tech Keynote style: deep obsidian studio surface (#090B10) with subtle luminous ambient radial glow, translucent glassmorphic cards with 1px specular border, crisp cyan (#38BDF8) and violet (#A78BFA) accents, ultra-clean developer & CS presentation feel.',
    infographicPromptEn:
      'Sleek Apple and Vercel style dark tech keynote presentation visual on deep obsidian black (#090B10), floating translucent glassmorphic modules with subtle cyan and violet rim lighting, razor-sharp computer science diagram.',
  },
  {
    id: 'edu-swiss-academic',
    nameVi: 'Đồ Họa Thụy Sĩ Học Thuật',
    nameEn: 'Swiss Academic Motion',
    category: 'university',
    categoryLabelVi: 'Chuẩn Đại học · Thiết kế & NN',
    domainHintVi: 'Thiết kế Đồ họa, Nội thất, Ngoại ngữ, Truyền thông, Mỹ thuật',
    defaultThemeId: 'slate-academic',
    recommendedSubtitlePreset: 'light-box',
    featuredUniversity: true,
    previewBg: '#F2F2EF',
    previewPrimary: '#0A0A0A',
    previewAccent: '#D92D20',
    previewInk: '#0A0A0A',
    h5DirectiveEn:
      'Swiss International Typographic Academic style: crisp off-white architectural grid (#F2F2EF), stark black structural typography (#0A0A0A) and bold Swiss crimson accent (#D92D20), sharp geometric alignment, clean modernist editorial discipline.',
    infographicPromptEn:
      'Swiss International Typographic Style modern academic infographic on light architectural grid (#F2F2EF), bold black sans-serif typography, geometric crimson red focal accents (#D92D20), museum-grade graphic design clarity.',
  },
  {
    id: 'edu-arch-massing',
    nameVi: 'Sa bàn Khối Trắng Kiến trúc',
    nameEn: 'Architectural White Massing',
    category: 'university',
    categoryLabelVi: 'Chuẩn Đại học · Kiến trúc 3D',
    domainHintVi: 'Kiến trúc, Quy hoạch Đô thị, Cảnh quan, Xây dựng, Nội thất 3D',
    defaultThemeId: 'midnight-tech',
    recommendedSubtitlePreset: 'academic-dark',
    featuredUniversity: true,
    previewBg: '#0B0D12',
    previewPrimary: '#F3F3F1',
    previewAccent: '#FFA13D',
    previewInk: '#F1EFE9',
    h5DirectiveEn:
      'Projection-Mapped Architectural White Massing style: dark gallery room backdrop (#0B0D12), matte architectural white 3D models on graphite plinth (prefer ThreeViz.whiteMassingStage / ThreeViz.explodedArch / ThreeViz.sectionCut / SimViz.flowField), warm amber spotlight (#FFA13D) and crisp monospace elevation measurements.',
    infographicPromptEn:
      'Architectural gallery white massing model on a dark graphite plinth (#0B0D12), crisp matte white extruded buildings illuminated by warm amber projection light (#FFA13D) with soft architectural shadows and thin dimension leaders.',
  },
  {
    id: 'edu-chalkboard',
    nameVi: 'Bảng Đen Phấn Trắng Lớp học',
    nameEn: 'Classroom Matte Chalkboard',
    category: 'university',
    categoryLabelVi: 'Chuẩn Đại học · Giảng đường',
    domainHintVi: 'Toán học, Vật lý, Ngôn ngữ, Sư phạm, Sửa sai lầm khái niệm',
    defaultThemeId: 'midnight-tech',
    recommendedSubtitlePreset: 'classic',
    featuredUniversity: true,
    previewBg: '#1B342B',
    previewPrimary: '#F4F3EC',
    previewAccent: '#F59E0B',
    previewInk: '#F4F3EC',
    h5DirectiveEn:
      'Authentic Classroom Matte Chalkboard style: deep ink-green slate surface (#1B342B) with fine matte grain, clean white chalk structure (#F4F3EC) and a single warm amber-orange chalk highlight (#F59E0B) reserved strictly for the focal concept, calm blackboard clarity with zero neon glow.',
    infographicPromptEn:
      'Clean matte deep green classroom chalkboard (#1B342B) with crisp white chalk diagrams and a single warm amber chalk highlight (#F59E0B), uncluttered academic blackboard teaching aesthetic.',
  },
  {
    id: 'edu-case-dossier',
    nameVi: 'Hồ Sơ Phân Tích (Documentary)',
    nameEn: 'Visual Investigation Dossier',
    category: 'university',
    categoryLabelVi: 'Chuẩn Đại học · Luật & Điều tra',
    domainHintVi: 'Luật học, Kiểm toán, Lịch sử, Phân tích Sự cố, Báo chí dữ liệu',
    defaultThemeId: 'midnight-tech',
    recommendedSubtitlePreset: 'academic-dark',
    featuredUniversity: true,
    previewBg: '#0B0C0E',
    previewPrimary: '#ECEAE4',
    previewAccent: '#FF4A2E',
    previewInk: '#ECEAE4',
    h5DirectiveEn:
      'Cold Documentary Visual Investigation Dossier style: obsidian desk backdrop (#0B0C0E), hard-edged 1px hairline evidence panels (#141619, border #2E3238), warm off-white ink (#ECEAE4), and ONE signal red accent (#FF4A2E) strictly pointing at key evidence, sync timestamps, and verdicts.',
    infographicPromptEn:
      'Forensic documentary visual investigation board on obsidian charcoal desk (#0B0C0E), crisp 1px hairline evidence panels, monochrome data schematics highlighted by a single sharp signal-red focal marker (#FF4A2E).',
  },
  {
    id: 'editorial-flat-vector',
    nameVi: 'Vector Phẳng Báo chí',
    nameEn: 'Editorial Flat Vector',
    category: 'business',
    categoryLabelVi: 'Kinh tế & Quản trị',
    domainHintVi: 'Kinh tế, Tài chính, Quản trị, Giải thích khái niệm',
    defaultThemeId: 'cream-editorial',
    previewBg: '#F9F6F0',
    previewPrimary: '#1E3A8A',
    previewAccent: '#D97706',
    previewInk: '#0F172A',
    h5DirectiveEn:
      'Editorial Flat Vector style: warm off-white editorial surface, crisp thin dark outlines, clean flat geometric diagrams, structured callout badges, subtle drop shadows, high-legibility magazine infographic look.',
    infographicPromptEn:
      'Editorial flat vector educational infographic illustration on a crisp clean off-white canvas, modern geometric characters and icons, clear 3-step left-to-right visual flow with arrows, minimal clean outlines, magazine diagram aesthetic, ultra sharp, zero garbled text.',
  },
  {
    id: 'isometric-3d',
    nameVi: 'Minh họa Isometric 3D',
    nameEn: 'Isometric Illustration',
    category: 'tech',
    categoryLabelVi: 'CNTT & Kỹ thuật',
    domainHintVi: 'Kiến trúc hệ thống, Quy trình vận hành, Logistics, Kỹ thuật',
    defaultThemeId: 'slate-academic',
    previewBg: '#F1F5F9',
    previewPrimary: '#2563EB',
    previewAccent: '#F59E0B',
    previewInk: '#0F172A',
    h5DirectiveEn:
      'Isometric 3D technical explainer style: clean light slate backdrop, isometric 30-degree layered blocks and directional connectors, crisp shadows, modern product/engineering diagram look.',
    infographicPromptEn:
      'Clean isometric 3D vector infographic illustration on soft light gray-white studio background, crisp architectural/technical isometric modules connected by glowing directional arrows, modern SaaS explainer aesthetic, soft ambient shadows, no gibberish text.',
  },
  {
    id: 'classic-clean',
    nameVi: 'Học thuật Sạch chuẩn',
    nameEn: 'Classic Clean',
    category: 'education',
    categoryLabelVi: 'Giáo dục & Y Sinh',
    domainHintVi: 'Y Dược, Sinh học, Khoa học phổ thông, Bài giảng chuẩn',
    defaultThemeId: 'slate-academic',
    previewBg: '#F8FAFC',
    previewPrimary: '#0D9488',
    previewAccent: '#2563EB',
    previewInk: '#0F172A',
    h5DirectiveEn:
      'Classic Clean textbook diagram style: pure bright academic canvas, generous breathing room, balanced rounded cards, clear color-coded labels, calm medical/scientific clarity.',
    infographicPromptEn:
      'Classic clean modern textbook diagram illustration on bright pure white background, clear anatomical/scientific visual metaphors, neat structured layout, calm balanced colors, crisp educational clarity, no cluttered text.',
  },
  {
    id: 'white-on-navy',
    nameVi: 'Nét Trắng Nền Navy (3B1B)',
    nameEn: 'White on Navy',
    category: 'education',
    categoryLabelVi: 'Toán & Vật lý',
    domainHintVi: 'Toán học, Vật lý, Kỹ thuật điện, 3Blue1Brown',
    defaultThemeId: 'midnight-tech',
    previewBg: '#0B1120',
    previewPrimary: '#38BDF8',
    previewAccent: '#F59E0B',
    previewInk: '#F8FAFC',
    h5DirectiveEn:
      '3Blue1Brown White-on-Navy style: deep midnight navy blueprint backdrop, luminous white/cyan vector line art, crisp LaTeX equations, glowing accent highlights for key mathematical insights.',
    infographicPromptEn:
      '3Blue1Brown inspired white-on-navy mathematical & engineering blueprint illustration on deep midnight navy background, crisp luminous white and cyan geometric line art with warm amber highlights, precision scientific visual.',
  },
  {
    id: 'sketch-notebook',
    nameVi: 'Vở Ghi chú Phác thảo',
    nameEn: 'Sketch Notebook',
    category: 'education',
    categoryLabelVi: 'Giáo dục & Học thuật',
    domainHintVi: 'Bài giảng đại học, Ôn thi, Sơ đồ tư duy, Toán cơ bản',
    defaultThemeId: 'cream-editorial',
    previewBg: '#FAF7F0',
    previewPrimary: '#1D4ED8',
    previewAccent: '#EA580C',
    previewInk: '#1E293B',
    h5DirectiveEn:
      'Sketch Notebook style: subtle graph-paper notebook background, SketchViz / Rough.js hand-drawn blue ink strokes, highlighter marker accents, approachable academic study-notes feel.',
    infographicPromptEn:
      'Clean academic sketch notebook infographic on subtle light cream grid paper, neat blue fountain-pen hand-drawn diagrams with warm highlighter accents, clear step-by-step study notes illustration, crisp and legible.',
  },
  {
    id: 'hand-drawn-edu',
    nameVi: 'Vẽ Tay Bảng Giáo dục',
    nameEn: 'Hand-Drawn Education',
    category: 'education',
    categoryLabelVi: 'Giáo dục & Khoa học',
    domainHintVi: 'Khoa học tự nhiên, Sư phạm, Giải thích dễ hiểu',
    defaultThemeId: 'cream-editorial',
    previewBg: '#FFFDF7',
    previewPrimary: '#0F766E',
    previewAccent: '#F59E0B',
    previewInk: '#1C1917',
    h5DirectiveEn:
      'Hand-drawn educational illustration style: warm paper canvas, organic hand-sketched borders and arrows, friendly pastel fills, clear pedagogical step callouts.',
    infographicPromptEn:
      'Friendly hand-drawn colored educational diagram on warm off-white paper, clean ink outlines with soft pastel watercolor-marker fills, charming visual metaphors explaining concepts clearly, zero messy text.',
  },
  {
    id: 'classic-whiteboard',
    nameVi: 'Bảng Trắng Thuyết trình',
    nameEn: 'Classic Whiteboard',
    category: 'education',
    categoryLabelVi: 'Giảng dạy & Luật',
    domainHintVi: 'Luật, Quy trình, Sơ đồ tư duy, Giảng dạy từng bước',
    defaultThemeId: 'slate-academic',
    previewBg: '#FFFFFF',
    previewPrimary: '#111827',
    previewAccent: '#2563EB',
    previewInk: '#111827',
    h5DirectiveEn:
      'Classic Whiteboard explainer style: crisp pure white board surface, bold dark marker line work with one vibrant accent marker color, clean sequential boxes and arrows.',
    infographicPromptEn:
      'Minimalist classic whiteboard explainer drawing on pure white board, crisp black dry-erase marker illustrations with one vibrant accent marker color, sequential flowchart style, ultra clean and uncluttered.',
  },
  {
    id: 'earthy-organic',
    nameVi: 'Hữu cơ Sinh thái',
    nameEn: 'Earthy Organic',
    category: 'education',
    categoryLabelVi: 'Sinh học & Môi trường',
    domainHintVi: 'Sinh học, Môi trường, Nông nghiệp, Công nghệ thực phẩm',
    defaultThemeId: 'emerald-science',
    previewBg: '#F4F7F2',
    previewPrimary: '#5F6F52',
    previewAccent: '#C25E40',
    previewInk: '#1C261B',
    h5DirectiveEn:
      'Earthy Organic editorial style: soft sage-tinted natural canvas, terracotta and forest-green accents, rounded organic cards, calm sustainability/life-sciences aesthetic.',
    infographicPromptEn:
      'Earthy organic modern vector illustration on warm sage-cream canvas, botanical and life-science palette of terracotta and forest sage green, gentle rounded shapes, calm editorial sustainability infographic.',
  },
  {
    id: 'ivory-navy-gold',
    nameVi: 'Kem – Navy – Vàng Sang trọng',
    nameEn: 'Ivory Navy Gold',
    category: 'business',
    categoryLabelVi: 'Kiến trúc & Lãnh đạo',
    domainHintVi: 'Kiến trúc, Quy hoạch, Quản trị chiến lược, Lịch sử',
    defaultThemeId: 'cream-editorial',
    previewBg: '#FBF8F1',
    previewPrimary: '#0A2540',
    previewAccent: '#B7791F',
    previewInk: '#0A2540',
    h5DirectiveEn:
      'Ivory Navy Gold executive editorial style: refined ivory backdrop, deep navy typography and architectural thin rules, muted antique gold highlights, luxury publication polish.',
    infographicPromptEn:
      'Refined executive infographic illustration in ivory, deep navy, and antique gold palette, crisp geometric architectural proportions, museum-grade editorial minimalism, clean visual hierarchy.',
  },
  {
    id: 'navy-red-editorial',
    nameVi: 'Đỏ – Navy Biên tập',
    nameEn: 'Navy & Red Editorial',
    category: 'business',
    categoryLabelVi: 'Luật & Truyền thông',
    domainHintVi: 'Luật học, Hành chính, Báo chí, Phân tích chính sách',
    defaultThemeId: 'crimson-alert',
    previewBg: '#F8FAFC',
    previewPrimary: '#1E3A8A',
    previewAccent: '#DC2626',
    previewInk: '#0F172A',
    h5DirectiveEn:
      'Navy & Red Editorial newspaper style (Economist/Vox inspired): crisp light editorial canvas, authoritative deep navy structures, bold crimson accent bars for warnings/key rules.',
    infographicPromptEn:
      'Authoritative editorial infographic in Vox and Economist magazine style, crisp off-white backdrop, bold deep navy structural elements with sharp crimson red highlight accents, clean civic/legal visual storytelling.',
  },
  {
    id: 'distibyte-terminal',
    nameVi: 'Terminal Lập trình',
    nameEn: 'DistiByte Terminal',
    category: 'tech',
    categoryLabelVi: 'CNTT & AI',
    domainHintVi: 'Lập trình, Hệ điều hành, AI/ML, An toàn thông tin, CSDL',
    defaultThemeId: 'midnight-tech',
    previewBg: '#090D16',
    previewPrimary: '#7C3AED',
    previewAccent: '#06B6D4',
    previewInk: '#F1F5F9',
    h5DirectiveEn:
      'Dark developer terminal & systems architecture style: obsidian code-editor backdrop, neon cyan/violet signal paths, monospace code badges, crisp glowing module boxes.',
    infographicPromptEn:
      'Sleek dark-mode computer science & developer architecture infographic on obsidian charcoal backdrop, glowing cyan and violet neon node pipelines, terminal window motifs, ultra crisp vector tech illustration.',
  },
  {
    id: 'bauhaus-poster',
    nameVi: 'Hình học Bauhaus',
    nameEn: 'Bauhaus Poster',
    category: 'creative',
    categoryLabelVi: 'Thiết kế & Sáng tạo',
    domainHintVi: 'Thiết kế đồ họa, Mỹ thuật, Kiến trúc hiện đại, Tư duy thiết kế',
    defaultThemeId: 'cream-editorial',
    previewBg: '#F6F1E7',
    previewPrimary: '#1D4ED8',
    previewAccent: '#DC2626',
    previewInk: '#111827',
    h5DirectiveEn:
      'Bauhaus geometric poster style: bold primary geometric primitives (circles, triangles, clean grids), strong typographic contrast, Swiss/Bauhaus modernist balance.',
    infographicPromptEn:
      'Modernist Bauhaus educational poster infographic on warm archival paper, bold clean geometric primitives, balanced primary accents and Swiss grid composition, museum design aesthetic.',
  },
  {
    id: 'doodle-color-pop',
    nameVi: 'Doodle Màu Nổi (Ngoại ngữ)',
    nameEn: 'Doodle Color Pop',
    category: 'creative',
    categoryLabelVi: 'Ngoại ngữ & Sư phạm',
    domainHintVi: 'Ngoại ngữ, Giao tiếp, Kỹ năng mềm, Hướng dẫn sinh viên',
    defaultThemeId: 'cream-editorial',
    previewBg: '#FFFDF5',
    previewPrimary: '#EA580C',
    previewAccent: '#0F766E',
    previewInk: '#18181B',
    h5DirectiveEn:
      'Doodle Color Pop energetic style: bright cheerful cream canvas, playful rounded icon badges, vibrant orange/teal/yellow highlights, engaging friendly student-oriented cards.',
    infographicPromptEn:
      'Playful colorful doodle pop vector illustration on bright warm cream background, expressive friendly characters and dialogue objects, vibrant orange and teal highlights, upbeat language-learning infographic.',
  },
  {
    id: 'soft-3d-coral',
    nameVi: '3D Mềm Hiện đại',
    nameEn: 'Soft 3D Coral',
    category: 'creative',
    categoryLabelVi: 'Du lịch & Truyền thông',
    domainHintVi: 'Du lịch, Marketing, Khởi nghiệp, Kể chuyện thương hiệu',
    defaultThemeId: 'slate-academic',
    previewBg: '#F8F7FC',
    previewPrimary: '#7C3AED',
    previewAccent: '#F97316',
    previewInk: '#1E1B4B',
    h5DirectiveEn:
      'Soft 3D modern clay/glassmorphism style: airy light lavender-white surface, soft rounded 3D-shaded cards with subtle specular borders, coral and purple modern highlights.',
    infographicPromptEn:
      'Soft 3D clay-render modern educational infographic on airy light neutral background, smooth matte 3D miniature icons and floating platforms, warm coral and soft purple palette, studio softbox lighting.',
  },
  {
    id: 'edu-light-grid',
    nameVi: 'Lưới Kỹ Thuật Sáng',
    nameEn: 'Subtle Light Technical Grid',
    category: 'university',
    categoryLabelVi: 'Lưới kỹ thuật · Khoa học',
    domainHintVi: 'Kiến trúc, Xây dựng, Điện – Điện tử, Toán, Lập trình, Phân tích hệ thống',
    defaultThemeId: 'slate-academic',
    recommendedSubtitlePreset: 'light-box',
    previewBg: '#F8FAFC',
    previewPrimary: '#1E293B',
    previewAccent: '#0284C7',
    previewInk: '#1E293B',
    h5DirectiveEn:
      'Subtle Light Technical Grid style: crisp anti-glare #F8FAFC surface with delicate static #E2E8F0 drafting grid & dot matrix (45% opacity), charcoal slate ink (#1E293B), precision architectural and engineering clarity.',
    infographicPromptEn:
      'Clean architectural and technical lecture slide on subtle off-white drafting grid (#F8FAFC with faint #E2E8F0 grid lines), charcoal slate typography (#1E293B), precision diagrams.',
  },
  {
    id: 'edu-mesh-sky',
    nameVi: 'Chuyển Sắc Xanh Trời',
    nameEn: 'Soft Sky Pastel Mesh',
    category: 'education',
    categoryLabelVi: 'Chuyển sắc nhẹ · Công nghệ',
    domainHintVi: 'Slide mở đầu, CNTT, Khoa học dữ liệu, Tổng quan khái niệm',
    defaultThemeId: 'slate-academic',
    recommendedSubtitlePreset: 'light-box',
    previewBg: '#E0F2FE',
    previewPrimary: '#0369A1',
    previewAccent: '#2563EB',
    previewInk: '#1E293B',
    h5DirectiveEn:
      'Soft Sky Mesh minimal gradient style: delicate pastel sky-blue (#E0F2FE) corner aura fading into a clean airy #FFFFFF center, high-contrast charcoal text (#1E293B), modern trustworthy academic tech aesthetic.',
    infographicPromptEn:
      'Minimal modern lecture slide with soft pastel sky blue (#E0F2FE) subtle corner gradient fading into pure airy white center, crisp charcoal typography (#1E293B).',
  },
  {
    id: 'edu-mesh-mint',
    nameVi: 'Chuyển Sắc Ngọc Kem',
    nameEn: 'Soft Mint Cream Mesh',
    category: 'creative',
    categoryLabelVi: 'Chuyển sắc nhẹ · Sáng tạo',
    domainHintVi: 'Thiết kế, Nội thất, Ngoại ngữ, Du lịch, Kinh tế sáng tạo',
    defaultThemeId: 'cream-editorial',
    recommendedSubtitlePreset: 'reel-beige',
    previewBg: '#ECFDF5',
    previewPrimary: '#047857',
    previewAccent: '#D97706',
    previewInk: '#1E293B',
    h5DirectiveEn:
      'Soft Mint-to-Cream pastel mesh style: gentle mint (#ECFDF5) and warm cream (#FFFBEB) edge glow leaving a bright uncluttered center, deep charcoal ink (#1E293B), calm creative studio feel.',
    infographicPromptEn:
      'Minimal creative educational slide with gentle pastel mint (#ECFDF5) to warm cream (#FFFBEB) edge gradient and open bright center, crisp charcoal ink (#1E293B).',
  },
  {
    id: 'edu-charcoal-matte',
    nameVi: 'Than Chì Lì (Charcoal)',
    nameEn: 'Charcoal Matte Zinc 900',
    category: 'tech',
    categoryLabelVi: 'Tối chống lóa · Thực hành',
    domainHintVi: 'Demo code, Mô phỏng 3D, Thiết kế Đồ họa, Bài giảng buổi tối',
    defaultThemeId: 'obsidian-dark',
    recommendedSubtitlePreset: 'classic',
    previewBg: '#18181B',
    previewPrimary: '#F4F4F5',
    previewAccent: '#38BDF8',
    previewInk: '#F1F5F9',
    h5DirectiveEn:
      'Anti-glare Charcoal Matte dark style: neutral Zinc 900 (#18181B) matte background with elevated Zinc 800 (#27272A) cards and crisp #F1F5F9 text (WCAG >= 15:1), zero blue cast for color-accurate 3D and graphics.',
    infographicPromptEn:
      'Anti-glare matte charcoal dark lecture canvas (#18181B) with crisp Slate 100 typography (#F1F5F9) and clean elevated cards (#27272A) for code and 3D demos.',
  },
];

export function getVisualArtStyle(id?: VisualArtStyleId): VisualArtStyleSpec {
  return VISUAL_ART_STYLES.find((s) => s.id === id) ?? VISUAL_ART_STYLES[0];
}

/**
 * Deterministic Visual Art Style Skin CSS injected by `applyThemeToH5Html()`.
 * Transforms surface texture, grid/drafting lines, card chrome, and typographic feel
 * instantaneously across Studio, 16:9/9:16 Render, MP4, Embed, and Standalone LMS HTML
 * without spending extra AI tokens or breaking any of our 22 offline simulation engines.
 */
export interface ArtStyleSurfaceTokens {
  isDark: boolean;
  bgTop: string;
  bgMid: string;
  bgBottom: string;
  inkPrimary: string;
  inkSecondary: string;
  surface: string;
  surfaceSoft: string;
  surfaceElevated: string;
  border: string;
}

export function getArtStyleSurfaceTokens(artStyleId?: VisualArtStyleId): ArtStyleSurfaceTokens | undefined {
  if (!artStyleId) return undefined;
  switch (artStyleId) {
    case 'edu-whiteboard':
    case 'classic-whiteboard':
      return {
        isDark: false,
        bgTop: '#F9F9F7',
        bgMid: '#F7F7F5',
        bgBottom: '#F1F1ED',
        inkPrimary: '#18181B',
        inkSecondary: '#3F3F46',
        surface: '#FFFFFF',
        surfaceSoft: 'rgba(255,255,255,0.78)',
        surfaceElevated: '#FFFFFF',
        border: 'rgba(24,24,27,0.18)',
      };
    case 'edu-blueprint':
    case 'white-on-navy':
      return {
        isDark: true,
        bgTop: '#1E3A5F',
        bgMid: '#132847',
        bgBottom: '#0F172A',
        inkPrimary: '#F0F9FF',
        inkSecondary: '#CBD5E1',
        surface: 'rgba(15,28,52,0.88)',
        surfaceSoft: 'rgba(24,48,82,0.64)',
        surfaceElevated: 'rgba(22,44,78,0.94)',
        border: 'rgba(125,211,252,0.28)',
      };
    case 'edu-data-story':
      return {
        isDark: false,
        bgTop: '#F8F7F3',
        bgMid: '#F5F4F0',
        bgBottom: '#F1EFE8',
        inkPrimary: '#111827',
        inkSecondary: '#374151',
        surface: '#FFFFFF',
        surfaceSoft: 'rgba(255,255,255,0.76)',
        surfaceElevated: '#FFFFFF',
        border: '#D6D3C9',
      };
    case 'edu-dark-keynote':
    case 'distibyte-terminal':
      return {
        isDark: true,
        bgTop: '#162033',
        bgMid: '#0F172A',
        bgBottom: '#0B1120',
        inkPrimary: '#F1F5F9',
        inkSecondary: '#CBD5E1',
        surface: 'rgba(30,41,59,0.90)',
        surfaceSoft: 'rgba(30,41,59,0.65)',
        surfaceElevated: '#1E293B',
        border: 'rgba(148,163,184,0.24)',
      };
    case 'edu-charcoal-matte':
      return {
        isDark: true,
        bgTop: '#1F1F23',
        bgMid: '#18181B',
        bgBottom: '#121215',
        inkPrimary: '#F1F5F9',
        inkSecondary: '#A1A1AA',
        surface: 'rgba(39,39,42,0.90)',
        surfaceSoft: 'rgba(39,39,42,0.64)',
        surfaceElevated: '#27272A',
        border: 'rgba(244,244,245,0.16)',
      };
    case 'edu-light-grid':
      return {
        isDark: false,
        bgTop: '#F8FAFC',
        bgMid: '#F8FAFC',
        bgBottom: '#F1F5F9',
        inkPrimary: '#1E293B',
        inkSecondary: '#475569',
        surface: '#FFFFFF',
        surfaceSoft: 'rgba(255,255,255,0.86)',
        surfaceElevated: '#FFFFFF',
        border: '#CBD5E1',
      };
    case 'edu-mesh-sky':
      return {
        isDark: false,
        bgTop: '#E0F2FE',
        bgMid: '#F8FCFF',
        bgBottom: '#FFFFFF',
        inkPrimary: '#1E293B',
        inkSecondary: '#475569',
        surface: 'rgba(255,255,255,0.92)',
        surfaceSoft: 'rgba(255,255,255,0.78)',
        surfaceElevated: '#FFFFFF',
        border: '#BAE6FD',
      };
    case 'edu-mesh-mint':
      return {
        isDark: false,
        bgTop: '#ECFDF5',
        bgMid: '#FCFDFB',
        bgBottom: '#FFFBEB',
        inkPrimary: '#1E293B',
        inkSecondary: '#475569',
        surface: 'rgba(255,255,255,0.92)',
        surfaceSoft: 'rgba(255,255,255,0.78)',
        surfaceElevated: '#FFFFFF',
        border: '#D1FAE5',
      };
    case 'edu-swiss-academic':
    case 'bauhaus-poster':
      return {
        isDark: false,
        bgTop: '#F5F5F2',
        bgMid: '#F2F2EF',
        bgBottom: '#EAEAE5',
        inkPrimary: '#0A0A0A',
        inkSecondary: '#3F3F46',
        surface: '#FFFFFF',
        surfaceSoft: 'rgba(255,255,255,0.84)',
        surfaceElevated: '#FFFFFF',
        border: 'rgba(10,10,10,0.18)',
      };
    case 'isometric-3d':
      return {
        isDark: false,
        bgTop: '#F6F1E6',
        bgMid: '#F2ECE0',
        bgBottom: '#EAE2D3',
        inkPrimary: '#2E2522',
        inkSecondary: '#574944',
        surface: '#FBF6EC',
        surfaceSoft: 'rgba(251,246,236,0.78)',
        surfaceElevated: '#FFFDF8',
        border: 'rgba(46,37,34,0.22)',
      };
    case 'edu-arch-massing':
      return {
        isDark: true,
        bgTop: '#10131A',
        bgMid: '#0B0D12',
        bgBottom: '#07080B',
        inkPrimary: '#F1EFE9',
        inkSecondary: '#D6D3CD',
        surface: 'rgba(23,26,33,0.88)',
        surfaceSoft: 'rgba(32,36,46,0.62)',
        surfaceElevated: 'rgba(28,32,42,0.94)',
        border: 'rgba(241,239,233,0.20)',
      };
    case 'edu-chalkboard':
      return {
        isDark: true,
        bgTop: '#1E3A30',
        bgMid: '#1B342B',
        bgBottom: '#152A22',
        inkPrimary: '#F4F3EC',
        inkSecondary: '#D8DFD8',
        surface: 'rgba(20,40,33,0.80)',
        surfaceSoft: 'rgba(20,40,33,0.58)',
        surfaceElevated: 'rgba(16,34,28,0.90)',
        border: 'rgba(244,243,236,0.30)',
      };
    case 'edu-case-dossier':
      return {
        isDark: true,
        bgTop: '#101215',
        bgMid: '#0B0C0E',
        bgBottom: '#08090B',
        inkPrimary: '#ECEAE4',
        inkSecondary: '#C8C5BC',
        surface: '#141619',
        surfaceSoft: 'rgba(20,22,25,0.76)',
        surfaceElevated: '#1A1D21',
        border: '#2E3238',
      };
    case 'editorial-flat-vector':
      return {
        isDark: false,
        bgTop: '#FAF8F5',
        bgMid: '#F7F5F0',
        bgBottom: '#F3F1EC',
        inkPrimary: '#1E293B',
        inkSecondary: '#475569',
        surface: '#FFFFFF',
        surfaceSoft: 'rgba(255,255,255,0.84)',
        surfaceElevated: '#FFFDF9',
        border: '#E5E0D5',
      };
    case 'classic-clean':
      return {
        isDark: false,
        bgTop: '#F8F9FA',
        bgMid: '#F8F9FA',
        bgBottom: '#F1F5F9',
        inkPrimary: '#1E293B',
        inkSecondary: '#475569',
        surface: '#FFFFFF',
        surfaceSoft: 'rgba(255,255,255,0.88)',
        surfaceElevated: '#FFFFFF',
        border: '#E2E8F0',
      };
    default:
      return undefined;
  }
}

export function buildVisualArtStyleSkinCss(artStyleId?: VisualArtStyleId): string {
  if (!artStyleId) return '';
  const tk = getArtStyleSurfaceTokens(artStyleId);
  const rootVarBlock = tk
    ? `
  :root, html, body {
    --bg: ${tk.bgMid};
    --surface: ${tk.surface};
    --surface-muted: ${tk.surfaceSoft};
    --ink: ${tk.inkPrimary};
    --muted: ${tk.inkSecondary};
    --border: ${tk.border};
    --st-bg: ${tk.bgMid};
    --st-bg-top: ${tk.bgTop};
    --st-bg-bottom: ${tk.bgBottom};
    --st-surface: ${tk.surface};
    --st-surface-soft: ${tk.surfaceSoft};
    --st-surface-elevated: ${tk.surfaceElevated};
    --st-ink: ${tk.inkPrimary};
    --st-muted: ${tk.inkSecondary};
    --st-border: ${tk.border};
  }`
    : '';
  const htmlBodySel = 'html, body, html:not([data-dsl-skin]), body:not([data-dsl-skin]), html[data-dsl-skin], body[data-dsl-skin]';
  switch (artStyleId) {
    case 'edu-whiteboard':
    case 'classic-whiteboard':
      return `${rootVarBlock}
  ${htmlBodySel} {
    background-color: #F7F7F5 !important;
    background-image:
      radial-gradient(circle at 18% 12%, rgba(255,255,255,0.9) 0%, rgba(247,247,245,0) 60%),
      radial-gradient(rgba(24,24,27,0.045) 1px, transparent 1px) !important;
    background-size: 100% 100%, 22px 22px !important;
    color: #18181B !important;
  }
  .h5-card, .h5-panel, .card, .info-card, .step-card, .proc-card {
    background: #FFFFFF !important;
    border: 2px solid #27272A !important;
    border-radius: 12px !important;
    box-shadow: 4px 4px 0 rgba(217,107,67,0.22) !important;
    color: #18181B !important;
  }
  .h5-svg-box, .viz-box, .chart-box {
    background: #F9F9F6 !important;
    border: 2px solid #27272A !important;
    border-radius: 14px !important;
    box-shadow: 5px 5px 0 rgba(24,24,27,0.08) !important;
    padding: 0 !important;
    overflow: hidden !important;
  }
  h1, .h5-title, .scene-title {
    color: #18181B !important;
    border-bottom-color: #D96B43 !important;
  }`;

    case 'edu-blueprint':
    case 'white-on-navy':
      return `${rootVarBlock}
  ${htmlBodySel} {
    background-color: #1E3A5F !important;
    background-image:
      linear-gradient(rgba(255, 255, 255, 0.085) 1px, transparent 1px),
      linear-gradient(90deg, rgba(255, 255, 255, 0.085) 1px, transparent 1px),
      radial-gradient(ellipse 90% 85% at 50% 42%, #1E3A5F 0%, #132847 58%, #0F172A 100%) !important;
    background-size: 32px 32px, 32px 32px, 100% 100% !important;
    color: #F0F9FF !important;
  }
  .h5-card, .h5-panel, .card, .info-card, .step-card, .proc-card {
    background: rgba(15, 28, 52, 0.88);
    border: 1px solid rgba(125, 211, 252, 0.28);
    border-radius: 10px;
    color: #F0F9FF;
  }
  h1, .h5-title, .scene-title {
    color: #F0F9FF;
  }`;

    case 'edu-data-story':
      return `${rootVarBlock}
  ${htmlBodySel} {
    background-color: #F5F4F0 !important;
    background-image:
      linear-gradient(rgba(15, 23, 42, 0.042) 1px, transparent 1px),
      linear-gradient(90deg, rgba(15, 23, 42, 0.042) 1px, transparent 1px),
      linear-gradient(180deg, #F8F7F3 0%, #F1EFE8 100%) !important;
    background-size: 36px 36px, 36px 36px, 100% 100% !important;
    color: #111827 !important;
  }
  .h5-card, .h5-panel, .card, .info-card, .step-card, .proc-card {
    background: #FFFFFF !important;
    border: 1px solid #D6D3C9 !important;
    border-top: 3px solid #3B6E9C !important;
    border-radius: 6px !important;
    box-shadow: 0 4px 14px rgba(17,24,39,0.05) !important;
    color: #111827 !important;
  }
  .h5-svg-box, .viz-box, .chart-box {
    background: #FFFFFF !important;
    border: 1px solid #D6D3C9 !important;
    border-radius: 6px !important;
  }
  h1, .h5-title, .scene-title {
    font-family: Georgia, "Times New Roman", "Noto Serif", serif !important;
    color: #0F172A !important;
    letter-spacing: -0.015em !important;
  }`;

    case 'edu-dark-keynote':
    case 'distibyte-terminal':
      return `${rootVarBlock}
  ${htmlBodySel} {
    background-color: #0F172A !important;
    background-image:
      radial-gradient(ellipse 90% 82% at 50% 42%, #162033 0%, #0F172A 62%, #0B1120 100%) !important;
    background-size: 100% 100% !important;
    color: #F1F5F9 !important;
  }
  .h5-card, .h5-panel, .card, .info-card, .step-card, .proc-card {
    background: rgba(30, 41, 59, 0.90);
    border: 1px solid rgba(148, 163, 184, 0.24);
    border-radius: 12px;
    color: #F1F5F9;
  }
  h1, .h5-title, .scene-title {
    color: #F8FAFC;
  }`;

    case 'edu-charcoal-matte':
      return `${rootVarBlock}
  ${htmlBodySel} {
    background-color: #18181B !important;
    background-image:
      radial-gradient(ellipse 88% 80% at 50% 44%, #1F1F23 0%, #18181B 60%, #121215 100%) !important;
    background-size: 100% 100% !important;
    color: #F1F5F9 !important;
  }
  .h5-card, .h5-panel, .card, .info-card, .step-card, .proc-card {
    background: rgba(39, 39, 42, 0.90);
    border: 1px solid rgba(244, 244, 245, 0.16);
    border-radius: 12px;
    color: #F1F5F9;
  }
  h1, .h5-title, .scene-title {
    color: #F4F4F5;
  }`;

    case 'edu-light-grid':
      return `${rootVarBlock}
  ${htmlBodySel} {
    background-color: #F8FAFC !important;
    background-image:
      linear-gradient(rgba(203, 213, 225, 0.45) 1px, transparent 1px),
      linear-gradient(90deg, rgba(203, 213, 225, 0.45) 1px, transparent 1px),
      radial-gradient(rgba(148, 163, 184, 0.35) 1px, transparent 1px) !important;
    background-size: 28px 28px, 28px 28px, 28px 28px !important;
    color: #1E293B !important;
  }
  .h5-card, .h5-panel, .card, .info-card, .step-card, .proc-card {
    background: rgba(255, 255, 255, 0.94);
    border: 1px solid #CBD5E1;
    border-radius: 10px;
    box-shadow: 0 3px 12px rgba(15,23,42,0.04);
    color: #1E293B;
  }
  h1, .h5-title, .scene-title {
    color: #1E293B;
  }`;

    case 'edu-mesh-sky':
      return `${rootVarBlock}
  ${htmlBodySel} {
    background-color: #FFFFFF !important;
    background-image:
      radial-gradient(ellipse 68% 58% at 8% 8%, rgba(224, 242, 254, 0.95) 0%, rgba(224, 242, 254, 0) 68%),
      radial-gradient(ellipse 62% 54% at 92% 92%, rgba(224, 242, 254, 0.78) 0%, rgba(255, 255, 255, 0) 68%),
      linear-gradient(135deg, #F0F9FF 0%, #FFFFFF 48%, #F8FAFC 100%) !important;
    background-size: 100% 100%, 100% 100%, 100% 100% !important;
    color: #1E293B !important;
  }
  .h5-card, .h5-panel, .card, .info-card, .step-card, .proc-card {
    background: rgba(255, 255, 255, 0.92);
    border: 1px solid #BAE6FD;
    border-radius: 12px;
    box-shadow: 0 4px 16px rgba(14,165,233,0.06);
    color: #1E293B;
  }
  h1, .h5-title, .scene-title {
    color: #1E293B;
  }`;

    case 'edu-mesh-mint':
      return `${rootVarBlock}
  ${htmlBodySel} {
    background-color: #FFFDF9 !important;
    background-image:
      radial-gradient(ellipse 66% 56% at 10% 10%, rgba(236, 253, 245, 0.96) 0%, rgba(236, 253, 245, 0) 68%),
      radial-gradient(ellipse 66% 56% at 90% 90%, rgba(255, 251, 235, 0.96) 0%, rgba(255, 251, 235, 0) 68%),
      linear-gradient(135deg, #F2FCF7 0%, #FFFFFF 50%, #FFFDF5 100%) !important;
    background-size: 100% 100%, 100% 100%, 100% 100% !important;
    color: #1E293B !important;
  }
  .h5-card, .h5-panel, .card, .info-card, .step-card, .proc-card {
    background: rgba(255, 255, 255, 0.92);
    border: 1px solid #D1FAE5;
    border-radius: 12px;
    box-shadow: 0 4px 16px rgba(16,185,129,0.05);
    color: #1E293B;
  }
  h1, .h5-title, .scene-title {
    color: #1E293B;
  }`;

    case 'edu-swiss-academic':
    case 'bauhaus-poster':
      return `${rootVarBlock}
  ${htmlBodySel} {
    background-color: #F2F2EF !important;
    background-image:
      linear-gradient(rgba(10,10,10,0.055) 1px, transparent 1px),
      linear-gradient(90deg, rgba(10,10,10,0.055) 1px, transparent 1px) !important;
    background-size: 64px 64px !important;
    color: #0A0A0A !important;
  }
  .h5-card, .h5-panel, .card, .info-card, .step-card, .proc-card {
    background: #FFFFFF !important;
    border: 1.5px solid #0A0A0A !important;
    border-left: 5px solid #D92D20 !important;
    border-radius: 2px !important;
    box-shadow: none !important;
    color: #0A0A0A !important;
  }
  .h5-svg-box, .viz-box, .chart-box {
    background: #FFFFFF !important;
    border: 1.5px solid #0A0A0A !important;
    border-radius: 2px !important;
    box-shadow: none !important;
  }
  h1, .h5-title, .scene-title {
    color: #0A0A0A !important;
    font-weight: 900 !important;
    letter-spacing: -0.03em !important;
  }`;

    case 'isometric-3d':
      return `${rootVarBlock}
  ${htmlBodySel} {
    background-color: #F2ECE0 !important;
    background-image:
      radial-gradient(rgba(46,37,34,0.14) 1.15px, transparent 1.15px),
      radial-gradient(rgba(46,37,34,0.14) 1.15px, transparent 1.15px) !important;
    background-size: 28px 16px !important;
    background-position: 0 0, 14px 8px !important;
    color: #2E2522 !important;
  }
  .h5-card, .h5-panel, .card, .info-card, .step-card, .proc-card {
    background: #FBF6EC !important;
    border: 1.5px solid #2E2522 !important;
    border-radius: 8px !important;
    box-shadow: 5px 5px 0 rgba(46,37,34,0.12) !important;
    color: #2E2522 !important;
  }
  .h5-svg-box, .viz-box, .chart-box {
    background: #F7F1E5 !important;
    border: 1.5px solid rgba(46,37,34,0.22) !important;
    border-radius: 12px !important;
  }
  h1, .h5-title, .scene-title {
    color: #2E2522 !important;
    letter-spacing: -0.015em !important;
  }`;

    case 'edu-arch-massing':
      return `${rootVarBlock}
  ${htmlBodySel} {
    background-color: #0B0D12 !important;
    background-image:
      radial-gradient(ellipse 70% 55% at 50% 45%, rgba(255,161,61,0.08) 0%, rgba(11,13,18,0) 70%),
      linear-gradient(180deg, #10131A 0%, #07080B 100%) !important;
    background-size: 100% 100%, 100% 100% !important;
    color: #F1EFE9 !important;
  }
  .h5-card, .h5-panel, .card, .info-card, .step-card, .proc-card {
    background: rgba(23, 26, 33, 0.88) !important;
    border: 1px solid rgba(241, 239, 233, 0.16) !important;
    border-left: 3px solid #FFA13D !important;
    border-radius: 6px !important;
    color: #F1EFE9 !important;
  }
  .h5-svg-box, .viz-box, .chart-box {
    background: #0F1218 !important;
    border: 1px solid rgba(241, 239, 233, 0.18) !important;
    border-radius: 8px !important;
  }
  h1, .h5-title, .scene-title {
    color: #F1EFE9 !important;
    letter-spacing: -0.02em !important;
  }`;

    case 'edu-chalkboard':
      return `${rootVarBlock}
  ${htmlBodySel} {
    background-color: #1B342B !important;
    background-image:
      radial-gradient(ellipse 80% 60% at 35% 20%, rgba(255,255,255,0.05) 0%, rgba(27,52,43,0) 68%),
      radial-gradient(rgba(244,243,236,0.04) 1px, transparent 1px) !important;
    background-size: 100% 100%, 14px 14px !important;
    color: #F4F3EC !important;
  }
  .h5-card, .h5-panel, .card, .info-card, .step-card, .proc-card {
    background: rgba(20, 40, 33, 0.78) !important;
    border: 1.5px dashed rgba(244, 243, 236, 0.34) !important;
    border-radius: 8px !important;
    box-shadow: none !important;
    color: #F4F3EC !important;
  }
  .h5-svg-box, .viz-box, .chart-box {
    background: rgba(16, 34, 28, 0.84) !important;
    border: 1.5px solid rgba(244, 243, 236, 0.28) !important;
    border-radius: 8px !important;
  }
  h1, .h5-title, .scene-title {
    color: #F4F3EC !important;
    border-bottom-color: #F59E0B !important;
  }`;

    case 'edu-case-dossier':
      return `${rootVarBlock}
  ${htmlBodySel} {
    background-color: #0B0C0E !important;
    background-image:
      linear-gradient(rgba(236,234,228,0.03) 1px, transparent 1px),
      linear-gradient(90deg, rgba(236,234,228,0.03) 1px, transparent 1px) !important;
    background-size: 48px 48px !important;
    color: #ECEAE4 !important;
  }
  .h5-card, .h5-panel, .card, .info-card, .step-card, .proc-card {
    background: #141619 !important;
    border: 1px solid #2E3238 !important;
    border-top: 2px solid #FF4A2E !important;
    border-radius: 2px !important;
    box-shadow: none !important;
    color: #ECEAE4 !important;
  }
  .h5-svg-box, .viz-box, .chart-box {
    background: #141619 !important;
    border: 1px solid #2E3238 !important;
    border-radius: 2px !important;
  }
  h1, .h5-title, .scene-title {
    color: #ECEAE4 !important;
    letter-spacing: -0.02em !important;
  }`;

    case 'editorial-flat-vector':
      return `${rootVarBlock}
  ${htmlBodySel} {
    background-color: #FAF8F5 !important;
    background-image:
      radial-gradient(rgba(120, 113, 108, 0.04) 1px, transparent 1px),
      radial-gradient(ellipse 88% 82% at 50% 45%, #FAF8F5 0%, #F7F5F0 58%, #F3F1EC 100%) !important;
    background-size: 18px 18px, 100% 100% !important;
    color: #1E293B !important;
  }
  .h5-card, .h5-panel, .card, .info-card, .step-card, .proc-card {
    background: #FFFFFF;
    border: 1px solid #E5E0D5;
    border-radius: 12px;
    box-shadow: 0 4px 14px rgba(15,23,42,0.04);
    color: #1E293B;
  }
  h1, .h5-title, .scene-title {
    color: #1E293B;
  }`;

    case 'classic-clean':
      return `${rootVarBlock}
  ${htmlBodySel} {
    background-color: #F8F9FA !important;
    background-image:
      radial-gradient(ellipse 88% 82% at 50% 45%, #F8F9FA 0%, #F4F6F8 65%, #EEF2F6 100%) !important;
    background-size: 100% 100% !important;
    color: #1E293B !important;
  }
  .h5-card, .h5-panel, .card, .info-card, .step-card, .proc-card {
    background: #FFFFFF;
    border: 1px solid #E2E8F0;
    border-radius: 12px;
    box-shadow: 0 4px 14px rgba(15,23,42,0.04);
    color: #1E293B;
  }
  h1, .h5-title, .scene-title {
    color: #1E293B;
  }`;

    default:
      return '';
  }
}

export type BrandPaletteId =
  | 'style-default'
  | 'trust-blue'
  | 'deep-navy'
  | 'tech-purple'
  | 'growth-green'
  | 'calm-teal'
  | 'energy-orange'
  | 'bold-red'
  | 'earthy-warm'
  | 'royal-gold'
  | 'ink-mono'
  | 'fintech-blue';

export interface BrandPaletteSpec {
  id: BrandPaletteId;
  nameVi: string;
  hintVi: string;
  primary: string;
  accent: string;
}

export const BRAND_COLOR_PALETTES: readonly BrandPaletteSpec[] = [
  { id: 'style-default', nameVi: 'Mặc định theo Phong cách', hintVi: 'Giữ đúng bảng màu gốc của Style', primary: '#38BDF8', accent: '#F59E0B' },
  { id: 'trust-blue', nameVi: 'Trust Blue', hintVi: 'Xanh dương + Hổ phách · Chuẩn đại học', primary: '#1D4ED8', accent: '#F59E0B' },
  { id: 'deep-navy', nameVi: 'Deep Navy', hintVi: 'Navy + Xanh trời · Nghiêm túc, kỹ thuật', primary: '#0A2540', accent: '#00A4E4' },
  { id: 'tech-purple', nameVi: 'Tech Purple', hintVi: 'Tím + Cyan · CNTT & AI hiện đại', primary: '#7C3AED', accent: '#06B6D4' },
  { id: 'growth-green', nameVi: 'Growth Green', hintVi: 'Xanh lá + Navy · Kinh tế, tăng trưởng', primary: '#16A34A', accent: '#1E3A8A' },
  { id: 'calm-teal', nameVi: 'Calm Teal', hintVi: 'Ngọc lam + San hô · Y Dược, Sinh học', primary: '#0D9488', accent: '#F97316' },
  { id: 'energy-orange', nameVi: 'Energy Orange', hintVi: 'Cam + Xanh ngọc · Ngoại ngữ, năng động', primary: '#EA580C', accent: '#0F766E' },
  { id: 'bold-red', nameVi: 'Bold Red', hintVi: 'Đỏ + Navy · Luật, Truyền thông, Báo chí', primary: '#DC2626', accent: '#1E3A8A' },
  { id: 'earthy-warm', nameVi: 'Earthy Warm', hintVi: 'Đất nung + Xanh ô-liu · Kiến trúc, Môi trường', primary: '#C25E40', accent: '#5F6F52' },
  { id: 'royal-gold', nameVi: 'Royal Gold', hintVi: 'Vàng đồng + Lục bảo · Mỹ thuật, Du lịch', primary: '#B7791F', accent: '#065F46' },
  { id: 'ink-mono', nameVi: 'Ink Mono', hintVi: 'Đen mực + Xám · Tối giản, bản vẽ kỹ thuật', primary: '#111827', accent: '#6B7280' },
  { id: 'fintech-blue', nameVi: 'Fintech Blue', hintVi: 'Xanh tài chính + Xanh sáng · Tài chính', primary: '#003087', accent: '#00AEEF' },
];

export function getBrandPalette(id?: BrandPaletteId): BrandPaletteSpec {
  return BRAND_COLOR_PALETTES.find((p) => p.id === id) ?? BRAND_COLOR_PALETTES[0];
}

export type RevealAnimationPreset = 'auto' | 'rise' | 'pop' | 'drop' | 'slide' | 'fly' | 'fade';

export const REVEAL_ANIMATION_OPTIONS: readonly {
  id: RevealAnimationPreset;
  labelVi: string;
  hintVi: string;
}[] = [
  { id: 'auto', labelVi: 'Tự động (AI chọn)', hintVi: 'Tự khớp nhịp lời giảng' },
  { id: 'rise', labelVi: 'Trồi lên (Rise)', hintVi: 'Trượt mượt từ dưới lên' },
  { id: 'pop', labelVi: 'Nảy nổi (Pop)', hintVi: 'Phóng nhẹ bật nổi bật' },
  { id: 'drop', labelVi: 'Rơi xuống (Drop)', hintVi: 'Đáp nhẹ từ trên xuống' },
  { id: 'slide', labelVi: 'Trượt ngang (Slide)', hintVi: 'Quét mạch lạc từ trái sang phải' },
  { id: 'fly', labelVi: 'Lướt vào (Fly)', hintVi: 'Lướt nhanh từ mép khung hình' },
  { id: 'fade', labelVi: 'Mờ hiện (Fade)', hintVi: 'Chuyển mượt tối giản' },
];

export interface SubtitlePresetSpec {
  id: SubtitlePreset;
  labelVi: string;
  hintVi: string;
  previewBg: string;
  previewText: string;
  previewHighlight?: string;
}

export const SUBTITLE_PRESET_OPTIONS: readonly SubtitlePresetSpec[] = [
  { id: 'classic', labelVi: 'Classic (Khung tối gọn)', hintVi: 'Chữ trắng trên dải đen mờ bo tròn', previewBg: 'rgba(0,0,0,0.78)', previewText: '#FFFFFF' },
  { id: 'karaoke-gold', labelVi: 'Karaoke (Tô vàng từng từ)', hintVi: 'Chữ in đậm viền đen, tô sáng vàng từ đang đọc', previewBg: '#121216', previewText: '#FFFFFF', previewHighlight: '#FACC15' },
  { id: 'word-box', labelVi: 'Word Box (Hộp tím từng từ)', hintVi: 'Bọc hộp màu nổi quanh đúng từ đang phát âm', previewBg: '#1E1B4B', previewText: '#FFFFFF', previewHighlight: '#7C3AED' },
  { id: 'bold-pop', labelVi: 'Bold Pop (Nổi bật không nền)', hintVi: 'Chữ in hoa đậm viền đen sắc nét', previewBg: '#334155', previewText: '#FFFFFF' },
  { id: 'film-subtitle', labelVi: 'Film Subtitle (Vàng điện ảnh)', hintVi: 'Chữ vàng điện ảnh viền mảnh, không che hình', previewBg: '#1E293B', previewText: '#FFE11A' },
  { id: 'light-box', labelVi: 'Light Box (Hộp sáng sạch)', hintVi: 'Chữ đen đậm trên nền trắng sáng rõ ràng', previewBg: '#FFFFFF', previewText: '#111827' },
  { id: 'pill', labelVi: 'Pill (Viên thuốc xanh)', hintVi: 'Huy hiệu xanh dương bo tròn, nhấn vàng nhạt', previewBg: '#2F5BE0', previewText: '#FFFFFF', previewHighlight: '#FDE047' },
  { id: 'handwritten', labelVi: 'Handwritten (Giấy kem ghi chú)', hintVi: 'Phong cách giấy ghi chú kem ấm thân thiện', previewBg: '#FFF8E1', previewText: '#1F2937' },
  { id: 'reel-beige', labelVi: 'Editorial Beige (Cổ điển)', hintVi: 'Khung phụ đề tự đồng bộ theo màu Theme', previewBg: '#EAE0CE', previewText: '#1E1B18' },
  { id: 'academic-dark', labelVi: 'Academic Slate', hintVi: 'Khung xanh đen học thuật thanh lịch', previewBg: '#0F172A', previewText: '#F8FAFC' },
];

export type UniversityFacultyId =
  | 'it-ai'
  | 'stem-math'
  | 'arch-civil'
  | 'econ-biz'
  | 'law-social'
  | 'med-bio'
  | 'lang-edu'
  | 'tour-design';

export interface UniversityFacultyPreset {
  id: UniversityFacultyId;
  labelVi: string;
  shortVi: string;
  domainVi: string;
  recommendedArtStyle: VisualArtStyleId;
  recommendedPalette: BrandPaletteId;
  recommendedThemeId: VideoThemeId;
  recommendedMixMode: VisualMixMode;
  recommendedSubtitlePreset: SubtitlePreset;
  recommendedSubtitleMode?: SubtitleLanguageMode;
  recommendedReveal: RevealAnimationPreset;
  tipVi: string;
}

export const UNIVERSITY_FACULTY_PRESETS: readonly UniversityFacultyPreset[] = [
  {
    id: 'it-ai',
    labelVi: 'CNTT · AI · Khoa học Dữ liệu',
    shortVi: 'CNTT & AI',
    domainVi: 'Công nghệ thông tin & Trí tuệ nhân tạo',
    recommendedArtStyle: 'distibyte-terminal',
    recommendedPalette: 'tech-purple',
    recommendedThemeId: 'midnight-tech',
    recommendedMixMode: 'auto-hybrid',
    recommendedSubtitlePreset: 'classic',
    recommendedReveal: 'slide',
    tipVi: 'Mạnh về sơ đồ kiến trúc, thuật toán, SQL/Code động bằng H5 Vector',
  },
  {
    id: 'stem-math',
    labelVi: 'Toán · Vật lý · Cơ khí · Điện tử',
    shortVi: 'Toán & Kỹ thuật',
    domainVi: 'Toán học, Vật lý & Kỹ thuật',
    recommendedArtStyle: 'white-on-navy',
    recommendedPalette: 'deep-navy',
    recommendedThemeId: 'midnight-tech',
    recommendedMixMode: 'pure-h5',
    recommendedSubtitlePreset: 'classic',
    recommendedReveal: 'rise',
    tipVi: 'Chuẩn 3Blue1Brown: đồ thị MathViz v2, WebGL 3D & công thức KaTeX chính xác',
  },
  {
    id: 'arch-civil',
    labelVi: 'Kiến trúc · Xây dựng · Nội thất',
    shortVi: 'Kiến trúc & XD',
    domainVi: 'Kiến trúc, Xây dựng & Nội thất',
    recommendedArtStyle: 'ivory-navy-gold',
    recommendedPalette: 'earthy-warm',
    recommendedThemeId: 'cream-editorial',
    recommendedMixMode: 'auto-hybrid',
    recommendedSubtitlePreset: 'reel-beige',
    recommendedReveal: 'fade',
    tipVi: 'Kết hợp ảnh công trình thật (Tỷ lệ vàng, Nắng-Gió) & mặt cắt H5 2D/3D',
  },
  {
    id: 'econ-biz',
    labelVi: 'Kinh tế · Tài chính · Quản trị',
    shortVi: 'Kinh tế & QTKD',
    domainVi: 'Kinh tế, Tài chính & Quản trị kinh doanh',
    recommendedArtStyle: 'editorial-flat-vector',
    recommendedPalette: 'fintech-blue',
    recommendedThemeId: 'cream-editorial',
    recommendedMixMode: 'auto-hybrid',
    recommendedSubtitlePreset: 'light-box',
    recommendedReveal: 'rise',
    tipVi: 'Phong cách Editorial Flat Vector sang trọng, hợp mô hình kinh doanh & Infographic',
  },
  {
    id: 'law-social',
    labelVi: 'Luật · Xã hội · Truyền thông',
    shortVi: 'Luật & Xã hội',
    domainVi: 'Luật học, Hành chính & Khoa học Xã hội',
    recommendedArtStyle: 'navy-red-editorial',
    recommendedPalette: 'bold-red',
    recommendedThemeId: 'slate-academic',
    recommendedMixMode: 'auto-hybrid',
    recommendedSubtitlePreset: 'pill',
    recommendedReveal: 'pop',
    tipVi: 'Bố cục biên tập rõ ràng, bảng so sánh điều khoản & quy trình trực quan',
  },
  {
    id: 'med-bio',
    labelVi: 'Y Dược · Sinh học · Môi trường',
    shortVi: 'Y Dược & Sinh',
    domainVi: 'Y Dược, Sinh học & Môi trường',
    recommendedArtStyle: 'classic-clean',
    recommendedPalette: 'calm-teal',
    recommendedThemeId: 'emerald-science',
    recommendedMixMode: 'auto-hybrid',
    recommendedSubtitlePreset: 'light-box',
    recommendedReveal: 'fade',
    tipVi: 'Nền sáng dịu mắt chuẩn giáo khoa y sinh, minh họa cơ chế & ảnh thực tế',
  },
  {
    id: 'lang-edu',
    labelVi: 'Ngoại ngữ · Sư phạm',
    shortVi: 'Ngoại ngữ',
    domainVi: 'Ngoại ngữ & Khoa học Giáo dục',
    recommendedArtStyle: 'doodle-color-pop',
    recommendedPalette: 'energy-orange',
    recommendedThemeId: 'cream-editorial',
    recommendedMixMode: 'auto-hybrid',
    recommendedSubtitlePreset: 'word-box',
    recommendedSubtitleMode: 'bilingual',
    recommendedReveal: 'pop',
    tipVi: 'Tự bật Song ngữ + phụ đề Word Box tô từng từ giúp sinh viên luyện nghe cực nhanh',
  },
  {
    id: 'tour-design',
    labelVi: 'Du lịch · Thiết kế · Mỹ thuật',
    shortVi: 'Du lịch & TKĐH',
    domainVi: 'Du lịch, Khách sạn & Thiết kế Đồ họa',
    recommendedArtStyle: 'bauhaus-poster',
    recommendedPalette: 'royal-gold',
    recommendedThemeId: 'cream-editorial',
    recommendedMixMode: 'auto-hybrid',
    recommendedSubtitlePreset: 'film-subtitle',
    recommendedReveal: 'slide',
    tipVi: 'Ảnh địa danh/tác phẩm chuẩn tạp chí kết hợp màu sắc nghệ thuật Bauhaus',
  },
];

export function getUniversityFacultyPreset(id?: UniversityFacultyId): UniversityFacultyPreset | undefined {
  return UNIVERSITY_FACULTY_PRESETS.find((f) => f.id === id);
}

/**
 * 7 Streamlined, Discipline-Agnostic Core Visual Backgrounds (0 faculty locking!).
 * Any lecture from ANY industry or subject can pick any of these 7 visual atmospheres freely.
 */
export interface CoreVisualBackgroundSpec {
  artStyleId: VisualArtStyleId;
  themeId: VideoThemeId;
  subtitlePreset: SubtitlePreset;
  nameVi: string;
  toneTagVi: 'Nền Sáng' | 'Nền Tối';
  descVi: string;
  previewBg: string;
  previewPrimary: string;
  previewAccent: string;
  previewInk: string;
}

export const CORE_VISUAL_BACKGROUNDS: readonly CoreVisualBackgroundSpec[] = [
  // ---- Nhóm 1: Nền Sáng (5 chuẩn chống chói, chữ than chì #1E293B, WCAG >= 12:1) ----
  {
    artStyleId: 'classic-clean',
    themeId: 'slate-academic',
    subtitlePreset: 'light-box',
    nameVi: 'Trắng Ngà Studio',
    toneTagVi: 'Nền Sáng',
    descVi: 'Off-White #F8F9FA chống chói + chữ than chì #1E293B cho mọi môn lý thuyết',
    previewBg: '#F8F9FA',
    previewPrimary: '#1E293B',
    previewAccent: '#2563EB',
    previewInk: '#1E293B',
  },
  {
    artStyleId: 'editorial-flat-vector',
    themeId: 'cream-editorial',
    subtitlePreset: 'reel-beige',
    nameVi: 'Giấy Kem Ấm',
    toneTagVi: 'Nền Sáng',
    descVi: 'Giấy giáo trình ấm #FAF8F5–#F3F1EC dịu mắt, đọc lâu không mỏi trên máy chiếu',
    previewBg: '#FAF8F5',
    previewPrimary: '#1E3A8A',
    previewAccent: '#D97706',
    previewInk: '#1E293B',
  },
  {
    artStyleId: 'edu-light-grid',
    themeId: 'slate-academic',
    subtitlePreset: 'light-box',
    nameVi: 'Lưới Kỹ Thuật Sáng',
    toneTagVi: 'Nền Sáng',
    descVi: 'Ô ly mảnh & chấm bi mờ #E2E8F0 chuẩn Kiến trúc, Xây dựng, Toán & CNTT',
    previewBg: '#F8FAFC',
    previewPrimary: '#1E293B',
    previewAccent: '#0284C7',
    previewInk: '#1E293B',
  },
  {
    artStyleId: 'edu-mesh-sky',
    themeId: 'slate-academic',
    subtitlePreset: 'light-box',
    nameVi: 'Chuyển Sắc Xanh Trời',
    toneTagVi: 'Nền Sáng',
    descVi: 'Pastel xanh dương #E0F2FE → trắng thoáng giữa, hiện đại & tin cậy',
    previewBg: '#E0F2FE',
    previewPrimary: '#0369A1',
    previewAccent: '#2563EB',
    previewInk: '#1E293B',
  },
  {
    artStyleId: 'edu-mesh-mint',
    themeId: 'cream-editorial',
    subtitlePreset: 'reel-beige',
    nameVi: 'Chuyển Sắc Ngọc Kem',
    toneTagVi: 'Nền Sáng',
    descVi: 'Xanh ngọc #ECFDF5 → kem ấm #FFFBEB nhẹ nhàng cho Thiết kế, Ngoại ngữ & Du lịch',
    previewBg: '#ECFDF5',
    previewPrimary: '#047857',
    previewAccent: '#D97706',
    previewInk: '#1E293B',
  },
  // ---- Nhóm 2: Nền Tối Chống Lóa (3 chuẩn Slate / Charcoal / Blueprint, WCAG >= 11:1) ----
  {
    artStyleId: 'edu-dark-keynote',
    themeId: 'obsidian-dark',
    subtitlePreset: 'classic',
    nameVi: 'Xám Đá Phiến (Slate)',
    toneTagVi: 'Nền Tối',
    descVi: 'Dark Slate #0F172A chống lóa + thẻ #1E293B nổi bật code, AI và 3D',
    previewBg: '#0F172A',
    previewPrimary: '#38BDF8',
    previewAccent: '#A78BFA',
    previewInk: '#F1F5F9',
  },
  {
    artStyleId: 'edu-charcoal-matte',
    themeId: 'obsidian-dark',
    subtitlePreset: 'classic',
    nameVi: 'Than Chì Lì (Charcoal)',
    toneTagVi: 'Nền Tối',
    descVi: 'Zinc Matte #18181B trung tính không ám màu, làm nổi biểu đồ & đồ họa',
    previewBg: '#18181B',
    previewPrimary: '#F4F4F5',
    previewAccent: '#38BDF8',
    previewInk: '#F1F5F9',
  },
  {
    artStyleId: 'edu-blueprint',
    themeId: 'midnight-tech',
    subtitlePreset: 'classic',
    nameVi: 'Bản Vẽ Xanh Blueprint',
    toneTagVi: 'Nền Tối',
    descVi: 'Xanh bản vẽ #1E3A5F kèm lưới trắng mờ 10% chuẩn Kỹ thuật, Cầu đường & Điện',
    previewBg: '#1E3A5F',
    previewPrimary: '#38BDF8',
    previewAccent: '#F59E0B',
    previewInk: '#F0F9FF',
  },
];

/**
 * Normalizes any legacy themeId / artStyleId stored in PostgreSQL into one of the 4 canonical
 * Light/Dark lecture themes so older projects render cleanly with zero CSS regressions.
 */
export function normalizeLectureTheme(input?: {
  themeId?: VideoThemeId | string | null;
  artStyleId?: VisualArtStyleId | string | null;
}): CoreVisualBackgroundSpec {
  const byArt = CORE_VISUAL_BACKGROUNDS.find((b) => b.artStyleId === input?.artStyleId);
  if (byArt) return byArt;
  const byTheme = CORE_VISUAL_BACKGROUNDS.find((b) => b.themeId === input?.themeId);
  if (byTheme) return byTheme;

  const art = input?.artStyleId ?? '';
  const theme = input?.themeId ?? '';

  if (
    art === 'edu-arch-massing' ||
    art === 'edu-case-dossier' ||
    art === 'distibyte-terminal' ||
    art === 'edu-chalkboard' ||
    theme === 'obsidian-dark'
  ) {
    return CORE_VISUAL_BACKGROUNDS.find((b) => b.artStyleId === 'edu-dark-keynote') ?? CORE_VISUAL_BACKGROUNDS[5];
  }
  if (art === 'white-on-navy' || theme === 'midnight-tech') {
    return CORE_VISUAL_BACKGROUNDS.find((b) => b.artStyleId === 'edu-blueprint') ?? CORE_VISUAL_BACKGROUNDS[7];
  }
  if (
    art === 'edu-whiteboard' ||
    art === 'classic-whiteboard' ||
    art === 'edu-data-story' ||
    art === 'isometric-3d' ||
    art === 'sketch-notebook' ||
    art === 'hand-drawn-edu' ||
    art === 'earthy-organic' ||
    art === 'ivory-navy-gold' ||
    art === 'doodle-color-pop' ||
    art === 'bauhaus-poster' ||
    theme === 'cream-editorial' ||
    theme === 'amber-gold'
  ) {
    return CORE_VISUAL_BACKGROUNDS[1]; // Giấy Kem Học thuật
  }
  return CORE_VISUAL_BACKGROUNDS[0]; // Trắng Studio
}

/**
 * Smart Zero-Token Default Background Resolver (when user creates a video without manually opening Appearance Settings):
 * - Defaults to calm Light Academic Paper (`editorial-flat-vector` + `cream-editorial`) for 90%+ of subjects (classroom projector friendly!).
 * - Auto-suggests Dark Obsidian (`edu-dark-keynote` + `obsidian-dark`) ONLY when content is explicitly about source-code programming/terminals or deep space/astronomy.
 */
export function resolveSmartDefaultBackground(textHint?: string): CoreVisualBackgroundSpec {
  const hay = (textHint || '').toLowerCase();
  const isCodingOrDeepSpace =
    /\b(?:lập trình|mã nguồn|viết code|chạy lệnh|terminal|docker|kubernetes|t-?sql|\bsql\s+server\b|stored\s+procedure|\btrigger\b|python|javascript|typescript|rust|c\+\+|an ninh mạng|cybersecurity|vũ trụ|thiên văn|hố đen|thiên hà|không gian sâu)\b/i.test(
      hay,
    );
  if (isCodingOrDeepSpace) {
    return CORE_VISUAL_BACKGROUNDS.find((b) => b.artStyleId === 'edu-dark-keynote') ?? CORE_VISUAL_BACKGROUNDS[2];
  }
  return CORE_VISUAL_BACKGROUNDS.find((b) => b.artStyleId === 'editorial-flat-vector') ?? CORE_VISUAL_BACKGROUNDS[1];
}
