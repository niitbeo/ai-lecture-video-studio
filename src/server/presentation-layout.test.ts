import {expect,it} from 'vitest';
import {panelAlternatives,retainsArtwork,samePanelLayout,type ScreenLayouts} from './presentation-layout';

const base={container:'.h5-body',visual:1,notes:2,family:'explanation',readable:true,fraction:.6} as const;
const layout:ScreenLayouts={wide:{...base,placement:'left'},portrait:{...base,placement:'above'}};
const html='<html><head></head><body><script>render()</script></body></html>';

it('protects actual art and labels in either orientation when changing the composition',()=>{
  const artwork={width:.6,height:.5,labelHeight:16,small:false};
  const before={wide:{...layout.wide,artwork},portrait:{...layout.portrait,artwork}};
  expect(retainsArtwork(before,before)).toBe(true);
  expect(panelAlternatives(html,before)[0]).toContain('data-studio-panel-layout="right"');
  for(const orientation of ['wide','portrait'] as const){
    for(const patch of [{height:.26},{labelHeight:10},{small:true}]){
      expect(retainsArtwork(before,{...before,[orientation]:{...before[orientation],artwork:{...artwork,...patch}}})).toBe(false);
    }
  }
});

it('requires a similar arrangement of model and explanation on both screens',()=>{
  expect(samePanelLayout(layout,layout)).toBe(true);
  expect(samePanelLayout(layout,{...layout,wide:{...layout.wide,family:'chart'}})).toBe(false);
  expect(samePanelLayout(layout,{...layout,wide:{...layout.wide,fraction:.82}})).toBe(false);
  expect(samePanelLayout(layout,{...layout,portrait:{...layout.portrait,placement:'below'}})).toBe(false);
});

it('only adds scoped CSS and never rewrites the underlying simulation',()=>{
  const options=panelAlternatives(html,layout);
  expect(options.length).toBeGreaterThan(1);
  for(const option of options){
    expect(option.replace(/<style data-studio-panel-layout=[^]*?<\/style>/,'')).toBe(html);
    expect(panelAlternatives(option,layout)).toEqual([]);
  }
  expect(panelAlternatives(html.replace('<body>', '<body><input>'),layout)).toEqual([]);
  expect(panelAlternatives(html,{...layout,portrait:{...layout.portrait,container:'body'}})).toEqual([]);
});

it('avoids shrinking a wide plot or taking a formula out of its context',()=>{
  for(const wide of [{...layout.wide,fraction:.73},{...layout.wide,family:'focus' as const}]){
    const options=panelAlternatives(html,{wide,portrait:{...layout.portrait,family:wide.family}});
    expect(options).toHaveLength(1);
    expect(options[0]).toContain('data-studio-panel-layout="right"');
  }
});
