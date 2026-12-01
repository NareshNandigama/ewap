import {
  ConflictException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';

import { Prisma } from '../generated/prisma/index.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuthService } from './auth.service.js';
import type {
  GoogleOAuthExchangeDto,
  GoogleOAuthStartDto,
} from './dto/google-oauth.dto.js';

@Injectable()
export class GoogleOAuthService {
  constructor(
    private readonly config: ConfigService,
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
    private readonly auth: AuthService,
  ) {}

  get enabled() {
    return Boolean(
      this.config.get('GOOGLE_OAUTH_CLIENT_ID') &&
      this.config.get('GOOGLE_OAUTH_CLIENT_SECRET'),
    );
  }

  private credentials() {
    if (!this.enabled)
      throw new NotFoundException('Google sign-in is disabled');
    return {
      client_id: this.config.getOrThrow<string>('GOOGLE_OAUTH_CLIENT_ID'),
      redirect_uri: new URL(
        '/login/google/callback',
        this.config.getOrThrow<string>('FRONTEND_URL'),
      ).href,
    };
  }

  start({ state, challenge, nonce }: GoogleOAuthStartDto) {
    const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    url.search = new URLSearchParams({
      ...this.credentials(),
      response_type: 'code',
      scope: 'openid email profile',
      state,
      nonce,
      code_challenge: challenge,
      code_challenge_method: 'S256',
    }).toString();
    return { url: url.href };
  }

  async exchange({ code, verifier, nonce }: GoogleOAuthExchangeDto) {
    const credentials = this.credentials();
    const response = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(10000),
      body: new URLSearchParams({
        ...credentials,
        client_secret: this.config.getOrThrow<string>(
          'GOOGLE_OAUTH_CLIENT_SECRET',
        ),
        grant_type: 'authorization_code',
        code,
        code_verifier: verifier,
      }),
    }).catch(() => {
      throw new ServiceUnavailableException('Google sign-in is unavailable');
    });
    if (!response.ok) {
      if (response.status === 400) {
        throw new UnauthorizedException(
          'Google authorization could not be verified',
        );
      }
      throw new ServiceUnavailableException('Google sign-in is unavailable');
    }

    // Google permits relying on TLS for an ID token received directly from
    // its token endpoint. The browser can submit only an authorization code.
    const tokens: { id_token?: unknown } = await response.json();
    const claims: Record<string, unknown> | null =
      typeof tokens.id_token === 'string'
        ? this.jwt.decode(tokens.id_token)
        : null;
    if (
      !claims ||
      (claims.iss !== 'https://accounts.google.com' &&
        claims.iss !== 'accounts.google.com') ||
      claims.aud !== credentials.client_id ||
      (claims.azp !== undefined && claims.azp !== credentials.client_id) ||
      typeof claims.exp !== 'number' ||
      claims.exp <= Date.now() / 1000 ||
      claims.nonce !== nonce ||
      typeof claims.sub !== 'string' ||
      !claims.sub ||
      claims.sub.length > 255 ||
      typeof claims.email !== 'string' ||
      !claims.email ||
      claims.email.length > 254 ||
      claims.email_verified !== true
    ) {
      throw new UnauthorizedException('Google identity could not be verified');
    }

    const googleSubject = claims.sub;
    const existing = await this.prisma.user.findUnique({
      where: { googleSubject },
    });
    if (existing) return this.auth.createAccessToken(existing);

    const email = claims.email.trim().toLowerCase();
    const conflict = new ConflictException(
      'An EWAP account already uses this email. Sign in with your password.',
    );
    if (
      await this.prisma.user.findFirst({
        where: { email: { equals: email, mode: 'insensitive' } },
        select: { id: true },
      })
    ) {
      throw conflict;
    }
    const name =
      (typeof claims.name === 'string'
        ? claims.name.trim().slice(0, 100)
        : '') || 'Google user';
    try {
      const user = await this.prisma.user.create({
        data: {
          googleSubject,
          email,
          name,
          passwordHash: 'disabled',
          role: 'ADMIN',
          organization: { create: { name: `${name}'s workspace` } },
        },
      });
      return this.auth.createAccessToken(user);
    } catch (error) {
      if (
        !(error instanceof Prisma.PrismaClientKnownRequestError) ||
        error.code !== 'P2002'
      ) {
        throw error;
      }
      const concurrentUser = await this.prisma.user.findUnique({
        where: { googleSubject },
      });
      if (concurrentUser) return this.auth.createAccessToken(concurrentUser);
      throw conflict;
    }
  }
}
