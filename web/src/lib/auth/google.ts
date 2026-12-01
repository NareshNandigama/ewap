import { API_BASE_URL } from '@/lib/constants';

const loginKey = 'ewap.google.oauth';

function base64Url(bytes: Uint8Array) {
  return btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '');
}

export function loginDestination(path: string | null) {
  return path?.startsWith('/') &&
    !path.startsWith('//') &&
    !/[\\\u0000-\u001f\u007f]/.test(path)
    ? path
    : '/';
}

export async function startGoogleLogin(destination: string) {
  const random = () => base64Url(crypto.getRandomValues(new Uint8Array(32)));
  const state = random();
  const verifier = random();
  const nonce = random();
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(verifier),
  );
  const response = await fetch(`${API_BASE_URL}/auth/google/start`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      state,
      nonce,
      challenge: base64Url(new Uint8Array(digest)),
    }),
  });
  if (!response.ok) throw new Error('Google sign-in is unavailable');
  const { url } = (await response.json()) as { url: string };
  if (new URL(url).origin !== 'https://accounts.google.com') {
    throw new Error('Google sign-in is unavailable');
  }
  sessionStorage.setItem(
    loginKey,
    JSON.stringify({ state, verifier, nonce, destination }),
  );
  window.location.assign(url);
}

export async function finishGoogleLogin(result: URLSearchParams) {
  const raw = sessionStorage.getItem(loginKey);
  const transaction = raw
    ? (JSON.parse(raw) as {
        state: string;
        verifier: string;
        nonce: string;
        destination: string;
      })
    : null;
  if (!transaction || transaction.state !== result.get('state')) {
    throw new Error('Google sign-in expired. Please try again.');
  }
  sessionStorage.removeItem(loginKey);
  const code = result.get('code');
  if (!code) throw new Error('Google sign-in was canceled');

  const response = await fetch(`${API_BASE_URL}/auth/google/exchange`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      code,
      verifier: transaction.verifier,
      nonce: transaction.nonce,
    }),
  });
  if (response.status === 409) {
    throw new Error(
      'An EWAP account already uses this email. Sign in with your password.',
    );
  }
  if (!response.ok)
    throw new Error('Unable to sign in with Google. Please try again.');
  const { accessToken } = (await response.json()) as { accessToken: string };
  return {
    accessToken,
    destination: loginDestination(transaction.destination),
  };
}
