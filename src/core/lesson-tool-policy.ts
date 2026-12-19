import { needsTypeSpecimens, specimenDirection, unrelatedContrastTool } from './contrast-presentation';

/** Apply the same task constraints to the storyboard and the final variety assignment. */
export function lessonToolPolicy(brief: string, scene: string) {
  const text = brief + ' ' + scene;
  if(/tìm kiếm nhị phân|binary search/iu.test(brief)&& !/thuật toán sắp xếp|bubble sort|quick sort/iu.test(brief)){
    return {excludes:(engine?:string)=>engine==='AlgoViz.arraySort',direction:'Giữ nguyên mảng đã sắp xếp. Thu hẹp khoảng tìm kiếm theo từng lần so sánh, không đổi chỗ các số.'};
  }
  // Projection and unit conversions must preserve both axes. A sun study
  // substitutes an unrelated model and needs heights absent from a floor plan.
  if (/t[ỉỷ] lệ (?:bản vẽ|1\s*:)|bản vẽ (?:theo )?t[ỉỷ] lệ/i.test(brief)
      && !/3d|khối tích|bóng đổ|nắng|chiếu sáng|sa bàn|thông gió/i.test(brief)) {
    return {
      excludes: (engine?:string)=>/^(?:ThreeViz\.(?:whiteMassingStage|explodedArch)|SketchViz\.drawPerspectiveBox|InteriorViz\.floorPlan|echarts-compare|(?:EChartsViz|ChartViz)\.(?:bar|horizontalBar|stackedBar))$/.test(engine || ''),
      direction: 'Dựng mặt bằng theo tỷ lệ đồng nhất hai trục bằng SVG. Dùng thước hoặc chồng hình cùng gốc. Nếu kịch bản gợi ý cột ghép độ dài và diện tích, bỏ gợi ý cột nhưng giữ các số. Vẽ mặt bằng thay đổi kích thước trên giấy, đối chiếu với hình thực cố định. Tách độ dài khỏi diện tích, không chung trục đo.',
    };
  }
  if (/song song|parallel/i.test(text) && /điện trở|mạch điện|mạch song song|định luật [oô]h?m|resistors?|circuit/i.test(text)) {
    return {
      excludes: (engine?: string) => /^PhysicsViz\.(?:circuit|schematic)$/.test(engine || ''),
      direction: 'Dùng PhysicsViz.parallelCircuit nếu mô hình có hai điện trở lý tưởng và đủ dữ kiện. Với cấu hình khác, tự vẽ SVG đúng các nhánh. Hai nhánh cùng nối vào đúng hai nút, cùng mức điện áp. Chỉ dùng một vòng khi đã thay cả cụm bằng điện trở tương đương và ghi rõ đó là mạch thay thế.',
    };
  }
  if (needsTypeSpecimens(brief, scene)) {
    return { excludes: (engine?: string) => unrelatedContrastTool(engine, brief), direction: specimenDirection };
  }
}
