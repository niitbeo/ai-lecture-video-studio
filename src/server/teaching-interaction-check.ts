import type { Page } from 'playwright-core';
import type { LearningInteraction } from '@/core/teaching-design';
export interface InteractionCheck { ok:boolean; issues:string[]; samples:unknown[] }
/** Behavioral smoke check, not a numerical/scientific oracle. Uses real keyboard events. */
export async function checkTeachingInteraction(page:Page, kind:LearningInteraction):Promise<InteractionCheck>{
  if(kind==='none')return {ok:true,issues:[],samples:[]};
  const issues:string[]=[],samples:unknown[]=[];
  const seek=async(p:number)=>{await page.evaluate(t=>(window as unknown as {__seek?:(p:number)=>void}).__seek?.(t),p);await page.waitForTimeout(30);};
  await seek(.95);
  const controls=page.locator('button,input,select,[role="button"]');
  const visibleIndices:number[]=[];
  for(let i=0;i<await controls.count();i++)if(await controls.nth(i).isVisible()&&await controls.nth(i).isEnabled())visibleIndices.push(i);
  if(!visibleIndices.length)issues.push('Thiếu điều khiển tương tác hiển thị và sử dụng được.');
  const state=page.locator('[data-learning-state]');
  if(!await state.count())issues.push('Thiếu vùng kết quả data-learning-state để đối chiếu thay đổi thực khi thao tác.');
  const reset=page.getByRole('button',{name:/đặt lại|reset/i}).first();
  if(!await reset.count()||!await reset.isVisible()||!await reset.isEnabled())issues.push('Thiếu nút Đặt lại hiển thị và sử dụng được.');
  if(issues.length)return {ok:false,issues,samples};
  const snapshot=async()=>({inputs:await page.locator('input:not([type="button"]),select').evaluateAll(es=>es.map(e=>({value:(e as HTMLInputElement).value,checked:(e as HTMLInputElement).checked}))),state:await state.allTextContents()});
  const press=async(sel:ReturnType<Page['locator']>)=>{await sel.focus();await sel.press('Enter');await page.waitForTimeout(40);};
  await press(reset);const initial=await snapshot();samples.push({step:'reset',...initial});
  if(kind==='parameter'){
    const range=page.locator('input[type="range"]').first();
    if(!await range.count()||!await range.isVisible()||!await range.isEnabled())issues.push('Thiếu thanh trượt sử dụng được.');
    else{
      await range.focus();await range.press('Home');const low=await snapshot();await range.press('End');const high=await snapshot();samples.push({step:'min',...low},{step:'max',...high});
      if(JSON.stringify(low.state)===JSON.stringify(high.state))issues.push('Đổi tham số min/max nhưng vùng kết quả không đổi; chưa chứng minh mô hình có phản hồi.');
    }
  }else if(kind==='predict-reveal'){
    const choices=page.locator('[data-learning-choice]'),answers=page.locator('[data-learning-answer]');
    const reveal=page.getByRole('button',{name:/kiểm tra|xem đáp án|xem kết quả|check|reveal/i}).first();
    const answerVisible=async()=>{for(let i=0;i<await answers.count();i++)if(await answers.nth(i).isVisible()&&(await answers.nth(i).innerText()).trim())return true;return false;};
    if(await choices.count()<2||!await answers.count()||!await reveal.count())issues.push('Bài dự đoán cần ít nhất hai data-learning-choice, vùng data-learning-answer và nút Kiểm tra.');
    else {
      if(await answerVisible())issues.push('Đáp án đã hiện trước khi người học dự đoán.');
      const choose=async(i:number)=>{const el=choices.nth(i);await el.focus();await el.press((await el.getAttribute('type'))==='radio'?'Space':'Enter');await page.waitForTimeout(40);};
      await choose(0);if(await answerVisible())issues.push('Chọn phương án đã làm lộ đáp án trước khi kiểm tra.');
      await press(reveal);if(!await answerVisible())issues.push('Bấm Kiểm tra nhưng không có phản hồi/đáp án hiển thị.');
      await choose(1);if(await answerVisible())issues.push('Đổi phương án nhưng vẫn giữ đáp án hoặc phản hồi cũ.');
      await press(reveal);samples.push({step:'quiz-reveal',...(await snapshot())});
    }
  }else{
    let changed=false;
    // Observe at least one genuine state change without calling an authored handler directly.
    for(const i of visibleIndices){const el=controls.nth(i);if(!await el.isEnabled())continue;
      const label=await el.innerText().catch(()=>'');if(/đặt lại|reset/i.test(label))continue;
      await press(el);const current=await snapshot();samples.push({step:'control',label,...current});
      if(JSON.stringify(current)!==JSON.stringify(initial)){changed=true;break;}
    }
    if(!changed)issues.push('Thao tác điều khiển không làm thay đổi trạng thái/kết quả quan sát được.');
  }
  const chosen=await snapshot();
  for(const p of [.2,.55,.95]){await seek(p);const current=await snapshot();samples.push({step:'seek',p,...current});if(JSON.stringify(current)!==JSON.stringify(chosen))issues.push(`Tua ${p} ghi đè trạng thái/tham số của người học.`);}
  await press(reset);const restored=await snapshot();samples.push({step:'reset-again',...restored});
  if(JSON.stringify(restored)!==JSON.stringify(initial))issues.push('Đặt lại không khôi phục trạng thái ban đầu.');
  return {ok:issues.length===0,issues:[...new Set(issues)],samples};
}

