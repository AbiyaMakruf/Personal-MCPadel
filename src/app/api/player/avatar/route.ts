import { NextRequest, NextResponse } from 'next/server';
import { put } from '@vercel/blob';
import { dbUpdateUserProfile, isDbConfigured } from '@/lib/db';
import { getRequestAccountAsync } from '@/lib/serverAuth';

const ALLOWED_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
const MAX_AVATAR_BYTES = 2 * 1024 * 1024; // 2 MB

export async function POST(req: NextRequest) {
  const account = await getRequestAccountAsync(req);
  if (!account || account.role !== 'player' || !account.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return NextResponse.json(
      { error: 'Photo storage is not configured on this server.' },
      { status: 503 }
    );
  }
  if (!isDbConfigured()) {
    return NextResponse.json({ error: 'Database not configured' }, { status: 503 });
  }

  try {
    const formData = await req.formData();
    const file = formData.get('file');
    if (!(file instanceof Blob)) {
      return NextResponse.json({ error: 'Image file is missing.' }, { status: 400 });
    }
    const contentType = file.type || 'image/jpeg';
    if (!ALLOWED_TYPES.has(contentType)) {
      return NextResponse.json(
        { error: 'Avatar must be JPEG, PNG, or WebP.' },
        { status: 400 }
      );
    }
    if (file.size > MAX_AVATAR_BYTES) {
      return NextResponse.json(
        { error: 'Avatar exceeds maximum size of 2 MB.' },
        { status: 413 }
      );
    }

    const ext = contentType === 'image/png' ? 'png' : contentType === 'image/webp' ? 'webp' : 'jpg';
    const pathname = `avatars/${account.id}/${Date.now()}.${ext}`;
    const blob = await put(pathname, file, {
      access: 'public',
      contentType,
    });

    await dbUpdateUserProfile(account.id, { avatarUrl: blob.url });
    return NextResponse.json({ ok: true, avatarUrl: blob.url });
  } catch (err) {
    console.error('POST /api/player/avatar error:', err);
    return NextResponse.json({ error: 'Failed to upload avatar.' }, { status: 500 });
  }
}
