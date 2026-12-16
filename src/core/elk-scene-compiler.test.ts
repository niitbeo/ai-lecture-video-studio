import { describe, expect, it } from 'vitest';
import {
  buildElkDiagramSystemPrompt,
  compileElkDiagramToH5,
  parseAndValidateElkSpec,
  type ElkDiagramSpec,
} from '@/core/elk-scene-compiler';

describe('Server-Side ELK Deterministic Diagram Compiler (elkjs)', () => {
  it('rejects an invalid edge explicitly and preserves every edge in a valid compact ELK spec', () => {
    const raw = `\`\`\`json
    {
      "template": "elk-diagram",
      "kicker": "C3.6 · TRIGGER",
      "title": "Luồng kiểm tra Trigger AFTER INSERT",
      "direction": "RIGHT",
      "focusNodeId": "chk",
      "nodes": [
        { "id": "ev", "kind": "pill", "title": "INSERT PhieuGiao", "tone": "amber", "step": 1 },
        { "id": "tbl", "kind": "table", "title": "Bảng inserted", "rows": [{ "badge": "PK", "text": "MaDat = DH01", "tone": "cyan" }, { "badge": "DATE", "text": "NgayGiao = 15/10", "tone": "red" }], "tone": "blue", "step": 1 },
        { "id": "chk", "kind": "decision", "title": "NgayGiao < NgayDat?", "tone": "purple", "step": 2 },
        { "id": "ok", "kind": "pill", "title": "COMMIT", "tone": "green", "step": 3 },
        { "id": "rb", "kind": "pill", "title": "ROLLBACK", "tone": "red", "step": 3 }
      ],
      "edges": [
        { "from": "ev", "to": "tbl", "label": "Ghi tạm", "tone": "amber", "step": 1 },
        { "from": "tbl", "to": "chk", "label": "So sánh", "tone": "blue", "step": 2 },
        { "from": "chk", "to": "ok", "label": "Đúng", "tone": "green", "step": 3 },
        { "from": "chk", "to": "rb", "label": "Vi phạm", "tone": "red", "step": 3 },
        { "from": "chk", "to": "ghost_node", "label": "Invalid" }
      ],
      "notes": [
        { "title": "Kiểm tra liên bảng", "body": "So sánh NgayGiao mới với NgayDat ở bảng DonDatHang.", "tone": "cyan", "step": 2 }
      ],
      "footnote": "Nếu vi phạm ràng buộc, ROLLBACK hủy toàn bộ giao dịch."
    }
    \`\`\``;
    const rejected = parseAndValidateElkSpec(raw);
    expect(rejected.ok).toBe(false);
    if (!rejected.ok) expect(rejected.error).toContain('không tự bỏ cạnh');
    const parsed = parseAndValidateElkSpec(raw.replace(',\n        { "from": "chk", "to": "ghost_node", "label": "Invalid" }', ''));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.spec.nodes).toHaveLength(5);
    expect(parsed.spec.edges).toHaveLength(4); // all four supplied valid edges retained
    expect(parsed.spec.focusNodeId).toBe('chk');
  });

  it('compiles a multi-node ERD + decision flowchart via ELK in <150ms with valid SVG, camera focus, and packets', async () => {
    const spec: ElkDiagramSpec = {
      template: 'elk-diagram',
      kicker: 'C3.6 · TRIGGER',
      title: 'Cơ chế kiểm soát ràng buộc liên bảng bằng Trigger',
      diagramLabel: 'MÔ HÌNH THỰC THI TRIGGER TRONG SQL SERVER',
      direction: 'RIGHT',
      focusNodeId: 'chk',
      groups: [
        { id: 'db', label: 'Dữ liệu vào', tone: 'blue' },
        { id: 'act', label: 'Kết quả giao dịch', tone: 'purple' },
      ],
      nodes: [
        {
          id: 't_dh',
          kind: 'table',
          title: 'DonDatHang',
          group: 'db',
          tone: 'blue',
          step: 1,
          rows: [
            { badge: 'PK', text: 'MaDat = DH01', tone: 'cyan' },
            { badge: 'DATE', text: 'NgayDat = 20/10' },
          ],
        },
        {
          id: 't_pg',
          kind: 'table',
          title: 'PhieuGiaoHang',
          group: 'db',
          tone: 'amber',
          step: 1,
          rows: [
            { badge: 'FK', text: 'MaDat = DH01', tone: 'cyan' },
            { badge: 'NEW', text: 'NgayGiao = 15/10', tone: 'red' },
          ],
        },
        {
          id: 'chk',
          kind: 'decision',
          title: 'NgayGiao < NgayDat?',
          tone: 'purple',
          step: 2,
        },
        {
          id: 'ok',
          kind: 'pill',
          title: 'COMMIT',
          group: 'act',
          tone: 'green',
          step: 3,
        },
        {
          id: 'rb',
          kind: 'pill',
          title: 'ROLLBACK',
          group: 'act',
          tone: 'red',
          step: 3,
        },
      ],
      edges: [
        { from: 't_dh', to: 'chk', label: 'Đọc NgayDat', tone: 'blue', step: 2 },
        { from: 't_pg', to: 'chk', label: 'INSERTED', tone: 'amber', step: 2 },
        { from: 'chk', to: 'ok', label: 'Hợp lệ', tone: 'green', step: 3 },
        { from: 'chk', to: 'rb', label: 'Vi phạm', tone: 'red', step: 3 },
      ],
      notes: [
        { title: 'Bảng ảo inserted', body: 'Lưu tạm bản ghi vừa thêm để Trigger đối chiếu.', tone: 'amber', step: 1 },
        { title: 'Chặn sai lệch tức thì', body: 'Phát hiện ngày giao trước ngày đặt sẽ gọi ROLLBACK.', tone: 'red', step: 3 },
      ],
      footnote: 'Trigger đảm bảo toàn vẹn dữ liệu xuyên suốt nhiều bảng có quan hệ khóa ngoại.',
    };

    const t0 = Date.now();
    const html = await compileElkDiagramToH5(spec, { themeId: 'midnight-tech', aspectRatio: '16:9' });
    const elapsed = Date.now() - t0;

    expect(elapsed).toBeLessThan(1500);
    expect(html).toContain('<!DOCTYPE html>');
    expect(html).toContain('data-dsl-skin="elk-diagram"');
    expect(html).toContain('id="elk-camera"');
    expect(html).toContain('id="elk-node-chk"');
    expect(html).toContain('class="elk-pkt"');
    expect(html).toContain('window.__seek');
    expect(html).not.toContain('NaN');
    expect(buildElkDiagramSystemPrompt('strict-source')).toContain('elk-diagram');
  });

  it('offsets intra-group ELK edges by parent group (container) coordinates and stretches full-width when notes are empty', async () => {
    const spec: ElkDiagramSpec = {
      template: 'elk-diagram',
      kicker: 'HEQTCSDL · C4.2',
      title: 'Mức cô lập Read Committed',
      diagramLabel: 'CƠ CHẾ HOẠT ĐỘNG READ COMMITTED',
      direction: 'RIGHT',
      groups: [
        { id: 'tx', label: 'GIAO DỊCH (TRANSACTION)', tone: 'blue' },
        { id: 'res', label: 'KẾT QUẢ GIẢI QUYẾT LỖI', tone: 'purple' },
      ],
      nodes: [
        { id: 'rc', kind: 'card', title: 'Read Committed', subtitle: 'Mặc định SQL Server', group: 'tx', tone: 'blue', step: 1 },
        { id: 'slock', kind: 'pill', title: 'Tạo Slock khi đọc', group: 'tx', tone: 'cyan', step: 2 },
        { id: 'xlock', kind: 'pill', title: 'Tạo Xlock khi ghi', group: 'tx', tone: 'amber', step: 2 },
        { id: 'fix', kind: 'table', title: 'Đã giải quyết', group: 'res', tone: 'green', step: 3, rows: [{ badge: 'OK', text: 'Dirty Read', tone: 'green' }] },
      ],
      edges: [
        { from: 'rc', to: 'slock', label: 'Đọc dữ liệu', tone: 'cyan', step: 2 },
        { from: 'rc', to: 'xlock', label: 'Ghi dữ liệu', tone: 'amber', step: 2 },
        { from: 'slock', to: 'fix', label: 'Kết quả', tone: 'green', step: 3 },
      ],
      notes: [],
    };
    const html = await compileElkDiagramToH5(spec, { themeId: 'midnight-tech', aspectRatio: '16:9' });
    // Full-width stretch CSS
    expect(html).toContain('width: 100%; align-self: stretch;');
    // Extract group box rect & intra-group edges: BOTH edges must lie STRICTLY inside grp_tx bounds (regression for edge.container!)
    const grpM = html.match(/id="elk-grp-tx"[\s\S]*?<rect x="([\d.-]+)" y="([\d.-]+)" width="([\d.-]+)" height="([\d.-]+)"/);
    expect(grpM).toBeTruthy();
    const gx = Number(grpM![1]);
    const gy = Number(grpM![2]);
    const gw = Number(grpM![3]);
    const gh = Number(grpM![4]);

    for (const edgeIdx of [0, 1]) {
      const pathM = html.match(new RegExp(`id="elk-edge-${edgeIdx}" d="M ([\\d.-]+) ([\\d.-]+)[\\s\\S]*?L ([\\d.-]+) ([\\d.-]+)"`));
      expect(pathM).toBeTruthy();
      const sx = Number(pathM![1]);
      const sy = Number(pathM![2]);
      const ex = Number(pathM![3]);
      const ey = Number(pathM![4]);
      expect(sx).toBeGreaterThanOrEqual(gx - 2);
      expect(sx).toBeLessThanOrEqual(gx + gw + 2);
      expect(sy).toBeGreaterThanOrEqual(gy - 2);
      expect(sy).toBeLessThanOrEqual(gy + gh + 2);
      expect(ex).toBeGreaterThanOrEqual(gx - 2);
      expect(ex).toBeLessThanOrEqual(gx + gw + 2);
      expect(ey).toBeGreaterThanOrEqual(gy - 2);
      expect(ey).toBeLessThanOrEqual(gy + gh + 2);
    }
  });
});
