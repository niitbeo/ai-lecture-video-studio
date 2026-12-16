import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import ts from 'typescript';
import {VENDOR_REGISTRY} from '../../src/core/vendor-registry.ts';
import {H5_MULTIDOMAIN_TEMPLATES} from '../../src/core/h5-templates.ts';
const root=process.cwd(),out=path.join(root,'docs/full-audit-2026-12-11');await fs.mkdir(out,{recursive:true});
const items:any[]=[];const hashes:Record<string,string>={};
const parse=async(file:string)=>{const text=await fs.readFile(file,'utf8');hashes[file]=crypto.createHash('sha256').update(text).digest('hex');return ts.createSourceFile(file,text,ts.ScriptTarget.Latest,true,file.endsWith('tsx')?ts.ScriptKind.TSX:file.endsWith('.js')?ts.ScriptKind.JS:ts.ScriptKind.TS);};
const record=(id:string,group:string,file:string,sf:ts.SourceFile,node:ts.Node,extra:any={})=>{
 if(items.some(x=>x.id===id))return;
 const line=sf.getLineAndCharacterOfPosition(node.getStart()).line+1;
 items.push({id,group,file,line,endLine:sf.getLineAndCharacterOfPosition(node.end).line+1,...extra,codeReview:'not-reviewed',execution:'not-run',visualReview:'not-reviewed',contentValidation:'not-verified',evidence:[]});
};
for(const plugin of VENDOR_REGISTRY){
 for(const name of plugin.jsFiles){
  if(/(?:\.min\.js|chart\.umd|rough\.js|echarts\.min|three\.min)/.test(name))continue;
  const file='public/vendor/'+name,sf=await parse(file);const declarations=new Map<string,ts.Node>();
  function declarationsVisit(n:ts.Node){if(ts.isFunctionDeclaration(n)&&n.name)declarations.set(n.name.text,n);if(ts.isVariableDeclaration(n)&&ts.isIdentifier(n.name)&&n.initializer)declarations.set(n.name.text,n.initializer);ts.forEachChild(n,declarationsVisit);}declarationsVisit(sf);
  function exportsVisit(n:ts.Node){
   if(ts.isBinaryExpression(n)&&n.operatorToken.kind===ts.SyntaxKind.EqualsToken){
    const lhs=n.left.getText(sf),global=plugin.globalName;
    if(new RegExp(`(?:^|\\.)${global}$`).test(lhs)&&ts.isObjectLiteralExpression(n.right)){
     for(const prop of n.right.properties){
      if(ts.isPropertyAssignment(prop)||ts.isShorthandPropertyAssignment(prop)||ts.isMethodDeclaration(prop)){
       const key=prop.name.getText(sf).replace(/^['"]|['"]$/g,'');
       const value=ts.isPropertyAssignment(prop)?prop.initializer:ts.isShorthandPropertyAssignment(prop)?prop.name:prop;
       const target=ts.isIdentifier(value)?declarations.get(value.text)??value:value;
       record(global+'.'+key,'plugin',file,sf,target,{plugin:plugin.id,globalName:global,method:key,kind:ts.isFunctionLike(target)?'function':'value',signature:ts.isFunctionLike(target)?target.parameters.map(p=>p.getText(sf)).join(', '):value.getText(sf).slice(0,100)});
      }
     }
    }else{
     const m=lhs.match(new RegExp(`(?:^|\\.)${global}\\.(\\w+)$`));
     if(m){const target=ts.isIdentifier(n.right)?declarations.get(n.right.text)??n.right:n.right;record(global+'.'+m[1],'plugin',file,sf,target,{plugin:plugin.id,globalName:global,method:m[1],kind:ts.isFunctionLike(target)?'function':'value',signature:ts.isFunctionLike(target)?target.parameters.map(p=>p.getText(sf)).join(', '):''});}
    }
   }
   ts.forEachChild(n,exportsVisit);
  }exportsVisit(sf);
 }
}
const h5file='src/core/h5-templates.ts',h5=await parse(h5file);
for(const spec of H5_MULTIDOMAIN_TEMPLATES){let target:ts.Node=h5;function walk(n:ts.Node){if(ts.isObjectLiteralExpression(n)&&n.properties.some(p=>ts.isPropertyAssignment(p)&&p.name.getText(h5)==='id'&&ts.isStringLiteral(p.initializer)&&p.initializer.text===spec.id))target=n;ts.forEachChild(n,walk);}walk(h5);record(spec.id,'builtin-h5',h5file,h5,target,{name:spec.nameVi,domain:spec.domain});}
const dslfile='src/core/scene-dsl-compiler.ts',dsl=await parse(dslfile);for(const n of dsl.statements)if(ts.isTypeAliasDeclaration(n)&&n.name.text==='SceneDslTemplateId')for(const id of n.type.getText(dsl).matchAll(/'([^']+)'/g))record('dsl:'+id[1],'scene-dsl',dslfile,dsl,n,{template:id[1]});
const opFiles=['src/components/VideoStudioApp.tsx','src/components/OpenMaicHomeHub.tsx','src/core/textbook-outline-parser.ts','src/server/document-ingestor.ts','src/server/llm-storyboard-engine.ts','src/server/public-job-runner.ts','src/server/series-repository.ts','src/server/project-repository.ts','src/server/durable-tasks.ts'];
async function walkFiles(dir:string):Promise<string[]>{const entries=await fs.readdir(dir,{withFileTypes:true});return (await Promise.all(entries.map(e=>e.isDirectory()?walkFiles(path.join(dir,e.name)):Promise.resolve([path.join(dir,e.name)])))).flat();}
opFiles.push(...(await walkFiles('src/app/api')).filter(f=>f.endsWith('/route.ts')));
for(const file of opFiles){const sf=await parse(file);function walk(n:ts.Node){if(ts.isFunctionDeclaration(n)&&n.name&&n.modifiers?.some(m=>m.kind===ts.SyntaxKind.ExportKeyword))record(file+':'+n.name.text,'workflow',file,sf,n,{operation:n.name.text});if(ts.isVariableDeclaration(n)&&ts.isIdentifier(n.name)&&/^(handle|updateBeatAt|addBeat|deleteBeat|moveBeat|flushSaveProject|synthesizeProjectBeatsChunked)/.test(n.name.text)&&n.initializer)record(file+':'+n.name.text,'studio-operation',file,sf,n,{operation:n.name.text});ts.forEachChild(n,walk);}walk(sf);}
const testFiles=(await walkFiles('src')).filter(f=>f.endsWith('.test.ts'));const tests=await Promise.all(testFiles.map(async f=>({file:f,text:await fs.readFile(f,'utf8')})));
// Named handlers are not the whole UI: keep every inline event binding too.
for(const file of (await walkFiles('src/components')).filter(f=>f.endsWith('.tsx'))){
 const sf=await parse(file);
 function events(n:ts.Node){
  if(ts.isJsxAttribute(n)&&/^on[A-Z]/.test(n.name.getText(sf))){
   const line=sf.getLineAndCharacterOfPosition(n.getStart()).line+1;
   record(file+':'+line+':'+n.name.getText(sf),'ui-binding',file,sf,n,{event:n.name.getText(sf),handler:n.initializer?.getText(sf).slice(0,180)});
  }
  ts.forEachChild(n,events);
 }
 events(sf);
}
for(const item of items){const token=item.group==='plugin'?item.id:item.template??item.operation??item.id;item.staticTestReferences=tests.filter(t=>t.text.includes(token)).map(t=>t.file);}
const report={createdAt:new Date().toISOString(),note:'Inventory and literal test references only; no pass is inferred from discovery.',counts:{plugins:VENDOR_REGISTRY.length,pluginFunctions:items.filter(x=>x.group==='plugin'&&x.kind==='function').length,pluginValues:items.filter(x=>x.group==='plugin'&&x.kind!=='function').length,builtinH5:H5_MULTIDOMAIN_TEMPLATES.length,sceneDsl:items.filter(x=>x.group==='scene-dsl').length,workflow:items.filter(x=>x.group==='workflow').length,studioOperations:items.filter(x=>x.group==='studio-operation').length},items};
await fs.writeFile(path.join(out,'inventory.json'),JSON.stringify(report,null,2));
await fs.writeFile(path.join(out,'current-source-hashes.json'),JSON.stringify(hashes,null,2));
try {await fs.writeFile(path.join(out,'baseline-source-hashes.json'),JSON.stringify(hashes,null,2),{flag:'wx'});}catch(e:any){if(e.code!=='EEXIST')throw e;}
console.log(JSON.stringify(report.counts));
