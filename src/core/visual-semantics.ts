import type {VideoBeat} from './video-dsl';

type Topic = Pick<VideoBeat, 'title'|'narration'>;

/** Use the learning objective before considering styling or a previous widget. */
export function visualRequirement(beat:Topic) {
  const title = beat.title.normalize('NFC');
  const text = title + ' ' + beat.narration;
  if (/áp lực (?:dưới |tiếp xúc |tại )?(?:đáy )?móng|phân bố áp (?:suất|lực).*nền đất|footing pressure/iu.test(text)
    && !/dầm (?:móng|trên nền)|giằng móng|foundation beam/iu.test(title)) {
    return {kind:'contact-pressure', instruction:'Vẽ mặt cắt chân cột, móng và nền. Biểu diễn áp lực tiếp xúc dưới đáy bằng các vectơ có hướng và độ lớn phù hợp. Phân biệt lực, mô-men và áp suất. Không thay bằng dầm hai gối.'};
  }
  if (/(bước nhảy|gián đoạn|discontinuit|jump discontinuity)/iu.test(text) &&
      /biểu đồ|đồ thị|lực cắt|graph|diagram|plot/iu.test(text) && !/subnet|mạng con|địa chỉ IP/iu.test(text)) {
    return {kind:'discontinuity',instruction:'Vẽ đồ thị trên trục số liên tục. Hai giới hạn tại một bước nhảy phải có cùng hoành độ. Dùng hai nhánh và đánh dấu hai đầu bước nhảy bằng hai circle có cùng data-jump, không dàn đều như danh mục.'};
  }
  if (/biểu đồ.*(?:mô.?men|moment)|bending moment diagram/iu.test(title) && /cộng tác dụng|phân bố|parabol|tam giác|superposition/iu.test(text)) {
    return {kind:'superposition',instruction:'Vẽ các đường thành phần và đường tổng theo cùng trục vị trí. Đánh dấu điểm đặc trưng và đơn vị. Không dùng ba hộp lồng nhau để thay đường cong.'};
  }
  // Intersections of numeric curves are coordinates, not common elements of two sets.
  if (/(?:đồ thị|biểu đồ đường|trục tọa độ|line chart)/iu.test(text)
      && /giao điểm|cắt nhau|điểm cắt|cắt (?:đường|tổng)|intersection/iu.test(text)
      && !/tập hợp|biểu đồ venn|sơ đồ venn|đồ thị (?:có hướng|vô hướng)/iu.test(title)) {
    return {kind:'xy',instruction:'Đặt cả hai đường trên cùng hệ trục có đơn vị. Tính vị trí theo thang số thực, đánh dấu giao điểm và ghi hai tọa độ ngoài đường vẽ. Không thay giao điểm bằng hai tập hợp Venn hoặc thẻ so sánh.'};
  }
  if (/(?:đặc tuyến|đồ thị|quan hệ (?:tuyến tính|hàm số)|characteristic curve).{0,64}(?:theo|phụ thuộc|versus|\bvs\b)/iu.test(title)
      && !/(theo thời gian|theo t\b|theo chu kỳ xung|theo tần số|bode|surface|mặt phẳng|3d|theo hàm)/iu.test(title)) {
    return {kind:'xy',instruction:'Đặt biến độc lập trên trục ngang và đại lượng phụ thuộc trên trục đứng. Ghi tên hai trục, đơn vị, tọa độ từng mốc trong nguồn. Nối đúng các điểm bằng đường đặc tuyến, không thay bằng giản đồ xung theo thời gian.'};
  }
  return undefined;
}

export const diagramRules = 'Đối chiếu hình với lời. Giữ nguyên định nghĩa của từng ký hiệu, nhất là tỷ lệ với đại lượng có đơn vị. Tên rút gọn không được đổi nghĩa đại lượng. Giữ đúng đơn vị và dấu, không làm tròn giá trị nhỏ khác 0 về 0. Vẽ đường, điểm, nhãn và đường dóng từ một phép đổi tọa độ. Với SVG, tách nhóm dịch vị trí khỏi nhóm GSAP scale để không cộng hai lần phép dịch. Không đặt chung các đại lượng khác đơn vị lên cùng một trục.';

export function representationIssues(beat:Topic, html:string):string[] {
  const task=visualRequirement(beat);
  if (/vuông góc|góc vuông|tam giác|đường chéo|perpendicular|right angle/iu.test(beat.title+' '+beat.narration)
      && !/tập hợp|biểu đồ venn|sơ đồ venn/iu.test(beat.title) &&
      /\bEditorialViz\s*\.\s*venn\s*\(/u.test(html))
    return ['Quan hệ hình học cần được chỉ trên cạnh, góc hoặc mặt phẳng đang xét. Không dùng hai vòng Venn để thay hình học.'];
  if (!task || !html) return [];
  const markup=html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,'');
  const vector=/<(?:path|polyline|line|polygon|canvas)\b/i.test(markup);
  const numericPlot=/\b(?:MathViz\.(?:functionPlot|plotFunction|plot)|EChartsViz\.(?:line|scatter)|Plotly\.newPlot)\s*\(/.test(html);
  if (task.kind==='xy' && /\bEditorialViz\.venn\s*\(/.test(html) && !numericPlot) return [task.instruction];
  const incompatible =
    task.kind==='contact-pressure' ? !vector || /PhysicsViz\.beamStress\s*\(/.test(html) && !/data-contact-pressure\b/.test(markup) :
    task.kind==='discontinuity' ? (!vector && !numericPlot) || (/EChartsViz\.line\b/.test(html) && /categories["']?\s*:/.test(html)) :
    task.kind==='superposition' ? (!vector && !numericPlot) || /MetaphorViz\.nestedLayers\s*\(/.test(html) :
    (!numericPlot && (!vector || (/WaveViz\.timing\s*\(/.test(html) && !/<(?:path|polyline)\b/.test(markup))));
  return incompatible ? [task.instruction] : [];
}
