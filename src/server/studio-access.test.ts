import { afterEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
const policy=vi.hoisted(()=>({publicByLink:false,allowedFrameAncestors:['https://lms.example']}));
vi.mock('@/server/public-api-auth',()=>({readEmbedPolicy:async()=>policy}));
import { createStarterReelProject } from '@/core/video-dsl';
import { middleware } from '@/middleware';
import { signResource, verifyResource, frameAncestorsCsp, authorizeProjectMedia, stripProjectMediaTokens } from './studio-access';

afterEach(()=>vi.unstubAllEnvs());
describe('Studio access boundary',()=>{
  it('signs private media for opaque frames without persisting expiring credentials',async()=>{
    vi.stubEnv('STUDIO_ACCESS_TOKEN','test-only-token');
    const p=createStarterReelProject();p.beats=[{...p.beats[0],audioId:'audio-test',audioUrl:'/api/tts/audio-test',h5Html:'<script>window.modelUrl="/api/assets-3d?id=m3d_test123.obj"</script>'}];
    const authorized=await authorizeProjectMedia(p);
    expect(authorized.beats[0].h5Html).toContain('&mediaToken=');
    expect(stripProjectMediaTokens(authorized).beats).toEqual(p.beats);
    expect((await authorizeProjectMedia(authorized)).beats[0].h5Html?.match(/mediaToken=/g)).toHaveLength(1);
  });
  it('blocks every private API route before executing its handler, including read requests',async()=>{
    vi.stubEnv('STUDIO_ACCESS_TOKEN','test-only-token');
    const paths=['projects','keys','settings','generate','generate-h5','tts','export-mp4','export-html','export-pdf','resolve-visuals','translate-bilingual','series','series/example','ingest','system/metrics','assets-3d'];
    for(const p of paths)for(const method of ['GET','POST','PATCH','DELETE']) {
      const r=await middleware(new NextRequest(`http://localhost:3100/api/${p}`,{method}));
      expect(r.status,`${method} ${p}`).toBe(401);
    }
    expect((await middleware(new NextRequest('http://localhost:3100/render/project'))).status).toBe(401);
  });
  it('permits Studio cookie/header credentials and rejects foreign mutation origins',async()=>{
    vi.stubEnv('STUDIO_ACCESS_TOKEN','test-only-token');
    const valid=new NextRequest('http://localhost:3100/api/tts',{method:'POST',headers:{'x-studio-token':'test-only-token',host:'localhost:3100',origin:'http://localhost:3100'}});
    expect((await middleware(valid)).status).toBe(200);
    const cookieReq = new NextRequest('http://localhost:3100/api/projects',{method:'PATCH',headers:{cookie:'studio_token=test-only-token',origin:'http://localhost:3100',host:'localhost:3100'}});
    expect((await middleware(cookieReq)).status).toBe(200);
    valid.headers.set('origin','https://foreign.example');
    expect((await middleware(valid)).status).toBe(403);
  });
  it('preserves the public API auth boundary and applies frame ancestors from policy',async()=>{
    vi.stubEnv('STUDIO_ACCESS_TOKEN','test-only-token');
    expect((await middleware(new NextRequest('http://localhost:3100/api/v1/projects'))).status).toBe(200);
    expect((await middleware(new NextRequest('http://localhost:3100/embed/project'))).headers.get('content-security-policy')).toBe('frame-ancestors https://lms.example');
    expect(frameAncestorsCsp(['https://bad.example; script-src *'])).toBe("frame-ancestors 'none'");
  });
  it('scopes expiring render/media tokens to one resource and rejects tampering',async()=>{
    vi.stubEnv('STUDIO_ACCESS_TOKEN','test-only-token');
    const token=await signResource('/render/one');
    expect(await verifyResource(token,'/render/one')).toBe(true);
    expect(await verifyResource(token,'/render/two')).toBe(false);
    expect(await verifyResource(token+'broken','/render/one')).toBe(false);
    expect(await verifyResource(await signResource('/render/one',-1),'/render/one')).toBe(false);
    const req=new NextRequest('http://localhost:3100/render/one',{headers:{'x-studio-render-token':token}});
    expect((await middleware(req)).status).toBe(200);
  });
});
