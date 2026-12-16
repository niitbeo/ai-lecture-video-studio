import type { ChannelDnaId } from '@/core/channel-dna';

/**
 * Eight isolated university faculty skill packs tailored to the school's exact curriculum:
 * 1. cs-ai                  — CNTT · Mạng · Lập trình · AI · CSDL
 * 2. architecture-design    — Kiến trúc · Thiết kế Đồ họa · Nội thất
 * 3. civil-construction     — Xây dựng · Cầu đường · QLDA
 * 4. electrical-electronics — Điện · Điện tử · Tín hiệu · Tự động hóa
 * 5. finance-econ           — Kinh tế · Kế toán · Tài chính · Ngân hàng
 * 6. foreign-language       — Ngoại ngữ (Tiếng Anh · Tiếng Trung · tương thích Tiếng Nhật)
 * 7. tourism-hospitality    — Du lịch · Nhà hàng · Khách sạn
 * 8. general-academic       — Đại cương · Toán/Lý cơ bản · Đa ngành chung
 */
export type DomainPackId =
  | 'cs-ai'
  | 'architecture-design'
  | 'civil-construction'
  | 'electrical-electronics'
  | 'finance-econ'
  | 'foreign-language'
  | 'tourism-hospitality'
  | 'general-academic';

export type VisualLane = 'typed-compiler' | 'creative-sandbox';

export type PedagogicalGoal =
  | 'mechanism'
  | 'comparison'
  | 'data-evidence'
  | 'code-trace'
  | 'hierarchy'
  | 'vocabulary'
  | 'dialogue'
  | 'blueprint'
  | 'circuit-signal'
  | 'financial-ledger'
  | 'metaphor'
  | 'summary';

export interface BeatDataRequirements {
  /** True ONLY when the beat cites real numeric counts/percentages/series (guards ECharts & isotype). */
  hasNumericData: boolean;
  /** True ONLY when the beat explains actual code/SQL/pseudocode syntax (guards codeStepper & live-code-sim). */
  hasExplicitCode: boolean;
  /** True when the beat focuses on a tree/graph/topology/blueprint/circuit structure. */
  hasDiagramStructure: boolean;
}

/**
 * Semantic Visual Plan emitted directly by the Storyboard / Scene Director LLM.
 * Replaces fragile Vietnamese keyword regex guessing with explicit typed intent.
 */
export interface BeatVisualPlan {
  domainPackId: DomainPackId;
  lane: VisualLane;
  /** Must belong to activePack.allowedEngines or activePack.allowedDslTemplates or 'custom-svg-metaphor'. */
  visualPrimitive: string;
  pedagogicalGoal: PedagogicalGoal;
  dataRequirements: BeatDataRequirements;
  /** Concrete 1-sentence visual metaphor description when lane === 'creative-sandbox'. */
  metaphorConcept?: string;
}

export interface DomainSkillPack {
  id: DomainPackId;
  labelVi: string;
  facultiesVi: string;
  channelDnaId: ChannelDnaId;
  /** Engines that the LLM is allowed to choose for this faculty (exact Vendor.method or 'custom-svg-metaphor'). */
  allowedEngines: readonly string[];
  /** Explicit cross-domain engines that MUST NEVER be used in this faculty. */
  forbiddenEngines: readonly string[];
  /** Deterministic DSL templates allowed for this faculty. */
  allowedDslTemplates: readonly string[];
  /** DSL templates explicitly banned for this faculty (prevents cross-genre rescue!). */
  forbiddenDslTemplates: readonly string[];
  /** Typed JSON-to-H5 compiler IDs prioritized in Lane A for this faculty. */
  typedCompilers: readonly string[];
  /** Same-family fallback map keyed by PedagogicalGoal so recovery NEVER jumps to unrelated corporate templates. */
  sameFamilyFallback: Partial<Record<PedagogicalGoal, string>>;
  /** Compact catalog injected into Storyboard prompt (~8–14 tools, NOT 110!). */
  storyboardCatalogVi: string;
  /** Focused craft guidelines injected into H5 generator prompt (~600–900 chars). */
  h5CraftGuideVi: string;
}
