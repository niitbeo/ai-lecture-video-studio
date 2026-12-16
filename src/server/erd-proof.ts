import type { Page } from 'playwright-core';
import type { ErdReference } from '@/core/erd-source';

/** Verify the labels and the two geometric endpoints, independently of the generator. */
export async function renderedErdMatches(page: Page, expected: ErdReference): Promise<boolean> {
  if ('invalid' in expected) return false;
  return page.evaluate(source => {
    const groups=[...document.querySelectorAll<SVGGElement>('svg [data-erd-table]')];
    const anchors:{table:string;column:string;x:number;y:number}[]=[];
    if(groups.length !== source.tables.length) return false;
    const visible=(el:Element)=>el.checkVisibility({checkOpacity:true,checkVisibilityCSS:true});
    for(const table of source.tables){
      const group=groups.find(g=>g.querySelector('text')?.textContent===table.id);
      if(!group || !visible(group))return false;
      const box=group.querySelector('rect')?.getBBox();
      const fields=[...group.querySelectorAll<SVGTextElement>('text[data-erd-column]')];
      if(!box || !box.width || fields.length!==table.cols.length)return false;
      for(const col of table.cols){
        const name=fields.find(f=>f.textContent===col.name);
        const type=name?.nextElementSibling;
        const key=name?.previousElementSibling;
        if(!name || !type || !visible(name) || !visible(type) ||
           type.textContent?.replace(/\s/g,'').toUpperCase()!==col.type.replace(/\s/g,'').toUpperCase())return false;
        const actualKey=key?.tagName==='text' && key.getAttribute('y')===name.getAttribute('y') ? key.textContent : '';
        if(actualKey!==col.key || (actualKey && key && !visible(key)))return false;
        anchors.push({table:table.id,column:col.name,x:box.x+box.width,y:Number(name.getAttribute('y'))-4});
      }
    }
    const paths=[...document.querySelectorAll<SVGPathElement>('[data-erd-edge] > path')];
    if(paths.length!==source.relations.length)return false;
    const matches=(point:DOMPoint,table:string,column:string)=>anchors.some(a=>a.table===table && a.column===column && Math.hypot(point.x-a.x,point.y-a.y)<.2);
    return source.relations.every(rel=>{
      const index=paths.findIndex(p=>{
        if(!visible(p) || !p.getTotalLength())return false;
        const a=p.getPointAtLength(0), b=p.getPointAtLength(p.getTotalLength());
        const forward=matches(a,rel.from,rel.fromColumn)&&matches(b,rel.to,rel.toColumn);
        const reverse=matches(b,rel.from,rel.fromColumn)&&matches(a,rel.to,rel.toColumn);
        if(!forward && !reverse)return false;
        const edge=p.parentElement!;
        const card=p.ownerSVGElement?.querySelector('[data-erd-card="'+edge.getAttribute('data-erd-edge')+'"]');
        const markers=[...edge.querySelectorAll('[data-erd-marker]')];
        if(!card)return markers.length===0;
        // In the supported physical schema, the referenced key is unique.
        // An FK is also unique only when it alone is the referencing table's PK.
        const childKeys=source.tables.find(t=>t.id===rel.from)!.cols.filter(c=>c.key.split('/').includes('PK'));
        const unique=childKeys.length===1 && childKeys[0].name===rel.fromColumn;
        const ends=forward ? [unique?'1':'N','1'] : ['1',unique?'1':'N'];
        const written=card.textContent?.toUpperCase().replace(/[M*]/g,'N').split(/\s*[:–-]\s*/);
        return visible(card) && written?.length===2 && markers.length===2 &&
          ends.every((end,i)=>written[i]===end && markers[i].querySelectorAll('line').length===(end==='1'?1:2));
      });
      if(index<0)return false;
      paths.splice(index,1);
      return true;
    });
  },expected);
}
