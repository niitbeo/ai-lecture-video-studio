// Read only in the isolated verification browser. Never injected into an exported lecture.
export function observeCanvasText(){
  const calls=new WeakMap<HTMLCanvasElement,Map<string,number>>();
  for(const op of ['fillText','strokeText'] as const){
    const proto=CanvasRenderingContext2D.prototype;
    const draw=proto[op];
    proto[op]=function(...args:Parameters<typeof draw>){
      draw.apply(this,args);
      const font=this.font.match(/([\d.]+)px/);
      if(!font||this.globalAlpha<.15||!this.canvas.height)return;
      const transform=this.getTransform();
      const size=Number(font[1])*Math.hypot(transform.c,transform.d)/this.canvas.height;
      const entries=calls.get(this.canvas)??new Map<string,number>();
      entries.set(String(args[0]).slice(0,90),size);
      calls.set(this.canvas,entries);
    };
  }
  Object.assign(window,{readCanvasText:()=>Array.from(document.querySelectorAll('.h5-body canvas')).flatMap(canvas=>{
    if(!(canvas instanceof HTMLCanvasElement)||!canvas.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}))return [];
    const height=canvas.getBoundingClientRect().height;
    return height ? Array.from(calls.get(canvas)??[],([text,size])=>({text,px:Math.round(size*height*10)/10})) : [];
  })});
}

export function visibleCanvasLabels(){
  return (window as unknown as {readCanvasText:()=>{text:string;px:number}[]}).readCanvasText();
}
