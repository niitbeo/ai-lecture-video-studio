export const numericLiteral=String.raw`(?:[1-9]\d{0,2}(?:\.\d{3})+(?:,\d+)?|[1-9]\d{0,2}(?:,\d{3})+(?:\.\d+)?|\d+(?:[.,]\d+)?)`;
export const grouped=/^[−-]?[1-9]\d{0,2}(?:\.\d{3})+(?:,\d+)?$/;
export function readLessonNumber(s:string,decimalPoint=false){
  const unsigned=s.replace(/^−/,'-');
  if(decimalPoint && /^-?[1-9]\d{0,2}(?:,\d{3})+(?:\.\d+)?$/.test(unsigned))
    return Number(unsigned.replaceAll(',',''));
  return Number((!decimalPoint&&grouped.test(s)?unsigned.replaceAll('.',''):unsigned).replace(',','.'));
}
// Select one convention for the entire equality, before comparing either
// side. Never choose a convention because it makes a claimed result true.
export function decimalPointNotation(source:string,values:string[]){
  if(values.some(s=>s.split('.').length>2||/\.\d+,/.test(s)))return false;
  if(values.some(s=>s.split(',').length>2||/,\d+\./.test(s)))return true;
  if(values.some(s=>s.includes(',')))return false;
  return /decimal point|dấu chấm (?:làm dấu )?thập phân/iu.test(source)||
    values.some(s=>s.includes('.')&&!grouped.test(s));
}
