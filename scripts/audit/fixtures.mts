import fs from 'node:fs/promises';
import ts from 'typescript';
export async function readDslFixtures(){
 const specs=new Map<string,any>();
 for(const [file,varName] of [['src/core/scene-dsl-compiler.test.ts','ALL_10_SPECS'],['src/server/browser-h5-verifier.visual.test.ts','VISUAL_DSL_SPECS']]){
  const text=await fs.readFile(file,'utf8'),sf=ts.createSourceFile(file,text,ts.ScriptTarget.Latest,true);
  function walk(n:ts.Node){if(ts.isVariableDeclaration(n)&&n.name.getText(sf)===varName&&n.initializer){const arr=Function('return ('+n.initializer.getText(sf)+')')();for(const spec of arr)specs.set(spec.template,spec);}ts.forEachChild(n,walk);}walk(sf);
 }
 return [...specs.values()];
}
