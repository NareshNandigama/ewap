import { pathToFileURL } from 'node:url';

export async function verifyRelease(publicOrigin, request = fetch) {
  const origin = new URL(publicOrigin).origin;
  if (!origin.startsWith('https://')) throw new Error('Expected an HTTPS origin');
  let accessToken;

  const checks = [
    ['Résumé redirect', 'https://ewap.vercel.app/login'],
    ['Public login', origin + '/login'],
    ['API readiness', origin + '/api/v1/health/ready'],
    ['Demo authentication', origin + '/api/v1/auth/demo', 'POST'],
  ];
  const results = await Promise.all(checks.map(async ([name, url, method = 'GET']) => {
    try {
      const response = await request(url, {
        method, redirect: 'manual', signal: AbortSignal.timeout(15000),
      });
      if (name === 'Résumé redirect') {
        if (response.status !== 307 || response.headers.get('location') !== origin + '/login')
          return name + ': unexpected destination or status ' + response.status;
      } else if (!response.ok) {
        return name + ': HTTP ' + response.status;
      } else if (method === 'POST') {
        const body = await response.json();
        if (typeof body.accessToken !== 'string' || !body.accessToken.trim())
          return name + ': missing access token';
        accessToken = body.accessToken;
      }
    } catch (error) {
      return name + ': ' + (error.cause?.code ?? error.name);
    }
  }));
  if (accessToken) {
    const protectedChecks = [
      ['Demo workflows', origin + '/api/v1/workflows'],
      ['Demo workflow runs', origin + '/api/v1/workflow-runs'],
    ];
    results.push(...await Promise.all(protectedChecks.map(async ([name, url]) => {
      try {
        const response = await request(url, {
          headers: { Authorization: `Bearer ${accessToken}` },
          redirect: 'manual',
          signal: AbortSignal.timeout(15000),
        });
        if (!response.ok) return name + ': HTTP ' + response.status;
        const items = await response.json();
        if (!Array.isArray(items) || items.length === 0)
          return name + ': expected non-empty array';
      } catch (error) {
        return name + ': ' + (error.cause?.code ?? error.name);
      }
    })));
  }
  const failures = results.filter(Boolean);
  if (failures.length) throw new Error(failures.join('\n'));
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  await verifyRelease(process.env.EWAP_PUBLIC_ORIGIN);
  console.log('Verified résumé redirect, public login, API readiness, and authenticated demo data.');
}
