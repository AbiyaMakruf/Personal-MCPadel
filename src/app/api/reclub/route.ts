import { NextRequest, NextResponse } from 'next/server';

function extractReclubUrl(input: string): string | null {
  const match = input.match(/https?:\/\/(?:www\.)?reclub\.co\/[^\s]+/i);
  return match ? match[0].replace(/[),.!?]+$/, '') : null;
}

export async function POST(req: NextRequest) {
  let isId = false;
  try {
    const body = await req.json();
    isId = body?.lang === 'id';
    const rawInput = String(body?.input || '').trim();
    const url = extractReclubUrl(rawInput);

    if (!url) {
      return NextResponse.json(
        {
          error: isId
            ? 'Tidak ditemukan link Reclub (https://reclub.co/...) pada teks yang ditempel.'
            : 'No Reclub link (https://reclub.co/...) found in the pasted text.',
        },
        { status: 400 }
      );
    }

    const res = await fetch(url, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml',
      },
      cache: 'no-store',
    });

    if (!res.ok) {
      return NextResponse.json(
        {
          error: isId
            ? `Gagal mengakses halaman Reclub (HTTP ${res.status}).`
            : `Failed to access the Reclub page (HTTP ${res.status}).`,
        },
        { status: 502 }
      );
    }

    const html = await res.text();
    const match = html.match(/<script[^>]*id="__NUXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
    if (!match) {
      return NextResponse.json(
        {
          error: isId
            ? 'Struktur data Reclub tidak ditemukan pada halaman ini.'
            : 'Reclub data structure was not found on this page.',
        },
        { status: 422 }
      );
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const arr = JSON.parse(match[1]) as any[];
    const deref = (v: unknown) => (typeof v === 'number' && v >= 0 && v < arr.length ? arr[v] : v);

    const root = arr.find(
      (x) => x && typeof x === 'object' && !Array.isArray(x) && 'usersMap' in x && 'meet' in x
    );

    if (!root) {
      return NextResponse.json(
        {
          error: isId
            ? 'Data peserta meet Reclub tidak ditemukan.'
            : 'Reclub meet participant data was not found.',
        },
        { status: 422 }
      );
    }

    const usersMapRaw = deref(root.usersMap) || {};
    const meetRef = deref(root.meet);
    const meet = Array.isArray(meetRef) ? deref(meetRef[1]) : meetRef;
    const title = typeof deref(meet?.name) === 'string' ? String(deref(meet.name)) : 'MC Padel Session';

    const participantsRef = deref(meet?.participants);
    const participantIndices: number[] = Array.isArray(participantsRef)
      ? Array.isArray(participantsRef[1])
        ? participantsRef[1]
        : (deref(participantsRef[1]) as number[]) || []
      : [];

    const confirmed: string[] = [];
    const waitlist: string[] = [];
    const others: string[] = [];

    for (const idx of participantIndices) {
      const p = deref(idx);
      if (!p || typeof p !== 'object') continue;
      const status = Number(deref(p.status));
      const refId = deref(p.referenceId);
      const ext = deref(p.externalReference);

      let displayName = '';
      if (ext && typeof ext === 'object' && 'name' in ext) {
        displayName = String(deref((ext as { name: unknown }).name) || '').trim();
      } else if (typeof ext === 'string') {
        displayName = ext.trim();
      }

      if (!displayName && refId !== undefined && refId !== null) {
        const userIdx = usersMapRaw[String(refId)];
        const u = userIdx !== undefined ? deref(userIdx) : null;
        if (u && typeof u === 'object') {
          const fn = String(deref(u.firstName) || '').trim();
          const ln = String(deref(u.lastName) || '').trim();
          const nm = String(deref(u.name) || deref(u.displayName) || '').trim();
          const un = String(deref(u.username) || '').trim();
          displayName = fn || nm || `${fn} ${ln}`.trim() || un;
        }
      }

      if (!displayName) continue;

      // In Reclub meet data: status 1 = Confirmed, status 2 = Waitlisted, status 3 = Requested/Interested
      if (status === 1) {
        if (!confirmed.includes(displayName)) confirmed.push(displayName);
      } else if (status === 2) {
        if (!waitlist.includes(displayName)) waitlist.push(displayName);
      } else {
        if (!others.includes(displayName)) others.push(displayName);
      }
    }

    return NextResponse.json({
      title,
      url,
      confirmed,
      waitlist,
      others,
    });
  } catch (err) {
    console.error('Reclub import error:', err);
    return NextResponse.json(
      {
        error: isId
          ? 'Terjadi kesalahan saat membaca link Reclub.'
          : 'An error occurred while reading the Reclub link.',
      },
      { status: 500 }
    );
  }
}
