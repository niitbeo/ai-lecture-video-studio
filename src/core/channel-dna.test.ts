import { describe, expect, it } from 'vitest';
import {
  getCompatibleOpeningPresets,
  getPhotoOverlayForBeat,
  resolveChannelDna,
} from '@/core/channel-dna';
import {
  assignH5SceneBlueprint,
  buildOpeningIntroDirective,
} from '@/core/h5-scene-blueprints';
import {
  buildH5SystemPrompt,
  buildH5UserPrompt,
  selectOptionalToolkitsForBeat,
} from '@/server/h5-generator';
import {
  SUBTITLE_LANGUAGE_OPTIONS,
  VOICE_OPTIONS,
  applyThemeToH5Html,
  compileProjectSrt,
  resolveActiveCaption,
  type VideoBeat,
} from '@/core/video-dsl';

describe('8 Channel DNAs across all university faculties', () => {
  it('resolves all user university faculties to distinct, accurate Channel DNAs', () => {
    expect(resolveChannelDna('Thiết kế Đồ họa', 'Nguyên lý Typography và lưới bố cục').id).toBe('design-atelier');
    expect(resolveChannelDna('Thiết kế Nội thất', 'Phối màu 60-30-10 Indochine').id).toBe('design-atelier');
    expect(resolveChannelDna('Xây dựng Cầu đường', 'Kết cấu nhịp cầu bê tông cốt thép').id).toBe('civil-architecture');
    expect(resolveChannelDna('auto', 'Nguyên Lý Thiết Kế Cầu Theo Tiêu Chuẩn LRFD').id).toBe('civil-architecture');
    expect(resolveChannelDna('Kiến trúc', 'Thông gió nhà ống nhiệt đới').id).toBe('civil-architecture');
    expect(resolveChannelDna('Kế toán', 'Nguyên lý định khoản Nợ Có trên chữ T').id).toBe('accounting-finance');
    expect(resolveChannelDna('Tài chính Ngân hàng', 'Thị trường Chứng khoán Việt Nam').id).toBe('accounting-finance');
    expect(resolveChannelDna('Du lịch', 'Lộ trình thuyết minh Phố cổ Hội An').id).toBe('tourism-heritage');
    expect(resolveChannelDna('Ngoại ngữ', 'Lộ trình học Tiếng Trung cho người mới').id).toBe('language-studio');
    expect(resolveChannelDna('Tiếng Anh', 'Phân biệt thì Hiện tại hoàn thành').id).toBe('language-studio');
    expect(resolveChannelDna('CNTT', 'Node.js Event Loop và bất đồng bộ').id).toBe('tech-canvas');
    expect(resolveChannelDna('Kỹ thuật Điện tử', 'Mạch RLC và máy hiện sóng Oscilloscope').id).toBe('tech-canvas');
    expect(resolveChannelDna('Luật', 'Điều kiện hiệu lực hợp đồng dân sự').id).toBe('law-documentary');
    expect(resolveChannelDna('Y khoa', 'Tuần hoàn máu và điện tâm đồ ECG').id).toBe('medical-lab');
    // Metaphorical titles containing "Ngôn ngữ" must NEVER hijack Accounting or IT into language-studio!
    expect(resolveChannelDna('Kế toán & Tài chính doanh nghiệp', 'Kế toán & Tài chính: Ngôn ngữ của Tiền').id).toBe('accounting-finance');
    expect(resolveChannelDna('CNTT', 'Ngôn ngữ lập trình Python cơ bản').id).toBe('tech-canvas');
    expect(resolveChannelDna('Hóa học & Sinh hóa', 'Cấu trúc phân tử Benzen & DNA').id).toBe('medical-lab');
    // Economic/Business Law must NEVER be hijacked into accounting-finance by "Kinh tế" / "Doanh nghiệp"!
    expect(resolveChannelDna('Luật Kinh tế', 'Pháp luật Hợp đồng & Doanh nghiệp').id).toBe('law-documentary');
    // Database Management Systems ("Hệ quản trị cơ sở dữ liệu") must route to tech-canvas, NOT accounting-finance ("quản trị")!
    expect(resolveChannelDna('auto', 'HEQTCSDL · C1.2 — Hệ quản trị cơ sở dữ liệu').id).toBe('tech-canvas');
    expect(resolveChannelDna('auto', 'Cơ sở dữ liệu SQL Server').id).toBe('tech-canvas');
  });

  it('never allows CAD blueprint or Coding Terminal in compatible opening presets for Chinese or Accounting', () => {
    const langPresets = getCompatibleOpeningPresets('Ngoại ngữ', 'Lộ trình học Tiếng Trung');
    expect(langPresets).not.toContain('arch-blueprint-sheet');
    expect(langPresets).not.toContain('fireship-terminal');

    const accPresets = getCompatibleOpeningPresets('Kế toán', 'Bảng cân đối kế toán');
    expect(accPresets).not.toContain('arch-blueprint-sheet');
    expect(accPresets).not.toContain('fireship-terminal');
  });

  it('assigns domain-native blueprints and varies layouts across a 10-beat Chinese lesson', () => {
    const beats: Array<Pick<VideoBeat, 'title' | 'narration' | 'diagramLabels'>> = [
      { title: 'Làm chủ Pinyin', narration: 'Học phát âm Pinyin chuẩn trong 2 tuần đầu.', diagramLabels: ['Pinyin'] },
      { title: '4 thanh điệu', narration: 'Tiếng Trung có 4 thanh điệu chính thay đổi hoàn toàn nghĩa.', diagramLabels: ['Thanh 1-4'] },
      { title: 'Quy tắc viết chữ Hán', narration: 'Ghi nhớ 8 nét cơ bản khi tập viết chữ Hán.', diagramLabels: ['Nét viết'] },
      { title: 'Cấu trúc phủ định và nghi vấn', narration: 'Thêm bù trước động từ và trợ từ ma ở cuối câu.', diagramLabels: ['我', '不', '去'] },
      { title: 'Hội thoại chào hỏi', narration: 'Thực hành đoạn hội thoại giao tiếp cơ bản hai nhân vật.', diagramLabels: ['你好'] },
      { title: 'Lỗi sai thường gặp', narration: 'Tránh dịch word-by-word khác với người bản xứ.', diagramLabels: ['Sai vs Đúng'] },
    ];
    const assigned = beats.map((beat, idx) =>
      assignH5SceneBlueprint({
        domain: 'Tiếng Trung',
        projectTitle: 'Lộ Trình Học Tiếng Trung Cho Người Mới Bắt Đầu',
        beat,
        beatIndex: idx,
        totalBeats: beats.length,
      }),
    );
    expect(assigned[3].blueprint.id).toBe('lang-grammar-lego');
    expect(assigned[4].blueprint.id).toBe('lang-chat-dialogue');
    expect(assigned[5].blueprint.id).toBe('lang-native-vs-mistake');
    expect(assigned.every((a) => a.dna.forbidTechBoxes)).toBe(true);
    expect(new Set(assigned.map((a) => a.blueprint.id)).size).toBeGreaterThanOrEqual(4);
  });

  it('builds a dedicated T-Account blueprint for Accounting and Oscilloscope for Electronics', () => {
    const acc = assignH5SceneBlueprint({
      domain: 'Kế toán',
      projectTitle: 'Nguyên lý Kế toán cơ bản',
      beat: { title: 'Định khoản Nợ Có', narration: 'Ghi Nợ tài khoản 111 và ghi Có tài khoản 112 trên chữ T.' },
      beatIndex: 1,
    });
    expect(acc.blueprint.id).toBe('econ-t-account');

    const elec = assignH5SceneBlueprint({
      domain: 'Điện tử',
      projectTitle: 'Kỹ thuật mạch điện tử',
      beat: { title: 'Sóng PWM trên Oscilloscope', narration: 'Quan sát tín hiệu điện áp trên mạch điện tử RLC.' },
      beatIndex: 2,
    });
    expect(elec.blueprint.id).toBe('tech-electronics-circuit');
  });

  it('builds bespoke opening intro directive keeping exact project title', () => {
    const intro = buildOpeningIntroDirective({
      domain: 'Tiếng Trung',
      projectTitle: 'Lộ Trình Học Tiếng Trung Cho Người Mới Bắt Đầu',
      beat: { title: 'Mở đầu', narration: 'Chào mừng bạn học tiếng Trung.', diagramLabels: ['Pinyin', '4 Thanh điệu', 'Giao tiếp'] },
      teacherStyleNote: 'thư pháp mực tàu đỏ vàng',
    });
    expect(intro.dna.id).toBe('language-studio');
    expect(intro.directiveVi).toContain('Lộ Trình Học Tiếng Trung Cho Người Mới Bắt Đầu');
    expect(intro.directiveVi).toContain('thư pháp mực tàu đỏ vàng');
  });

  it('applies distinct Channel DNA surfaces & header shells in applyThemeToH5Html without 36px tech grid on Language/Finance', () => {
    const sample = '<!DOCTYPE html><html><head></head><body><div class="h5-stage"><div class="h5-hdr"><span class="h5-badge">NGỮ PHÁP</span><h1 class="h5-title">Test</h1></div></div></body></html>';
    const langHtml = applyThemeToH5Html(sample, 'cream-editorial', { channelDnaId: 'language-studio' });
    expect(langHtml).toContain('Channel DNA: Duolingo / HelloChinese');
    expect(langHtml).toContain('overflow: hidden !important;');
    expect(langHtml).toContain('Auto-rescue skinny vertical 3-card stacks in 16:9');
    expect(langHtml).toContain('Portrait 9:16 anti-squash & anti-squeeze locks');
    expect(langHtml).not.toContain('36px 36px, 36px 36px');

    const finHtml = applyThemeToH5Html(sample, 'cream-editorial', { channelDnaId: 'accounting-finance' });
    expect(finHtml).toContain('Channel DNA: The Economist / Bloomberg');
    expect(finHtml).toContain('.t-account');
    expect(finHtml).not.toContain('repeating-linear-gradient(180deg');
    expect(finHtml).toContain('border-top: none !important;');

    const techHtml = applyThemeToH5Html(sample, 'midnight-tech', { channelDnaId: 'tech-canvas' });
    expect(techHtml).toContain('36px 36px');
  });

  it('supports Chinese (zh & bilingual-zh) subtitles, SRT compilation, and free zh-CN neural voices', () => {
    expect(SUBTITLE_LANGUAGE_OPTIONS.some((o) => o.id === 'zh')).toBe(true);
    expect(SUBTITLE_LANGUAGE_OPTIONS.some((o) => o.id === 'bilingual-zh')).toBe(true);
    expect(VOICE_OPTIONS.some((v) => v.id === 'zh-CN-XiaoxiaoNeural' && v.lang === 'zh')).toBe(true);
    expect(VOICE_OPTIONS.some((v) => v.id === 'zh-CN-YunxiNeural' && v.lang === 'zh')).toBe(true);

    const beat: VideoBeat = {
      id: 'b1',
      title: 'Ngữ pháp',
      visualMode: 'h5-scene',
      focusX: 0.5,
      focusY: 0.5,
      zoomFrom: 1,
      zoomTo: 1.05,
      narration: 'Chào mừng bạn học tiếng Trung.',
      narrationZh: '欢迎学习实用汉语。',
      durationMs: 4000,
      annotations: [],
    };
    const capZh = resolveActiveCaption(beat, 500, 'zh', 6);
    expect(capZh.primary).toContain('欢迎学习实用汉语');
    const capBiZh = resolveActiveCaption(beat, 500, 'bilingual-zh', 6);
    expect(capBiZh.primary).toContain('Chào mừng');
    expect(capBiZh.secondary).toContain('欢迎学习实用汉语');

    const srt = compileProjectSrt([beat], 6, 'bilingual-zh');
    expect(srt).toContain('欢迎学习实用汉语');
  });

  it('rotates photo overlays cleanly across consecutive photo beats', () => {
    const a = getPhotoOverlayForBeat('Du lịch', 'Phố cổ Hội An', 0);
    const b = getPhotoOverlayForBeat('Du lịch', 'Phố cổ Hội An', 1);
    const c = getPhotoOverlayForBeat('Du lịch', 'Phố cổ Hội An', 2);
    expect(new Set([a, b, c]).size).toBe(3);
  });

  it('NEVER falls back to accounting-finance for opaque course codes like TNAIM and keeps H5 prompts/toolkits Content-First', () => {
    // 1. Opaque acronym title with domain="auto" -> neutral universal-academic (NEVER accounting-finance!)
    expect(resolveChannelDna('auto', 'TNAIM · C3.1 — · 5.3').id).toBe('universal-academic');
    expect(resolveChannelDna('auto', 'TNAIM · C3.1 — · 5.3').forbidTechBoxes).toBe(false);

    // 2. With actual beat titles as contentHint -> automatically recognizes tech-canvas!
    expect(
      resolveChannelDna(
        'auto',
        'TNAIM · C3.1 — · 5.3',
        'Quản lý mã nguồn với GitHub Thiết kế Prompt chuẩn hóa Tích hợp tri thức NotebookLM',
      ).id,
    ).toBe('tech-canvas');

    // 3. Vietnamese word "có" inside narration must NEVER trigger Accounting T-Account blueprint!
    const bp = assignH5SceneBlueprint({
      domain: 'auto',
      projectTitle: 'TNAIM · C3.1 — · 5.3',
      beat: {
        title: 'Thiết kế Prompt chuẩn hóa',
        narration: 'Quy trình cộng tác người - AI có kiểm chứng giúp mô hình ngôn ngữ lớn giảm sai lệch.',
      },
      beatIndex: 6,
    });
    expect(bp.blueprint.id).not.toBe('econ-t-account');
    expect(bp.dna.id).toBe('tech-canvas');

    // 4. Content-First user prompt NEVER forces rigid templates or injects Finance/Accounting onto GitHub/Prompt beats
    const promptGithub = buildH5UserPrompt({
      domain: 'auto',
      projectTitle: 'TNAIM · C3.1 — · 5.3',
      aspectRatio: '16:9',
      beatIndex: 5,
      totalBeats: 12,
      beat: {
        id: 'b6',
        title: 'Quản lý mã nguồn với GitHub',
        visualMode: 'h5-scene',
        focusX: 0.5,
        focusY: 0.5,
        zoomFrom: 1,
        zoomTo: 1.05,
        narration: 'Sử dụng GitHub làm công cụ lưu trữ giúp đồng bộ hóa mã nguồn và prompt. Mỗi lần cập nhật prompt là một lần commit.',
        durationMs: 8000,
        annotations: [],
      },
    });
    expect(promptGithub).not.toContain('BỐ CỤC BẮT BUỘC');
    expect(promptGithub).not.toContain('QUY TẮC CẤM KHUÔN IT');
    expect(promptGithub).not.toContain('TÀI KHOẢN CHỮ T');
    expect(promptGithub).not.toContain('The Economist');
    expect(promptGithub).not.toContain('Financial Times');
    expect(promptGithub).toContain('CONTENT-FIRST');
    expect(promptGithub).toContain('8.0 giây');
    expect(promptGithub).toContain('80 ký tự Latin');
    expect(promptGithub).toContain('nhãn do thư viện dựng');

    // 5. Optional toolkits are selected strictly by beat content keywords (NEVER FinanceViz for GitHub/Prompt!)
    const githubToolkits = selectOptionalToolkitsForBeat({
      beatContentText: 'quản lý mã nguồn với github đồng bộ prompt commit lịch sử phiên bản',
      channelDnaId: 'tech-canvas',
    }).join('\n');
    expect(githubToolkits).toContain('AlgoViz');
    expect(githubToolkits).not.toContain('FinanceViz');

    // And a genuine Accounting beat DOES unlock FinanceViz!
    const accToolkits = selectOptionalToolkitsForBeat({
      beatContentText: 'định khoản nợ có trên tài khoản chữ t theo thông tư 200',
      channelDnaId: 'accounting-finance',
    }).join('\n');
    expect(accToolkits).toContain('FinanceViz');

    // 6. CBDC / Monetary / Central Banking resolves to accounting-finance (cream-editorial) and receives 0 IT/SQL prompt leakage!
    const cbdcDna1 = resolveChannelDna('auto', 'CBDC · C1.1 — Khái niệm và Định nghĩa Cơ bản về CBDC');
    const cbdcDna2 = resolveChannelDna('auto', 'CBDC · C1.2 — Phân loại Tiền tệ và Vai trò của Ngân hàng Trung ương');
    expect(cbdcDna1.id).toBe('accounting-finance');
    expect(cbdcDna1.defaultThemeId).toBe('cream-editorial');
    expect(cbdcDna1.forbidTechBoxes).toBe(true);
    expect(cbdcDna2.id).toBe('accounting-finance');

    const cbdcSysPrompt = buildH5SystemPrompt('16:9', false, 'The Economist', 'cream-editorial', 'strict-source', cbdcDna2);
    expect(cbdcSysPrompt).toContain('The Economist');
    expect(cbdcSysPrompt).toContain('DomainIcons');
    expect(cbdcSysPrompt).not.toContain('SQL Server');
    expect(cbdcSysPrompt).not.toContain('Table Scan');
    expect(cbdcSysPrompt).not.toContain('codeWalkthrough');
    expect(cbdcSysPrompt).not.toContain('tableSim');
    expect(cbdcSysPrompt).not.toContain('COMMIT');
  });
});
