// Screen common scalar updates emitted by H5 generators. This is deliberately
// narrower than the offline AST audit. Do not execute lesson code on the server.
export function observationLabelIssue(html:string) {
  const observed=/thực tế|thực nghiệm|quan sát được|đo được|observed|measured/iu;
  const sample=/cỡ mẫu|số (?:cây|lần thử|lần tung|quan sát)|sample size|\bn\s*=\s*["'`]/iu;
  for(const [,script] of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/giu)){
    if(!observed.test(script)&&!sample.test(script))continue;
    for(const match of script.matchAll(/(?:function\s+__seek|\b__seek\s*=\s*(?:function\s*)?)\(\s*([\w$]+)\s*\)\s*(?:=>\s*)?\{/g)){
      const clock=new Set([match[1]]);
      const body=script.slice(match.index!+match[0].length).split(/\n\s*\};?\s*\n/)[0];
      for(const assignment of body.matchAll(/([\w$]+)(\.(?:textContent|innerText|innerHTML))?\s*=\s*([^;]{1,650});/g)){
        const [,name,label,expression]=assignment;
        const tokens=expression.replace(/"[^"]*"|'[^']*'/g,'').replace(/\bMath\.(?:min|max|PI|sin|cos|round|floor|ceil|abs|pow)\b|\.toFixed\b|\b(?:Number|String|parseFloat|parseInt)\b/g,'').match(/[a-zA-Z_$][\w$]*/g);
        const timed=tokens?.length && tokens.every(t=>clock.has(t));
        if(!label) {
          if(timed) clock.add(name);
          else clock.delete(name);
        } else if(timed && /%|phần trăm/iu.test(expression) &&
          (observed.test(expression) || sample.test(script)&&/tỷ lệ|tỉ lệ|tần suất|ratio|pct|percent/iu.test(expression+' '+name))) {
          return 'Tỷ lệ quan sát lấy từ tiến độ hoạt hình. Chỉ dùng kết quả đếm từ dữ liệu hoặc phép thử có thể tái lập. Nếu không có mẫu, trình bày xác suất lý thuyết và bỏ bộ đếm mẫu.';
        }
      }
    }
  }
}
