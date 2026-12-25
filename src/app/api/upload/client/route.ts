import { NextRequest, NextResponse } from 'next/server';
import { handleUpload, type HandleUploadBody } from '@vercel/blob/client';
import { getRequestAccount } from '@/lib/serverAuth';

const ALLOWED_CONTENT_TYPES = [
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/heic',
  'image/heif',
];

const MAX_CLIENT_UPLOAD_BYTES = 25 * 1024 * 1024; // 25 MB original photo limit

export async function POST(req: NextRequest) {
  const account = getRequestAccount(req);
  if (account && !account.canUploadDocs) {
    return NextResponse.json(
      { error: 'Documentation upload is locked on demo accounts.' },
      { status: 403 }
    );
  }
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return NextResponse.json(
      { error: 'Vercel Blob storage is not configured (missing BLOB_READ_WRITE_TOKEN).' },
      { status: 503 }
    );
  }

  let body: HandleUploadBody;
  try {
    body = (await req.json()) as HandleUploadBody;
  } catch {
    return NextResponse.json({ error: 'Invalid upload request.' }, { status: 400 });
  }

  try {
    const jsonResponse = await handleUpload({
      body,
      request: req,
      onBeforeGenerateToken: async (pathname) => {
        if (!pathname.startsWith('tournaments/')) {
          throw new Error('Invalid upload pathname');
        }
        return {
          allowedContentTypes: ALLOWED_CONTENT_TYPES,
          maximumSizeInBytes: MAX_CLIENT_UPLOAD_BYTES,
          addRandomSuffix: true,
        };
      },
      onUploadCompleted: async () => {
        // Upload completion tracked client-side directly into tournament.photos
      },
    });

    return NextResponse.json(jsonResponse);
  } catch (err) {
    console.error('Client Blob upload error:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Upload authorization failed' },
      { status: 400 }
    );
  }
}
