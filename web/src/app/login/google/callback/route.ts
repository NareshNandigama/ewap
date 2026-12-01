import type { NextRequest } from 'next/server';

export function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams;
  const result = new URLSearchParams({
    google: '1',
    code: query.get('code') ?? '',
    state: query.get('state') ?? '',
  });

  // Keep the authorization code out of subsequent page requests and referrers.
  return new Response(null, {
    status: 303,
    headers: {
      Location: `/login#${result}`,
      'Cache-Control': 'no-store',
      'Referrer-Policy': 'no-referrer',
    },
  });
}
