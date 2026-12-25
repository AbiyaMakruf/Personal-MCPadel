import { NextRequest, NextResponse } from 'next/server';
import { del, put } from '@vercel/blob';
import { getRequestAccount } from '@/lib/serverAuth';

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
]);

const MAX_FILE_BYTES = 4 * 1024 * 1024; // 4 MB

function getExtensionFromMime(mime: string): string {
  if (mime === 'image/png') return 'png';
  if (mime === 'image/webp') return 'webp';
  if (mime === 'image/gif') return 'gif';
  return 'jpg';
}

export async function POST(req: NextRequest) {
  const account = getRequestAccount(req);
  if (account && !account.canUploadDocs) {
    return NextResponse.json(
      { error: 'Documentation upload is locked on demo accounts.' },
      { status: 403 }
    );
  }
  let isId = false;
  try {
    if (!process.env.BLOB_READ_WRITE_TOKEN) {
      return NextResponse.json(
        { error: 'Vercel Blob storage is not configured (missing BLOB_READ_WRITE_TOKEN).' },
        { status: 503 }
      );
    }

    const formData = await req.formData();
    isId = formData.get('lang') === 'id';
    const file = formData.get('file');
    const rawTournamentId = String(formData.get('tournamentId') || 'general');
    const safeTournamentId =
      rawTournamentId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48) || 'general';

    if (!(file instanceof Blob)) {
      return NextResponse.json(
        {
          error: isId ? 'File gambar tidak ditemukan.' : 'Image file is missing.',
        },
        { status: 400 }
      );
    }

    const contentType = file.type || 'image/jpeg';
    if (!ALLOWED_MIME_TYPES.has(contentType)) {
      return NextResponse.json(
        {
          error: isId
            ? 'Format gambar harus JPEG, PNG, WebP, atau GIF.'
            : 'Image must be JPEG, PNG, WebP, or GIF.',
        },
        { status: 400 }
      );
    }

    if (file.size > MAX_FILE_BYTES) {
      return NextResponse.json(
        {
          error: isId
            ? 'Ukuran foto melebihi batas maksimal 4 MB.'
            : 'Photo exceeds the 4 MB maximum size limit.',
        },
        { status: 413 }
      );
    }

    const ext = getExtensionFromMime(contentType);
    const rand = Math.random().toString(36).slice(2, 8);
    const pathname = `tournaments/${safeTournamentId}/${Date.now()}-${rand}.${ext}`;

    const blob = await put(pathname, file, {
      access: 'public',
      contentType,
    });

    return NextResponse.json({ url: blob.url });
  } catch (err) {
    console.error('Vercel Blob upload error:', err);
    return NextResponse.json(
      {
        error: isId ? 'Gagal mengunggah foto ke Vercel Blob.' : 'Failed to upload photo to Vercel Blob.',
      },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    if (!process.env.BLOB_READ_WRITE_TOKEN) {
      return NextResponse.json({ ok: true });
    }
    const body = await req.json();
    const url = String(body?.url || '').trim();
    if (!url || !url.includes('.blob.vercel-storage.com/')) {
      return NextResponse.json({ error: 'Invalid Vercel Blob URL.' }, { status: 400 });
    }
    await del(url);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('Vercel Blob delete error:', err);
    return NextResponse.json({ error: 'Failed to delete blob.' }, { status: 500 });
  }
}
