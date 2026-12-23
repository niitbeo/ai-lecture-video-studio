import type {Frame} from 'playwright-core';

// The offline player posts refit messages to nested frames after changing
// orientation. Take measurements only in the requested logical viewport.
// A frame that fails to settle must fail the probe, not yield an empty report.
export async function waitForLectureFrame(frame:Frame,portrait:boolean){
  await frame.waitForFunction(({w,h})=>innerWidth===w && innerHeight===h &&
    document.readyState==='complete' && typeof (window as unknown as {__seek?:unknown}).__seek==='function',
    portrait?{w:540,h:960}:{w:960,h:540},{timeout:5000});
  await frame.evaluate(async()=>{
    await document.fonts.ready;
    const until=performance.now()+2200;
    let stable=0,prev='';
    while(performance.now()<until){
      await new Promise(r=>setTimeout(r,80));
      const current=Array.from(document.querySelectorAll('.h5-stage,.h5-body,.board-art,svg:not(svg svg),canvas')).slice(0,25).map(e=>{
        const b=e.getBoundingClientRect();
        return [b.x,b.y,b.width,b.height].map(n=>Math.round(n*4)).join(',');
      }).join('|');
      stable=prev===current?stable+1:0;
      if(stable>=3)return;
      prev=current;
    }
    throw Error('Khung đang đổi kích thước khi dừng phát');
  });
}
