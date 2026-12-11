import { notFound } from 'next/navigation';
import { getProjectById } from '@/server/project-repository';
import { HeadlessRenderStage } from '@/components/HeadlessRenderStage';

export const dynamic = 'force-dynamic';

export default async function RenderProjectPage(props: {
  params: Promise<{ projectId: string }>;
  searchParams?: Promise<{ aspect?: string }>;
}) {
  const { projectId } = await props.params;
  const sp = props.searchParams ? await props.searchParams : {};
  const project = await getProjectById(projectId);
  if (!project) notFound();
  const overrideAspect =
    sp.aspect === '9:16' || sp.aspect === '16:9' ? sp.aspect : project.aspectRatio;
  return <HeadlessRenderStage project={{ ...project, aspectRatio: overrideAspect }} />;
}
