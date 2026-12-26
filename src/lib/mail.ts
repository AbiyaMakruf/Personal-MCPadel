export interface MailPayload {
  to: string;
  toName?: string;
  subject: string;
  html: string;
  text: string;
}

export function isMailtrapConfigured(): boolean {
  return Boolean(process.env.MAILTRAP_API_TOKEN);
}

/**
 * Send transactional email via Mailtrap Email Sending API.
 * Gracefully returns { configured: false, sent: false } until MAILTRAP_API_TOKEN is set.
 */
export async function sendMailtrapEmail(
  payload: MailPayload
): Promise<{ configured: boolean; sent: boolean; error?: string }> {
  const token = process.env.MAILTRAP_API_TOKEN;
  if (!token) {
    return { configured: false, sent: false };
  }

  const fromEmail = process.env.MAIL_FROM || 'noreply@mcpadel.my.id';
  const fromName = process.env.MAIL_FROM_NAME || 'MC Padel Community';

  try {
    const res = await fetch('https://send.api.mailtrap.io/api/send', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: { email: fromEmail, name: fromName },
        to: [{ email: payload.to, ...(payload.toName ? { name: payload.toName } : {}) }],
        subject: payload.subject,
        html: payload.html,
        text: payload.text,
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      return { configured: true, sent: false, error: errText || `HTTP ${res.status}` };
    }
    return { configured: true, sent: true };
  } catch (err) {
    return {
      configured: true,
      sent: false,
      error: err instanceof Error ? err.message : 'Mailtrap request failed',
    };
  }
}
