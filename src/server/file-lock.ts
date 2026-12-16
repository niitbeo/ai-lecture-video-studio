import fs from 'node:fs/promises';
import path from 'node:path';
/** Local-disk fallback lock, released automatically on normal exit or recovered after process death. */
export async function withFileLock<T>(name:string,run:()=>Promise<T>):Promise<T> {
  const file=path.join(process.cwd(),'data','.locks',name.replace(/[^\w-]/g,'_'));
  await fs.mkdir(path.dirname(file),{recursive:true});
  const deadline=Date.now()+15_000;
  while(true) {
    try {await fs.writeFile(file,String(process.pid),{flag:'wx',mode:0o600});break;}
    catch(err) {
      if((err as NodeJS.ErrnoException).code!=='EEXIST')throw err;
      const pid=Number(await fs.readFile(file,'utf8').catch(()=>''));
      if(pid>0){try{process.kill(pid,0);}catch(e){if((e as NodeJS.ErrnoException).code==='ESRCH')await fs.unlink(file).catch(()=>{});}}
      if(Date.now()>deadline)throw new Error('Kho dữ liệu đang bận. Vui lòng thử lại.');
      await new Promise((r)=>setTimeout(r,25));
    }
  }
  try{return await run();}finally{await fs.unlink(file).catch(()=>{});}
}
