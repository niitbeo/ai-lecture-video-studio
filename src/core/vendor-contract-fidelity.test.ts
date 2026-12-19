import {expect,it} from 'vitest';
import vm from 'node:vm';
import {applyThemeToH5Html} from './video-dsl';
function normalize(opts:unknown){
 let received:any;
 const context:any={window:{MetaphorViz:{splitArena:(_host:unknown,value:unknown)=>{received=value;}}},document:{querySelector:()=>({nodeType:1})}};
 const html=applyThemeToH5Html('<html><head></head><body><script>MetaphorViz.splitArena("#host", {});</script></body></html>','cream-editorial',{mathVendorBaseUrl:'http://localhost:3100/vendor'});
 const script=html.match(/<script id="alv-vendor-contract-guard">([\s\S]*?)<\/script>/)![1];
 vm.runInNewContext(script,context);
 context.window.MetaphorViz.splitArena('#host',opts);
 return {received,errors:context.window.__H5_CONTRACT_ERRORS__};
}
it('keeps both labels and details in splitArena rather than stringifying objects',()=>{
 const {received,errors}=normalize({left:{items:[{label:'Giữ phủ định',detail:'Không đổi chưa kiểm chứng thành đã xác nhận'},'Giữ nguyên chuỗi',0]},right:{points:[{title:'Duyệt lại',desc:'Sau khi sửa nội dung'}]},vsLabel:'VS'});
 expect(received.left.points).toEqual(['Giữ phủ định: Không đổi chưa kiểm chứng thành đã xác nhận','Giữ nguyên chuỗi','0']);
 expect(received.right.points).toEqual(['Duyệt lại: Sau khi sửa nội dung']);
 expect(received.centerLabel).toBe('VS');expect(errors).toEqual([]);
});
it('reports over-capacity or unreadable items instead of silently treating the scene as valid',()=>{
 expect(normalize({left:{points:['1','2','3','4','5']}}).errors.join(' ')).toContain('vượt giới hạn 4');
 expect(normalize({left:{items:[{unexpected:'source'}]}}).errors.join(' ')).toContain('không có nhãn');
});
it('spaces default plot ticks without overwriting teacher-specified scales or changing coordinates',()=>{
  const context={window:{MathViz:{createAxes2D:(_host:string,options:object)=>options}}};
  const html=applyThemeToH5Html('<html><head></head><body><script>MathViz.createAxes2D("#host",{});</script></body></html>','cream-editorial',{mathVendorBaseUrl:'http://localhost:3100/vendor'});
  vm.runInNewContext(html.match(/<script id="alv-vendor-contract-guard">([\s\S]*?)<\/script>/)![1],context);
  const options=Object.freeze({xRange:[0,1.5],yRange:[0,100]});
  const axes=context.window.MathViz.createAxes2D;
  expect(axes('#host',options)).toEqual({...options,gridStepY:20});
  expect(axes('#host',{...options,gridStepY:2})).toEqual({...options,gridStepY:2});
  expect(axes('#host',{...options,showTicks:false})).toEqual({...options,showTicks:false});
});
