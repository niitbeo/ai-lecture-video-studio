import { NextResponse } from 'next/server';
import fs from 'node:fs/promises';
import path from 'node:path';

export const runtime = 'nodejs';

/**
 * Serves official MakeMeAHanzi stroke-order JSON for any of the 9,500+ Chinese characters
 * 100% offline from local node_modules/hanzi-writer-data (zero external CDN required!).
 */
export async function GET(
  _req: Request,
  context: { params: Promise<{ char: string }> },
) {
  const { char } = await context.params;
  const decoded = decodeURIComponent(char || '').trim();
  const single = Array.from(decoded)[0];
  if (!single || /[/\\.]/.test(single)) {
    return NextResponse.json({ error: 'Invalid character' }, { status: 400 });
  }

  const filePath = path.join(
    process.cwd(),
    'node_modules',
    'hanzi-writer-data',
    `${single}.json`,
  );

  try {
    const raw = await fs.readFile(filePath, 'utf8');
    return new NextResponse(raw, {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'public, max-age=31536000, immutable',
        'Access-Control-Allow-Origin': '*',
      },
    });
  } catch {
    return NextResponse.json({ error: 'Character stroke data not found' }, { status: 404 });
  }
}
