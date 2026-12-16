import { expect, it } from 'vitest';
import { closeBrowserH5Verifier, verifyH5InBrowser } from './browser-h5-verifier';

it.skipIf(process.env.H5_VISUAL_REGRESSION !== '1')('checks words drawn by syntaxTree against the quoted source sentence at both ratios', async () => {
  const syntaxSource = 'Câu tiếng Anh: “I do not agree”.';
  try {
    for (const example of ['I do not agree', 'I do agree', 'do not agree', 'I not do agree']) {
      const root = {label:'Sentence',children:example.split(' ').map(word=>({label:'Word',word}))};
      const html = '<main class="h5-stage"><div id="sim" style="width:90vw;height:60vh"></div></main><script>' +
        'const tree=EditorialViz.syntaxTree("#sim",{root:'+JSON.stringify(root)+'});window.__seek=p=>tree.setProgress(p);</script>';
      const result = await verifyH5InBrowser({html, syntaxSource, requiredVendorMethod:'EditorialViz.syntaxTree', forceRun:true, checkBothAspectRatios:true});
      expect(result.skipped).toBeFalsy();
      const issues = result.issues.filter(i=>i.code==='VENDOR_CONTRACT_ERROR');
      expect(new Set(issues.map(i=>i.viewport))).toEqual(new Set(example==='I do not agree'?[]:['16:9','9:16']));
    }
  } finally {
    await closeBrowserH5Verifier();
  }
}, 90000);
