/**
 * Offline QA on project snapshots. Never run generated scripts in Node.
 * Flag labels advertised as measurements but calculated from the animation
 * clock alone. This is a review signal, not proof of a real experiment.
 * node --import tsx scripts/audit/lecture-observation-origin.mts path/to/snapshot.json
 */
import {readFile} from 'node:fs/promises';
import ts from 'typescript';

const measured = /thực tế|thực nghiệm|quan sát được|đo được|observed|measured|experimental result/iu;

function inspect(html:string){
  const risks:string[]=[];
  for(const [,code] of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/giu)){
    if(!measured.test(code)) continue;
    const file=ts.createSourceFile('scene.js',code,ts.ScriptTarget.Latest,true,ts.ScriptKind.JS);
    function visit(node:ts.Node){
      if(ts.isFunctionExpression(node)||ts.isArrowFunction(node)||ts.isFunctionDeclaration(node)){
        const parent=node.parent;
        const name=ts.isBinaryExpression(parent)?parent.left.getText():ts.isVariableDeclaration(parent)?parent.name.getText():node.name?.getText();
        if(name?.split('.').pop()==='__seek' && node.body && node.parameters.length){
          const clock=new Set([node.parameters[0].name.getText()]);
          // Only scalar expressions without external data or custom function calls.
          function dependsOnClock(n:ts.Node):boolean{
            let timed=false,external=false;
            function examine(child:ts.Node){
              if(ts.isIdentifier(child)){
                if(ts.isPropertyAccessExpression(child.parent)&&child.parent.name===child)return;
                if(clock.has(child.text))timed=true;
                else if(!['Math','Number','String'].includes(child.text))external=true;
              }
              if(ts.isCallExpression(child)&&ts.isPropertyAccessExpression(child.expression)
                &&child.expression.name.text==='random')external=true;
              child.forEachChild(examine);
            }
            examine(n);
            return timed&&!external;
          }
          function statement(n:ts.Node){
            if(ts.isFunctionLike(n))return;
            if(ts.isVariableDeclaration(n)&&n.initializer&&ts.isIdentifier(n.name)&&dependsOnClock(n.initializer))
              clock.add(n.name.text);
            if(ts.isBinaryExpression(n)&&n.operatorToken.kind===ts.SyntaxKind.EqualsToken){
              if(ts.isIdentifier(n.left)){
                if(dependsOnClock(n.right))clock.add(n.left.text);
                else clock.delete(n.left.text);
              }else if(/\.(textContent|innerText|innerHTML)$/.test(n.left.getText())&&
                measured.test(n.right.getText())&&dependsOnClock(n.right)){
                risks.push(n.getText().slice(0,320));
              }
            }
            n.forEachChild(statement);
          }
          statement(node.body);
        }
      }
      node.forEachChild(visit);
    }
    visit(file);
  }
  return risks;
}

const reports=[];
for(const file of process.argv.slice(2)){
  const input=JSON.parse(await readFile(file,'utf8'));
  const project=input.project??input;
  if(!Array.isArray(project.beats))throw new Error('Snapshot lacks beats');
  reports.push({projectId:project.id,checks:project.beats.map((b:{h5Html?:string},i:number)=>({
    scene:i+1,available:!!b.h5Html,signals:inspect(b.h5Html||''),
  }))});
}
console.log(JSON.stringify(reports,null,2));
if(reports.some(r=>r.checks.some((s:{signals:string[],available:boolean})=>!s.available||s.signals.length)))process.exitCode=1;
