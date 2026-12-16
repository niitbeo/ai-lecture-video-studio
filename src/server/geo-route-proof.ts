import type {Page} from 'playwright-core';
import type {RouteTable} from '@/core/geo-route-source';

export async function renderedRouteMatches(page:Page, reference:RouteTable) {
  if(reference.error)return false;
  return page.evaluate(stops=>{
    const maps=[...document.querySelectorAll<SVGSVGElement>('svg[data-vendor-viz="geo-map"]')]
      .filter(map=>map.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}));
    if(!maps.length)return false;
    return maps.every(map=>{
      const world=map.viewBox.baseVal.width===680;
      const groups=[...map.querySelectorAll<SVGGElement>('[data-geo-stop]')];
      if(groups.length!==stops.length)return false;
      return groups.every((group,i)=>{
        const label=group.querySelector('text'), dot=group.querySelector<SVGCircleElement>('circle[r="4.6"]');
        if (!label || !dot || !dot.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}))return false;
        const st=stops[i];
        const x=world?340+1.845*st.lon:135.5+24.4*(st.lon-105.85);
        const y=world?199.4-2.452*st.lat:90.1+26.2*(21.03-st.lat);
        return label.textContent?.normalize('NFC')===(i+1)+'. '+st.label.normalize('NFC') &&
          Math.hypot(dot.cx.baseVal.value-x,dot.cy.baseVal.value-y)<.15;
      });
    });
  },reference.stops);
}
