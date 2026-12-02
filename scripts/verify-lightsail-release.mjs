import assert from 'node:assert/strict';

const origin = new URL(process.env.EWAP_PUBLIC_ORIGIN).origin;
const resume = await fetch('https://ewap.vercel.app/login', {
  redirect: 'manual',
  signal: AbortSignal.timeout(15000),
});
assert.equal(resume.status, 307);
assert.equal(resume.headers.get('location'), `${origin}/login`);

const checks = await Promise.all([
  fetch(`${origin}/login`, { signal: AbortSignal.timeout(15000) }),
  fetch(`${origin}/api/v1/health/ready`, { signal: AbortSignal.timeout(15000) }),
  fetch(`${origin}/api/v1/auth/demo`, {
    method: 'POST',
    signal: AbortSignal.timeout(15000),
  }),
]);
assert.ok(checks.every((response) => response.ok), 'Public demo checks failed');
const { accessToken } = await checks[2].json();
assert.ok(typeof accessToken === 'string' && accessToken.length > 0);
console.log('Verified résumé redirect, public login, API readiness, and demo authentication.');
