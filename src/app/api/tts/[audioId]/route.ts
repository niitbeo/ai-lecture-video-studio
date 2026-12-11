import { NextRequest, NextResponse } from 'next/server';
import { TTS_CACHE_DIR } from '@/server/tts-ffmpeg';
import { readAudioBufferStorage } from '@/server/cloud-storage';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ audioId: string }> },
) {
  const { audioId } = await context.params;
  if (!/^[a-f0-9]{10,40}$/i.test(audioId)) {
    return NextResponse.json({ error: 'Invalid audioId' }, { status: 400 });
  }
  const buf = await readAudioBufferStorage(TTS_CACHE_DIR, audioId);
  if (!buf) {
    return NextResponse.json({ error: 'Audio not found' }, { status: 404 });
  }
  return new NextResponse(new Uint8Array(buf), {
    status: 200,
    headers: {
      'Content-Type': 'audio/mpeg',
      'Content-Length': String(buf.byteLength),
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  });
}
