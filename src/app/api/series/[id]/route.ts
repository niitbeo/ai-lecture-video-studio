import { NextRequest, NextResponse } from 'next/server';
import {
  deleteSectionInSeries,
  deleteTextbookSeries,
  getTextbookSeriesById,
  mergeSectionsInSeries,
  reparseSeriesOutline,
  saveTextbookSeries,
  splitSectionInSeries,
  toClientSeries,
  toSeriesSummary,
  updateSectionInSeries,
} from '@/server/series-repository';
import {
  buildEpisodeVideoTitle,
  findSectionById,
  matchSectionFromPrompt,
} from '@/core/textbook-outline-parser';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const series = await getTextbookSeriesById(id);
  if (!series) {
    return NextResponse.json({ error: 'Không tìm thấy chuỗi giáo trình.' }, { status: 404 });
  }
  return NextResponse.json({
    series: toClientSeries(series),
    summary: toSeriesSummary(series),
  });
}

/**
 * PATCH /api/series/[id]
 * Supports:
 * - { action: 'split', sectionId }
 * - { action: 'merge', sectionIds: string[] }
 * - { action: 'match-prompt', prompt: string }
 * - { action: 'rename', title?: string, shortCode?: string }
 */
export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const body = (await req.json()) as {
      action?:
        | 'split'
        | 'merge'
        | 'match-prompt'
        | 'rename'
        | 'update-memory'
        | 'reparse'
        | 'get-slice'
        | 'update-section'
        | 'delete-section';
      mode?: 'ai' | 'offline';
      sectionId?: string;
      sectionIds?: string[];
      prompt?: string;
      title?: string;
      rawTextSlice?: string;
      shortCode?: string;
      toneNote?: string;
      runningSchemas?: string[];
    };

    if (body.action === 'reparse') {
      const updated = await reparseSeriesOutline(id, body.mode === 'offline' ? 'offline' : 'ai');
      return NextResponse.json({
        series: toClientSeries(updated),
        summary: toSeriesSummary(updated),
      });
    }

    if (body.action === 'get-slice' && body.sectionId) {
      const series = await getTextbookSeriesById(id);
      if (!series) {
        return NextResponse.json({ error: 'Không tìm thấy chuỗi giáo trình.' }, { status: 404 });
      }
      const found = findSectionById(series, body.sectionId);
      if (!found) {
        return NextResponse.json({ error: 'Không tìm thấy mục cần xem.' }, { status: 404 });
      }
      return NextResponse.json({
        sectionId: found.section.id,
        episodeCode: found.section.episodeCode,
        title: found.section.title,
        pageStart: found.section.pageStart,
        pageEnd: found.section.pageEnd,
        charCount: found.section.charCount,
        rawTextSlice: found.section.rawTextSlice,
      });
    }

    if (body.action === 'update-section' && body.sectionId) {
      const updated = await updateSectionInSeries(id, body.sectionId, {
        title: body.title,
        rawTextSlice: body.rawTextSlice,
      });
      return NextResponse.json({
        series: toClientSeries(updated),
        summary: toSeriesSummary(updated),
      });
    }

    if (body.action === 'delete-section' && body.sectionId) {
      const updated = await deleteSectionInSeries(id, body.sectionId);
      return NextResponse.json({
        series: toClientSeries(updated),
        summary: toSeriesSummary(updated),
      });
    }

    if (body.action === 'split' && body.sectionId) {
      const updated = await splitSectionInSeries(id, body.sectionId);
      return NextResponse.json({
        series: toClientSeries(updated),
        summary: toSeriesSummary(updated),
      });
    }

    if (body.action === 'merge' && Array.isArray(body.sectionIds)) {
      const updated = await mergeSectionsInSeries(id, body.sectionIds);
      return NextResponse.json({
        series: toClientSeries(updated),
        summary: toSeriesSummary(updated),
      });
    }

    if (body.action === 'match-prompt') {
      const series = await getTextbookSeriesById(id);
      if (!series) {
        return NextResponse.json({ error: 'Không tìm thấy chuỗi giáo trình.' }, { status: 404 });
      }
      const matched = matchSectionFromPrompt(series, body.prompt || '');
      return NextResponse.json({
        matchedSectionId: matched?.id ?? null,
        episodeCode: matched?.episodeCode ?? null,
        title: matched?.title ?? null,
        suggestedVideoTitle: matched?.suggestedVideoTitle ?? null,
      });
    }

    if (body.action === 'rename') {
      const series = await getTextbookSeriesById(id);
      if (!series) {
        return NextResponse.json({ error: 'Không tìm thấy chuỗi giáo trình.' }, { status: 404 });
      }
      const nextTitle = body.title?.trim() || series.title;
      const nextCode = body.shortCode?.trim().toUpperCase() || series.shortCode;
      const updated = await saveTextbookSeries({
        ...series,
        title: nextTitle,
        shortCode: nextCode,
        chapters: series.chapters.map((ch) => ({
          ...ch,
          sections: ch.sections.map((sec) => ({
            ...sec,
            suggestedVideoTitle: buildEpisodeVideoTitle({
              shortCode: nextCode,
              episodeCode: sec.episodeCode,
              sectionTitle: sec.title,
            }),
          })),
        })),
      });
      return NextResponse.json({
        series: toClientSeries(updated),
        summary: toSeriesSummary(updated),
      });
    }

    if (body.action === 'update-memory') {
      const series = await getTextbookSeriesById(id);
      if (!series) {
        return NextResponse.json({ error: 'Không tìm thấy chuỗi giáo trình.' }, { status: 404 });
      }
      const nextToneNote =
        typeof body.toneNote === 'string' ? body.toneNote.trim().slice(0, 400) : series.memory.toneNote;
      const nextSchemas = Array.isArray(body.runningSchemas)
        ? body.runningSchemas
            .map((s) => String(s).trim())
            .filter(Boolean)
            .slice(0, 12)
        : series.memory.runningSchemas;

      const updated = await saveTextbookSeries({
        ...series,
        memory: {
          ...series.memory,
          toneNote: nextToneNote,
          runningSchemas: nextSchemas,
        },
      });
      return NextResponse.json({
        series: toClientSeries(updated),
        summary: toSeriesSummary(updated),
      });
    }

    return NextResponse.json({ error: 'Hành động không hợp lệ.' }, { status: 400 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Lỗi cập nhật chuỗi giáo trình.';
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  await deleteTextbookSeries(id);
  return NextResponse.json({ ok: true });
}
