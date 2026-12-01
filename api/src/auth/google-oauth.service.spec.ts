import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { GoogleOAuthService } from './google-oauth.service.js';

const clientId = 'test-client';
const nonce = 'test-nonce';
const googleSubject = 'google-account-123';
const user = { id: 'user-123', organizationId: 'workspace-123' };

function setup() {
  const prisma = {
    user: {
      findUnique: vi.fn().mockResolvedValue(null),
      findFirst: vi.fn().mockResolvedValue(null),
      create: vi.fn().mockResolvedValue(user),
    },
  };
  const auth = {
    createAccessToken: vi.fn().mockResolvedValue({ accessToken: 'ewap-token' }),
  };
  const jwt = new JwtService({ secret: 'synthetic-test-secret' });
  const service = new GoogleOAuthService(
    new ConfigService({
      GOOGLE_OAUTH_CLIENT_ID: clientId,
      GOOGLE_OAUTH_CLIENT_SECRET: 'test-secret',
      FRONTEND_URL: 'https://ewap.example.test',
    }),
    jwt,
    prisma as never,
    auth as never,
  );

  function mockGoogle(claims = {}) {
    const idToken = jwt.sign({
      iss: 'https://accounts.google.com',
      aud: clientId,
      exp: Math.floor(Date.now() / 1000) + 120,
      sub: googleSubject,
      nonce,
      email: 'User@example.test',
      email_verified: true,
      ...claims,
    });
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(Response.json({ id_token: idToken })),
    );
  }

  return { prisma, auth, service, mockGoogle };
}

const exchange = { code: 'one-time-code', verifier: 'pkce-verifier', nonce };

afterEach(() => vi.unstubAllGlobals());

describe('GoogleOAuthService', () => {
  it('binds the authorization request to the configured callback and PKCE challenge', () => {
    const { service } = setup();
    const url = new URL(
      service.start({ state: 'state', challenge: 'challenge', nonce }).url,
    );
    expect(url.origin).toBe('https://accounts.google.com');
    expect(Object.fromEntries(url.searchParams)).toMatchObject({
      redirect_uri: 'https://ewap.example.test/login/google/callback',
      response_type: 'code',
      state: 'state',
      nonce,
      code_challenge: 'challenge',
      code_challenge_method: 'S256',
    });
    expect(url.searchParams.has('client_secret')).toBe(false);
  });

  it.each([{ nonce: 'wrong' }, { aud: 'wrong' }, { email_verified: false }])(
    'rejects invalid identity claims before accessing accounts (%o)',
    async (claims) => {
      const { service, mockGoogle, prisma } = setup();
      mockGoogle(claims);
      await expect(service.exchange(exchange)).rejects.toMatchObject({
        status: 401,
      });
      expect(prisma.user.findUnique).not.toHaveBeenCalled();
    },
  );

  it('uses the stable subject to find a returning user', async () => {
    const { service, mockGoogle, prisma, auth } = setup();
    mockGoogle({ email: 'changed@example.test' });
    prisma.user.findUnique.mockResolvedValue(user);
    await expect(service.exchange(exchange)).resolves.toEqual({
      accessToken: 'ewap-token',
    });
    expect(prisma.user.findUnique).toHaveBeenCalledWith({
      where: { googleSubject },
    });
    expect(prisma.user.create).not.toHaveBeenCalled();
    expect(auth.createAccessToken).toHaveBeenCalledWith(user);
  });

  it('does not attach Google to a password account with the same email', async () => {
    const { service, mockGoogle, prisma, auth } = setup();
    mockGoogle();
    prisma.user.findFirst.mockResolvedValue(user);
    await expect(service.exchange(exchange)).rejects.toMatchObject({
      status: 409,
    });
    expect(prisma.user.create).not.toHaveBeenCalled();
    expect(auth.createAccessToken).not.toHaveBeenCalled();
  });

  it('provisions a separate workspace for a new identity', async () => {
    const { service, mockGoogle, prisma } = setup();
    mockGoogle({ name: 'Sample User' });
    await expect(service.exchange(exchange)).resolves.toEqual({
      accessToken: 'ewap-token',
    });
    expect(prisma.user.create).toHaveBeenCalledWith({
      data: {
        googleSubject,
        email: 'user@example.test',
        name: 'Sample User',
        passwordHash: 'disabled',
        role: 'ADMIN',
        organization: { create: { name: "Sample User's workspace" } },
      },
    });
  });
});
