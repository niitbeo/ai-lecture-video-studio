import { authorizeProjectMedia } from '@/server/studio-access';
import { NextRequest, NextResponse } from 'next/server';
import {
  createProject,
  deleteProject,
  getProjectById,
  listProjects,
  listProjectsSummary,
  updateProject,
  ProjectConflictError,
} from '@/server/project-repository';
import type { LectureVideoProject } from '@/core/video-dsl';
import { verifyStudioAdminMutation } from '@/server/security-guards';

export async function GET(req: NextRequest) {
  const noStoreHeaders = { 'Cache-Control': 'no-store, no-cache, must-revalidate' };
  const id = req.nextUrl.searchParams.get('id');
  if (id) {
    const project = await getProjectById(id);
    if (!project) {
      return NextResponse.json({ error: 'Không tìm thấy dự án.' }, { status: 404, headers: noStoreHeaders });
    }
    return NextResponse.json({ project: await authorizeProjectMedia(project) }, { headers: noStoreHeaders });
  }
  const summary = req.nextUrl.searchParams.get('summary') === '1';
  const data = summary ? await listProjectsSummary() : await listProjects();
  return NextResponse.json({ ...data, projects: await Promise.all(data.projects.map(authorizeProjectMedia)) }, { headers: noStoreHeaders });
}

export async function POST(req: NextRequest) {
  const blocked = verifyStudioAdminMutation(req);
  if (blocked) return blocked;
  const body = (await req.json().catch(() => ({}))) as Partial<LectureVideoProject>;
  const project = await createProject(body);
  return NextResponse.json({ project: await authorizeProjectMedia(project) });
}

export async function PATCH(req: NextRequest) {
  const blocked = verifyStudioAdminMutation(req);
  if (blocked) return blocked;
  const body = (await req.json()) as { id?: string; patch?: Partial<LectureVideoProject> };
  if (!body.id || !body.patch) {
    return NextResponse.json({ error: 'Thiếu id hoặc patch.' }, { status: 400 });
  }
  let updated;
  try { updated = await updateProject(body.id, body.patch); } catch (err) {
    if (err instanceof ProjectConflictError) return NextResponse.json({ error: err.message, code: 'CONFLICT' }, { status: 409 });
    throw err;
  }
  if (!updated) {
    return NextResponse.json({ error: 'Không tìm thấy dự án.' }, { status: 404 });
  }
  return NextResponse.json({ project: await authorizeProjectMedia(updated) });
}

export async function DELETE(req: NextRequest) {
  const blocked = verifyStudioAdminMutation(req);
  if (blocked) return blocked;
  const id = req.nextUrl.searchParams.get('id');
  if (!id) {
    return NextResponse.json({ error: 'Thiếu id dự án.' }, { status: 400 });
  }
  await deleteProject(id);
  const data = await listProjects();
  return NextResponse.json(data);
}
