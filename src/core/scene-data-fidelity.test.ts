import {it,expect} from 'vitest';
import {parseAndValidateElkSpec} from './elk-scene-compiler';
import {parseAndValidateLiveCodeSimSpec} from './live-sim-compiler';
const elk={template:'elk-diagram',title:'A → B',nodes:[{id:'a',title:'Đầu vào'},{id:'b',title:'Đầu ra'}],edges:[{from:'a',to:'b'}]};
const live={template:'live-code-sim',title:'Giữ phép tính',filename:'example.js',lang:'js',lines:['const x = 1;','console.log(x + 1);'],steps:[{label:'Cộng một',lines:[2],vars:{x:'1'}}]};
it('rejects oversized ELK input and invalid references without losing nodes or edges',()=>{
 expect(parseAndValidateElkSpec(JSON.stringify(elk)).ok).toBe(true);
 for(const fixture of [{...elk,nodes:Array.from({length:10},(_,i)=>({id:'n'+i,title:'N'+i}))},{...elk,edges:[...elk.edges,{from:'a',to:'missing'}]},{...elk,nodes:[...elk.nodes,elk.nodes[0]]}])expect(parseAndValidateElkSpec(JSON.stringify(fixture)).ok).toBe(false);
});
it('rejects code, steps, variables and table cells that would have been silently cut',()=>{
 expect(parseAndValidateLiveCodeSimSpec(JSON.stringify(live)).ok).toBe(true);
 for(const fixture of [{...live,lines:Array.from({length:15},(_,i)=>'line '+i)},{...live,steps:Array.from({length:5},()=>live.steps[0])},{...live,steps:[{...live.steps[0],lines:[99]}]},{...live,table:{columns:['A','B'],rows:[['1','2','DO NOT DROP']],ops:[]}}])expect(parseAndValidateLiveCodeSimSpec(JSON.stringify(fixture)).ok).toBe(false);
});
