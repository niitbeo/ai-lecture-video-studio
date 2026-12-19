import { gunzipSync } from 'node:zlib';

/** Inspect the actual offline document without executing the exported player. */
export function readLmsTestBundle(html:string) {
  const encoded = html.match(/var BUNDLE_GZ = "([A-Za-z0-9+/=]+)";/)?.[1];
  if (!encoded) throw new Error('Missing offline H5 bundle');
  const bundle = JSON.parse(gunzipSync(Buffer.from(encoded,'base64')).toString('utf8')) as {
    vendors:Record<string,string>;
    sharedBlocks:Record<string,string>;
    beatHtmls:Record<string,string>;
  };
  function scene(id:string) {
    return bundle.beatHtmls[id].replace(/__LMS_SHARED_\d+__/g, token=>{
      if (!bundle.sharedBlocks[token]) throw new Error('Missing runtime '+token);
      return bundle.sharedBlocks[token];
    });
  }
  return {scene,vendors:bundle.vendors};
}
