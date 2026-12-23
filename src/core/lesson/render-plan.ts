import {actionSequence,type Sequence} from './action-sequence';
import {VENDOR_REGISTRY} from '../vendor-registry';
import {teachingSteps,lessonIntent,type TeachingStep} from './steps';
import type {solvedRelations} from '../lesson-relations';

export type RenderPlan={
  sequence?:Sequence;
  motion?:ReturnType<typeof solvedRelations>['operations']['motion'];
  frame?: number[];
  rods?: {start:number;remove:number};
  intent: ReturnType<typeof lessonIntent>;
  steps: TeachingStep[];
  view:string;
  engine:string;
  required:string[];
};
const registered=new Set(VENDOR_REGISTRY.map(v=>v.globalName));
const pluginFor:Record<string,string>={'deque-trace':'AlgoViz.codeStepper'};
const requirements:Record<string,string[]>={
  'exchange-remove':['exchange','loose','bundles','result'],
  'base-hypotenuse':['a','b','base'],
  'series-input':['source','loads'],
  'series-solve':['resistance','current'],
  'gerund-comparison':['gerund','verb','than'],
  'comparison-review':['more','correction'],
  'reserve-total':['net','reserve','total'],
  'border-corners':['double','overlap','net'],
  'queue-entry':['empty','entry','exit'],
  'sentence-parts':['subject','verb','comparison','than','object'],
  'comparison-examples':['left','right'],
  'exchange-ten':['bundles','loose'],
  'remove-rods':['crossed','remaining'],
  'rate-input':['independent-counts'],
  'series-sum':['resistors','series'],
  'remove-double-comparative':['incorrect','correct'],
  'motion-input':['start','directions','intervals'],
  'slab-input':['dimensions','hole','thickness'],
  'stock-input':['opening','incoming','issue'],
  'queue-continue':['front','back','pop'],
  'queue-order':['order','guard'],
  'three-trials':['distribution','total'],
  'queue-drain':['remaining','empty','underflow'],
  'queue-start':['enqueue','front','pop'],
  'series-loop':['resistors','node','loop','source'],
  'test-cross':['alleles','outcomes','probabilities'],
  'event-probability':['trials','ways','probability'],
  'right-section':['base','height','right-angle','direct'],
  'recombine':['remaining','removed','initial'],
};

// Solve first. Only interchangeable representations compete for layout variety.
export function renderPlan(model:ReturnType<typeof solvedRelations>,beat:{title:string;narration:string},
    view:string,preferred?:string):RenderPlan{
  const steps=teachingSteps(model,view);
  const actions=actionSequence(model,beat);
  const sequence=actions?.view===view?actions:undefined;
  const engine=preferred??pluginFor[view]??'custom-svg-metaphor';
  if(engine!=='custom-svg-metaphor'&&!registered.has(engine.split('.')[0]))
    throw Error('Chưa đăng ký thư viện '+engine);
  return {sequence,intent:lessonIntent(beat),steps,view,engine,motion:model.operations.motion,frame:model.operations.frame,rods:model.regroup,
    required:[...new Set([...steps.map(x=>x.id),...sequence?.actions.map((_,i)=>'action'+i)??[],...requirements[view]??[]])]};
}
