import { NextRequest, NextResponse } from 'next/server';
import { validatePublicHttpUrl } from '@/lib/security/ssrf';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const rawUrl = request.nextUrl.searchParams.get('url') || '';
  const validation = validatePublicHttpUrl(rawUrl);

  if (!validation.ok) {
    return NextResponse.json({ error: validation.error }, { status: 400 });
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);

    const response = await fetch(validation.url.toString(), {
      method: 'HEAD',
      redirect: 'manual',
      signal: controller.signal,
      headers: {
        'User-Agent': 'WebSecurityToolkit/2.0',
      },
    });

    clearTimeout(timer);

    const headerLines: string[] = [`HTTP/1.1 ${response.status} ${response.statusText}`];
    response.headers.forEach((value, key) => {
      headerLines.push(`${key}: ${value}`);
    });

    return NextResponse.json({
      url: validation.url.toString(),
      status: response.status,
      rawHeaders: headerLines.join('\n'),
    });
  } catch (err) {
    const message =
      err instanceof Error && err.name === 'AbortError'
        ? 'Target request timed out after 5 seconds.'
        : 'Unable to fetch headers from target URL.';
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