/** Exercise the actual Python runtime and confirm it reads the displayed Python source. */
export async function checkPythonLab(page: Page, requireRange = false): Promise<string[]> {
  const lab = page.locator('[data-python-lab]');
  if (await lab.count() !== 1) return ['Cần đúng một vùng thực hành Python có thể chạy.'];
  const source = lab.locator('pre code[data-python-source]');
  const run = lab.locator('button[data-python-run]');
  const reset = lab.locator('button[data-python-reset]');
  const output = lab.locator('[data-python-output][data-learning-state]');
  const range = lab.locator('input[type="range"][data-python-arg]').first();
  const seek = (progress: number) => page.evaluate(p => (window as unknown as {__seek?: (value:number) => void}).__seek?.(p), progress);
  await seek(.9);
  for (const element of [source, run, reset, output]) {
    if (await element.count() !== 1 || !await element.isVisible()) return ['Khung mã, nút chạy, nút đặt lại và đầu ra Python phải cùng hiển thị.'];
  }
  if (requireRange && !await range.isVisible()) return ['Thiếu thanh trượt cho tham số Python.'];
  const original = await source.textContent() ?? '';
  const initial = await output.textContent();
  const clickRun = async () => {
    await run.press('Enter', {timeout: 1500});
    await output.and(page.locator('[data-python-run-state="done"],[data-python-run-state="error"]')).waitFor({timeout: 9500});
    return {state: await output.getAttribute('data-python-run-state'), text: (await output.textContent())?.trim()};
  };
  try {
    const sample = await clickRun();
    if (sample.state !== 'done' || !sample.text || sample.text.startsWith('Chương trình kết thúc. Không có')) {
      return ['Chạy ca mặc định phải in được kết quả Python. ' + (sample.text ?? '')];
    }
    for (const p of [.2,.55,.95]) {
      await seek(p);
      if ((await output.textContent())?.trim() !== sample.text) return ['Tua cảnh đã ghi đè kết quả Python.'];
    }
    await reset.press('Enter', {timeout: 1500});
    if (await output.getAttribute('data-python-run-state') !== 'idle' || await output.textContent() !== initial) {
      return ['Nút Đặt lại không xóa kết quả Python.'];
    }
    if (await range.isVisible()) {
      await range.press('Home');
      const low = await clickRun();
      await range.press('End');
      const high = await clickRun();
      if (low.state !== 'done' || high.state !== 'done' || low.text === high.text) return ['Đầu ra Python không phản hồi khi đổi tham số từ min đến max.'];
    }

    // Use a different Python program to distinguish real execution from a recorded response.
    const probe = 'python-probe-' + Math.random().toString(36).slice(2);
    const sourceMarkup = await source.innerHTML();
    try {
      await source.evaluate((node, text) => { node.textContent = text; }, 'print(' + JSON.stringify(probe) + ')');
      const result = await clickRun();
      if (result.state !== 'done' || result.text !== probe) return ['Nút Chạy không thực thi chính đoạn Python đang hiển thị.'];
    } finally {
      // Restore the originally authored code in this discarded test context.
      await source.evaluate((node, markup) => { node.innerHTML = markup; }, sourceMarkup);
    }
    return [];
  } catch (error) {
    const reason = (await output.textContent())?.trim();
    return ['Chưa xác minh được bộ chạy Python: ' + (reason || String(error)).slice(0,200)];
  } finally {
    if (original) await reset.press('Enter', {timeout:1500}).catch(() => {});
  }
}
