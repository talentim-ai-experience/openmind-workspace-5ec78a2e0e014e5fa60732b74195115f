import { boundedInteger } from '../config';
import { createHash, randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { resolveRuntimeSecret } from '@openmind/shared/runtime-security';
import { SignJWT, jwtVerify } from 'jose';
import type { User } from './types';

import type { JwtAccessTokenPayload } from './types';

const DEFAULT_ACCESS_TOKEN_TTL_MINUTES = 15;
const DEFAULT_REFRESH_TOKEN_TTL_DAYS = 30;

@Injectable()
export class TokenService {
  private readonly secret = new TextEncoder().encode(
    resolveRuntimeSecret({
      envNames: ['AUTH_JWT_SECRET'],
      localDefault: 'openmind-local-auth-secret-change-me',
    }),
  );

  async createAccessToken(user: User): Promise<string> {
    const payload: JwtAccessTokenPayload = { sub: user.id, email: user.email };
    return new SignJWT(payload)
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(user.id)
      .setIssuedAt()
      .setExpirationTime(`${this.getAccessTokenTtlMinutes()}m`)
      .setIssuer('openmind-auth-service')
      .setAudience('openmind')
      .sign(this.secret);
  }

  async verifyAccessToken(token: string): Promise<JwtAccessTokenPayload> {
    const { payload } = await jwtVerify(token, this.secret, {
      algorithms: ['HS256'],
      issuer: 'openmind-auth-service',
      audience: 'openmind',
    });

    if (typeof payload.sub !== 'string' || typeof payload.email !== 'string')
      throw new Error('Invalid token claims.');
    return { sub: payload.sub, email: payload.email };
  }

  generateRefreshToken(): string {
    return randomBytes(48).toString('base64url');
  }

  hashRefreshToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  getRefreshTokenExpiryDate(): Date {
    const date = new Date();
    date.setDate(date.getDate() + this.getRefreshTokenTtlDays());
    return date;
  }

  getAccessTokenExpiryDate(): Date {
    const date = new Date();
    date.setMinutes(date.getMinutes() + this.getAccessTokenTtlMinutes());
    return date;
  }

  getRefreshTokenMaxAgeMs(): number {
    return this.getRefreshTokenTtlDays() * 24 * 60 * 60 * 1000;
  }

  private getAccessTokenTtlMinutes() {
    return boundedInteger(
      'AUTH_ACCESS_TOKEN_TTL_MINUTES',
      DEFAULT_ACCESS_TOKEN_TTL_MINUTES,
      1,
      60,
    );
  }
  private getRefreshTokenTtlDays() {
    return boundedInteger(
      'AUTH_REFRESH_TOKEN_TTL_DAYS',
      DEFAULT_REFRESH_TOKEN_TTL_DAYS,
      1,
      30,
    );
  }
}
