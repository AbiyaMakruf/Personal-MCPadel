import { createHash, randomBytes } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import {
  dbCreatePasswordResetToken,
  dbFindUserByLogin,
  isDbConfigured,
} from '@/lib/db';
import { isMailtrapConfigured, sendMailtrapEmail } from '@/lib/mail';

export async function POST(req: NextRequest) {
  if (!isDbConfigured()) {
    return NextResponse.json({ ok: false, error: 'Database not configured.' }, { status: 503 });
  }
  let body: { email?: string } | null = null;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid JSON' }, { status: 400 });
  }

  const email = String(body?.email || '').trim().toLowerCase();
  if (!email) {
    return NextResponse.json({ ok: false, error: 'Email is required.' }, { status: 400 });
  }

  try {
    const user = await dbFindUserByLogin(email);
    // Always return ok=true so account existence is never leaked
    if (!user) {
      return NextResponse.json({ ok: true, mailConfigured: isMailtrapConfigured() });
    }

    const rawToken = randomBytes(32).toString('hex');
    const tokenHash = createHash('sha256').update(rawToken).digest('hex');
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString(); // 1 hour

    await dbCreatePasswordResetToken(user.id, tokenHash, expiresAt);

    const origin = req.nextUrl.origin || 'https://mcpadel.my.id';
    const resetUrl = `${origin}/reset-password?token=${rawToken}`;

    const mailRes = await sendMailtrapEmail({
      to: user.email,
      toName: user.name,
      subject: 'Reset Your MC Padel Password',
      text: `Hi ${user.name},\n\nReset your password using this link (valid for 1 hour):\n${resetUrl}\n\nIf you did not request this, you can safely ignore this email.`,
      html: `<p>Hi <strong>${user.name}</strong>,</p><p>Click the button below to reset your MC Padel password (valid for 1 hour):</p><p><a href="${resetUrl}" style="display:inline-block;padding:10px 20px;background:#6B1D26;color:#F7F2E7;border-radius:10px;text-decoration:none;font-weight:bold;">Reset Password</a></p><p>Or copy this link: ${resetUrl}</p>`,
    });

    return NextResponse.json({
      ok: true,
      mailConfigured: mailRes.configured,
      sent: mailRes.sent,
    });
  } catch (err) {
    console.error('POST /api/auth/forgot-password error:', err);
    return NextResponse.json({ ok: false, error: 'Failed to process request.' }, { status: 500 });
  }
}
