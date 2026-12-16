import {chromium} from 'playwright-core';
import {expect,it} from 'vitest';
import {primaryMathScene} from '@/core/primary-math-scene';
import type {PrimaryModel} from '@/core/primary-math';

it.skipIf(process.env.H5_VISUAL_REGRESSION!=='1')('moves in tens and ones, preserves a pupil’s choice across seeks and checks both answers',async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try{
    for(const viewport of [{width:960,height:540},{width:540,height:960}]){
      const page=await browser.newPage({viewport});
      const show=async(model:PrimaryModel)=>{
        await page.goto('about:blank');
        await page.setContent(primaryMathScene(model,'Toán lớp 2'));
      };
      const click=(name:string)=>page.getByRole('button',{name,exact:true}).click();
      const seek=(p:number)=>page.evaluate((v)=>(window as unknown as {__seek:(t:number)=>void}).__seek(v),p);
      const state=page.locator('[data-learning-state]');
      await show({kind:'board',start:21});
      await click('Sang phải →');
      expect(await state.textContent()).toContain('22');
      await click('Đặt lại');await click('Xuống dưới ↓');
      expect(await state.textContent()).toContain('31');
      await show({kind:'line',first:47,last:53,center:50});
      await click('← Lùi 1 vạch');await seek(.95);
      expect(await page.locator('.tick.active').textContent()).toBe('49');
      await click('Đặt lại');await click('Tiến 1 vạch →');
      expect(await page.locator('.tick.active').textContent()).toBe('51');
      await show({kind:'bundles',total:47,unit:'khối'});
      for(let i=0;i<4;i++)await click('Gom 10 khối');
      expect(await state.textContent()).toContain('4 bó chục và 7 khối rời = 47');
      await show({kind:'missing',sequence:[78,79,80,81],gap:2,tens:8,ones:3});
      const feedback=page.locator('[data-learning-answer]');
      expect(await feedback.isVisible()).toBe(false);
      await click('79');await click('Kiểm tra');
      expect(await feedback.innerText()).toContain('đếm lại');
      await click('80');expect(await feedback.isVisible()).toBe(false);
      await click('Kiểm tra');await click('Câu tiếp theo →');await click('83');await click('Kiểm tra');await seek(.1);
      expect(await feedback.innerText()).toContain('83 > 80');
      await click('Đặt lại');expect(await feedback.isVisible()).toBe(false);
      await page.close();
    }
  }finally{await browser.close()}
},60000);
