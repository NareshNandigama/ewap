import test from 'node:test';
import assert from 'node:assert/strict';
import { verifyRelease } from './verify-lightsail-release.mjs';

const origin = 'https://demo.example';
function healthy(url, options) {
  assert.equal(options.redirect, 'manual');
  if (url === 'https://ewap.vercel.app/login') return Response.redirect(origin + '/login', 307);
  if (url === origin + '/api/v1/auth/demo') {
    assert.equal(options.method, 'POST');
    return Response.json({ accessToken: 'test' });
  }
  if (url === origin + '/api/v1/workflows' || url === origin + '/api/v1/workflow-runs') {
    assert.equal(options.headers.Authorization, 'Bearer test');
    return Response.json([{ id: 'demo-record' }]);
  }
  return new Response();
}

test('accepts a healthy release', () => verifyRelease(origin, healthy));

test('reports all failures even when Vercel is unreachable', async () => {
  await assert.rejects(verifyRelease(origin, (url, options) => {
    if (url.includes('vercel.app')) throw new TypeError();
    if (options.method === 'POST') return Response.json({ accessToken: ' ' });
    return new Response(null, { status: url.endsWith('/login') ? 302 : 503 });
  }), /Résumé redirect: TypeError\nPublic login: HTTP 302\nAPI readiness: HTTP 503\nDemo authentication: missing access token/);
});

test('rejects an incorrect redirect destination', async () => {
  await assert.rejects(verifyRelease(origin, (url, options) =>
    url.includes('vercel.app') ? Response.redirect(origin + '/wrong', 307) : healthy(url, options)
  ), /unexpected destination/);
});

test('rejects missing or inaccessible demo data', async () => {
  await assert.rejects(verifyRelease(origin, async (url, options) => {
    if (url === origin + '/api/v1/workflows') return Response.json([]);
    if (url === origin + '/api/v1/workflow-runs') return new Response(null, { status: 403 });
    return healthy(url, options);
  }), /Demo workflows: expected non-empty array\nDemo workflow runs: HTTP 403/);
});
