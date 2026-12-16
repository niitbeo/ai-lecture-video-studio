import { auditEpisodeCompositions } from '@/core/visual-composition';
import { buildProjectTruthAudit } from '@/core/truth-audit';
import { NextRequest, NextResponse } from 'next/server';
import { approveProject, getProjectById, ProjectConflictError } from '@/server/project-repository';
import { inspectLectureReadiness, lectureContentHash } from '@/server/lecture-preflight';
import { verifyStudioAdminMutation } from '@/server/security-guards';
import { authorizeProjectMedia } from '@/server/studio-access';

export async function POST(req: NextRequest) {
  const blocked = verifyStudioAdminMutation(req);
  if (blocked) return blocked;
  const body = await req.json().catch(() => ({}));
  if (typeof body.projectId !== 'string' || !Number.isInteger(body.revision) || body.confirmed !== true) return NextResponse.json({error:'Cần xác nhận giảng viên đã đối chiếu nội dung, hình ảnh và giọng đọc của phiên bản hiện tại.'},{status:400});
  const project = await getProjectById(body.projectId);
  if (!project) return NextResponse.json({error:'Không tìm thấy dự án.'},{status:404});
  if (body.revision !== (project.revision ?? 0)) return NextResponse.json({error:'Bài đã thay đổi. Hãy tải lại và duyệt phiên bản mới.',code:'CONFLICT'},{status:409});
  const issues = await inspectLectureReadiness(project, false);
  if (issues.length) return NextResponse.json({error:issues.map(i => i.message).join('\n'),code:'LECTURE_NOT_READY',issues},{status:422});
  try {
    const saved = await approveProject(project.id, body.revision, lectureContentHash(project));
    if (!saved) return NextResponse.json({error:'Dự án đã bị xóa.'},{status:404});
    return NextResponse.json({
      project: await authorizeProjectMedia(saved),
      compositionReview: auditEpisodeCompositions(saved.beats),
      truthAudit: buildProjectTruthAudit(saved),
    });
  } catch (err) {
    if (err instanceof ProjectConflictError) return NextResponse.json({error:err.message,code:'CONFLICT'},{status:409});
    throw err;
  }
}
