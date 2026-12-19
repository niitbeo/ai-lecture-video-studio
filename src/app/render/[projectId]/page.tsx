import { authorizeProjectMedia } from '@/server/studio-access';
import { notFound } from 'next/navigation';
import { getProjectById } from '@/server/project-repository';
import { HeadlessRenderStage } from '@/components/HeadlessRenderStage';

export const dynamic = 'force-dynamic';

export default async function RenderProjectPage(props: {
  params: Promise<{ projectId: string }>;
  searchParams?: Promise<{ aspect?: string; revision?: string; format?: string }>;
}) {
  const { projectId } = await props.params;
  const sp = props.searchParams ? await props.searchParams : {};
  const project = await getProjectById(projectId);
  if (!project) notFound();
  if (sp.revision !== undefined && sp.revision !== String(project.revision ?? 0)) throw new Error('Dự án đã đổi phiên bản trong lúc xuất; hãy xuất lại phiên bản hiện tại.');
  const overrideAspect =
    sp.aspect === '9:16' || sp.aspect === '16:9' ? sp.aspect : project.aspectRatio;
  return <HeadlessRenderStage project={{ ...await authorizeProjectMedia(project), aspectRatio: overrideAspect }} hideSubtitles={sp.format === 'pdf'} />;
}
