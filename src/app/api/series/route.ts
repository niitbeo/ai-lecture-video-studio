import { NextRequest, NextResponse } from 'next/server';
import { ingestUploadedFile } from '@/server/document-ingestor';
import {
  appendAssetsToSeries,
  createSeriesFromAssets,
  listTextbookSeries,
  toClientSeries,
  toSeriesSummary,
} from '@/server/series-repository';
import type { IngestedAsset } from '@/core/video-dsl';
import { parseTextbookOutline } from '@/core/textbook-outline-parser';

/**
 * GET /api/series
 * Returns all persisted TextbookSeries (slim client payloads + dropdown summaries).
 */
export async function GET() {
  const list = await listTextbookSeries();
  return NextResponse.json({
    summaries: list.map(toSeriesSummary),
    series: list.map(toClientSeries),
  });
}

/**
 * POST /api/series
 * Accepts either:
 * - multipart/form-data (`files` or `file`, optional `seriesId` to append chapters, optional `title`, `shortCode`, `domain`, `autoOnly` = '1' to only create series if multi-chapter)
 * - application/json (`assets[]`, optional `seriesId`, `title`, `shortCode`, `domain`)
 */
export async function POST(req: NextRequest) {
  try {
    const contentType = req.headers.get('content-type') || '';

    let allAssets: IngestedAsset[] = [];
    let targetSeriesId = '';
    let title = '';
    let shortCode = '';
    let domain = 'auto';
    let autoOnly = false;
    let outlineMode: 'auto' | 'ai' | 'offline' = 'auto';

    if (contentType.includes('multipart/form-data')) {
      const formData = await req.formData();
      const rawFiles = [
        ...formData.getAll('files'),
        ...formData.getAll('file'),
      ].filter((f): f is File => f instanceof File && f.size > 0);

      if (rawFiles.length === 0) {
        return NextResponse.json({ error: 'Chưa nhận được tệp tài liệu.' }, { status: 400 });
      }

      targetSeriesId = String(formData.get('seriesId') || '').trim();
      title = String(formData.get('title') || '').trim();
      shortCode = String(formData.get('shortCode') || '').trim();
      domain = String(formData.get('domain') || 'auto').trim();
      autoOnly = String(formData.get('autoOnly') || '') === '1';
      const rawMode = String(formData.get('outlineMode') || 'auto').trim();
      if (rawMode === 'ai' || rawMode === 'offline' || rawMode === 'auto') {
        outlineMode = rawMode;
      }

      for (const f of rawFiles) {
        const buffer = Buffer.from(await f.arrayBuffer());
        const ingested = await ingestUploadedFile({
          name: f.name,
          mimeType: f.type || '',
          buffer,
        });
        allAssets.push(...ingested);
      }
    } else {
      const body = (await req.json().catch(() => ({}))) as {
        assets?: IngestedAsset[];
        seriesId?: string;
        title?: string;
        shortCode?: string;
        domain?: string;
        autoOnly?: boolean;
        outlineMode?: 'auto' | 'ai' | 'offline';
      };
      allAssets = Array.isArray(body.assets) ? body.assets : [];
      targetSeriesId = (body.seriesId || '').trim();
      title = (body.title || '').trim();
      shortCode = (body.shortCode || '').trim();
      domain = (body.domain || 'auto').trim();
      autoOnly = Boolean(body.autoOnly);
      if (body.outlineMode === 'ai' || body.outlineMode === 'offline' || body.outlineMode === 'auto') {
        outlineMode = body.outlineMode;
      }
    }

    const docAssets = allAssets.filter((a) => a.extractedText && a.extractedText.trim().length > 0);
    if (docAssets.length === 0) {
      return NextResponse.json(
        {
          createdSeries: false,
          assets: allAssets,
          reason: 'no_text_doc',
        },
        { status: 200 },
      );
    }

    // If autoOnly=true (e.g. normal file attach button on Home Hub), only auto-promote to a
    // TextbookSeries when the uploaded file is genuinely multi-chapter / long textbook!
    if (autoOnly && !targetSeriesId) {
      const preview = parseTextbookOutline({
        sourceFileId: docAssets[0].id,
        sourceFileName: docAssets[0].name,
        extractedText: docAssets[0].extractedText || '',
      });
      if (!preview.isMultiChapter) {
        return NextResponse.json({
          createdSeries: false,
          isMultiChapter: false,
          assets: allAssets,
        });
      }
    }

    const saved = targetSeriesId
      ? await appendAssetsToSeries(targetSeriesId, allAssets, outlineMode)
      : await createSeriesFromAssets({
          assets: allAssets,
          title: title || undefined,
          shortCode: shortCode || undefined,
          domain,
          outlineMode,
        });

    return NextResponse.json({
      createdSeries: true,
      isMultiChapter: true,
      series: toClientSeries(saved),
      summary: toSeriesSummary(saved),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Lỗi bóc tách giáo trình.';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
