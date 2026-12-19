import type {ArtworkSize} from './artwork-size';

/** A soft signal about the arrangement of a teaching aid and its explanation.
 * Separate from strict duplicate detection: repeated axes, the same instrument,
 * or a shared approach to spelling do not imply identical lessons. */
export interface PanelLayout {
  family: 'chart' | 'focus' | 'explanation';
  container: string;
  visual: number;
  notes: number;
  placement: 'left' | 'right' | 'above' | 'below';
  fraction: number;
  readable: boolean;
  artwork?:ArtworkSize;
}

export type ScreenLayouts = {wide:PanelLayout; portrait:PanelLayout};

export function retainsArtwork(before:ScreenLayouts,after:ScreenLayouts) {
  return (['wide','portrait'] as const).every(view=>{
    const from=before[view].artwork,to=after[view].artwork;
    if (!from) return !to?.small;
    if (!to || to.small || to.width*to.height < from.width*from.height*.8) return false;
    return !from.labelHeight || !!to.labelHeight && to.labelHeight>=from.labelHeight*.88;
  });
}

// Executed by Playwright on the mounted scene. Use the boxes, not data-shell:
// a custom grid can sit inside a canvas, timeline, or comparison container.
export const measurePanels = `(() => {
  const root=document.querySelector('.h5-body');
  if (!root || document.querySelectorAll('.h5-body').length!==1) return;
  const chart=root.querySelector(':scope > .ec-grid > .ec-card:only-child .ec-chart-box');
  const hero=root.querySelector(':scope > .st-hero-grid');
  const pane=root.querySelector(':scope > .h5-sim-pane');
  const hosts=chart||pane ? [root] : hero ? [hero] :
    [...root.querySelectorAll(':scope > .st-canvas,:scope > .st-arena,:scope > .st-timeline')].flatMap(el=>
      [el,...el.querySelectorAll(':scope > div:only-child,:scope > section:only-child')]);
  for(const host of hosts) {
    const children=Array.from(host.children);
    if(children.length!==2 || children.some(c=>!c.matches('div,section,article,aside,p')))continue;
    const graphic=c=>c.matches('[_echarts_instance_]') || [...c.querySelectorAll('svg,canvas,img')].some(el=>{
      const r=el.getBoundingClientRect();
      return r.width>=125 && r.height>=70;
    });
    const model=chart ? chart.closest('.ec-grid') : pane || (hero
      ? children.find(c=>!c.matches('.st-hero-focus')) : children.find(graphic));
    if(!model || !children.includes(model))continue;
    const note=children.find(c=>c!==model);
    if(!note.textContent.trim() || (pane&&!note.matches('.h5-notes-pane')) ||
       (chart&&!note.matches('.st-caption')) || (!hero&&!pane&&!chart&&
        (graphic(note)||note.matches('.st-caption,.spec-row')||note.children.length<2)))continue;
    const m=model.getBoundingClientRect(), n=note.getBoundingClientRect();
    if(m.width<120||m.height<55||n.width<75||n.height<12)continue;
    const placement=m.right<=n.left+2?'left':n.right<=m.left+2?'right':
      m.bottom<=n.top+2?'above':n.bottom<=m.top+2?'below':null;
    if(!placement)continue;
    const row=placement==='left'||placement==='right';
    if(!hero&&!chart&&!pane && row && n.width>m.width*1.15) continue;
    let container='';
    for(let el=host;el!==root;el=el.parentElement) {
      container=' > :nth-child('+(Array.from(el.parentElement.children).indexOf(el)+1)+')'+container;
    }
    const readable=[model,note].every(el=>{
      const r=el.getBoundingClientRect();
      return r.x>=-2 && r.y>=-2 && r.right<=innerWidth+2 && r.bottom<=innerHeight+2 &&
        el.scrollWidth<=el.clientWidth+3 && el.scrollHeight<=el.clientHeight+3;
    });
    return {family:chart?'chart':hero?'focus':'explanation',container:'.h5-body'+container,
      visual:children.indexOf(model)+1,notes:children.indexOf(note)+1,placement,readable,
      fraction:row?m.width/(m.width+n.width):m.height/(m.height+n.height)};
  }
})()`;

export function samePanelLayout(a:ScreenLayouts,b:ScreenLayouts):boolean {
  return (['wide','portrait'] as const).every(view=>{
    const x=a[view],y=b[view];
    return x.family===y.family && x.placement===y.placement && Math.abs(x.fraction-y.fraction)<(view==='wide' ? .16 : .22);
  });
}

/** Reposition whole panels only. The model, its input, captions, timeline
 * and the internal ordering of every label and diagram stay intact. */
export function panelAlternatives(html:string,layout:ScreenLayouts):string[] {
  const {wide,portrait}=layout;
  if (wide.container!==portrait.container || wide.visual!==portrait.visual ||
      wide.family!==portrait.family || !/<\/head>/i.test(html) ||
      /data-studio-panel-layout|<(?:input|button|video|iframe|select)\b|data-learning-controls/i.test(html))return [];
  if(!/^\.h5-body(?: > :nth-child\(\d+\))*$/.test(wide.container)||
     ![1,2].includes(wide.visual)||wide.notes!==3-wide.visual)return [];
  const host='html body .h5-stage[data-shell] '+wide.container;
  const visual=host+' > :nth-child('+wide.visual+')';
  const notes=host+' > :nth-child('+wide.notes+')';
  const chart=wide.family==='chart';
  // Give a single chart an interpretation column. Preserve its axes, scale,
  // all data points, legend and reading direction on both screens.
  // A wide axis plot or a prominent formula loses label space in a short strip.
  const keepWidth=wide.family==='focus'||wide.fraction>=.65;
  const positions=chart||keepWidth ? ['left','right'] : ['right','left','above','below'];
  return positions.filter(p=>p!==wide.placement).map(p=>{
    const row=p==='left'||p==='right';
    const first=p==='left'||p==='above';
    const size=chart?'2.45fr':'1.55fr';
    const ratio=first?'minmax(0,'+size+') minmax(0,1fr)':'minmax(0,1fr) minmax(0,'+size+')';
    const css=`
      @media (min-aspect-ratio: 1/1) {
        ${host}{display:grid!important;grid-template-columns:${row?ratio:'minmax(0,1fr)'}!important;
          grid-template-rows:${row?'auto':first?'minmax(0,1fr) auto':'auto minmax(0,1fr)'}!important;
          align-items:safe center!important;gap:14px!important}
        ${visual}{order:${first?1:2}!important;min-width:0!important;
          ${row?'':'min-height:0!important;height:100%!important;max-height:100%!important'}}
        ${row?'':visual+' > svg:only-child {width:100%!important;height:100%!important;max-height:100%!important}'}
        ${notes}{order:${first?2:1}!important;min-width:0!important;
          ${row?'':'display:flex!important;flex-direction:row!important;align-items:center!important;gap:14px!important;justify-content:space-evenly!important'}
          ${chart?'font-size:21px!important;line-height:1.45!important;text-align:start!important':''}}
      }
      @media (max-aspect-ratio: 1/1) {
        ${host}{display:flex!important;flex-direction:column!important;gap:20px!important}
        ${visual}{order:${portrait.placement==='above'?2:1}!important;width:100%!important}
        ${notes}{order:${portrait.placement==='above'?1:2}!important;width:100%!important}
      }`;
    return html.replace(/<\/head>/i,end=>'<style data-studio-panel-layout="'+p+'">'+css+'</style>'+end);
  });
}
