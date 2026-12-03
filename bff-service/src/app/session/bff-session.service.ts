import { boundedInteger } from '../../../../shared/src/lib/config';
import { createHash, randomBytes } from 'node:crypto';
import {
  HttpException,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Request, Response } from 'express';
import { DataSource, Repository } from 'typeorm';
import axios from 'axios';
import pRetry, { AbortError } from 'p-retry';
import { AuthServerClientService } from '../auth/auth-server-client.service';
import type { AuthServerSession } from '../auth/auth-server.types';
import { BffSessionEntity } from './entities/bff-session.entity';
import { SessionCryptoService } from './session-crypto.service';

type SessionUser = AuthServerSession['user'];

const ACCESS_TOKEN_REFRESH_BUFFER_MS = 30_000;

@Injectable()
export class BffSessionService {
  constructor(
    @InjectRepository(BffSessionEntity)
    private readonly sessionsRepository: Repository<BffSessionEntity>,
    private readonly dataSource: DataSource,
    private readonly authServerClient: AuthServerClientService,
    private readonly sessionCrypto: SessionCryptoService,
  ) {}

  generateOpaqueToken() {
    return randomBytes(48).toString('base64url');
  }

  async createBrowserSession(
    authSession: AuthServerSession,
    request: Request,
    response: Response,
  ) {
    const sessionToken = this.generateOpaqueToken();
    const session = this.sessionsRepository.create({
      sessionTokenHash: this.hashToken(sessionToken),
      userId: authSession.user.id,
      userSnapshot: authSession.user,
      accessTokenEncrypted: this.sessionCrypto.encrypt(authSession.accessToken),
      refreshTokenEncrypted: this.sessionCrypto.encrypt(
        authSession.refreshToken,
      ),
      accessTokenExpiresAt: new Date(authSession.accessTokenExpiresAt),
      refreshTokenExpiresAt: new Date(authSession.refreshTokenExpiresAt),
      userAgent: request.headers['user-agent']?.slice(0, 512) ?? null,
      ipAddress: request.ip?.slice(0, 128) ?? null,
      lastUsedAt: new Date(),
    });

    await this.sessionsRepository.save(session);
    this.setSessionCookie(response, sessionToken);
    return session;
  }

  async replaceBrowserSession(
    authSession: AuthServerSession,
    request: Request,
    response: Response,
  ) {
    const previousToken = readCookie(request, getSessionCookieName());
    if (previousToken) {
      await this.sessionsRepository.delete({
        sessionTokenHash: this.hashToken(previousToken),
      });
    }
    return this.createBrowserSession(authSession, request, response);
  }

  async getSessionForRequest(request: Request) {
    const sessionToken = this.readSessionToken(request);
    const session = await this.getPersistedSession(sessionToken);
    return {
      sessionId: session.id,
      user: this.getSessionUser(session),
    };
  }

  async getAccessTokenForRequest(request: Request) {
    const sessionToken = this.readSessionToken(request);
    const session = await this.getPersistedSession(sessionToken);

    if (this.isAccessTokenRefreshNeeded(session)) {
      return this.refreshExpiringSession(session.id, request);
    }

    session.lastUsedAt = new Date();
    await this.sessionsRepository.save(session);
    return this.sessionCrypto.decrypt(session.accessTokenEncrypted);
  }

  async destroySessionForRequest(request: Request) {
    const sessionToken = readCookie(request, getSessionCookieName());
    if (!sessionToken) {
      return;
    }

    const session = await this.sessionsRepository.findOne({
      where: { sessionTokenHash: this.hashToken(sessionToken) },
    });

    if (!session) {
      return;
    }

    try {
      await this.authServerClient.logout(
        this.sessionCrypto.decrypt(session.refreshTokenEncrypted),
      );
    } finally {
      await this.sessionsRepository.delete(session.id);
    }
  }

  setSessionCookie(response: Response, sessionToken: string) {
    response.cookie(getSessionCookieName(), sessionToken, {
      httpOnly: true,
      sameSite: 'strict',
      secure: isSecureCookieEnabled(),
      maxAge: getSessionCookieMaxAgeMs(),
      path: '/',
    });
  }

  clearSessionCookie(response: Response) {
    response.clearCookie(getSessionCookieName(), {
      httpOnly: true,
      sameSite: 'strict',
      secure: isSecureCookieEnabled(),
      path: '/',
    });
  }

  private async getPersistedSession(sessionToken: string) {
    const session = await this.sessionsRepository.findOne({
      where: { sessionTokenHash: this.hashToken(sessionToken) },
    });

    if (!session) {
      throw new UnauthorizedException('Session not found.');
    }

    if (session.refreshTokenExpiresAt <= new Date()) {
      await this.sessionsRepository.delete(session.id);
      throw new UnauthorizedException('Session expired.');
    }

    return session;
  }

  /**
   * Refresh tokens rotate on every use. Serializing the refresh through the
   * persisted browser-session row prevents concurrent requests from replaying
   * the same token and being mistaken for an account takeover attempt.
   */
  private async refreshExpiringSession(sessionId: string, request: Request) {
    const accessToken = await this.dataSource.transaction(async (manager) => {
      const sessionsRepository = manager.getRepository(BffSessionEntity);
      const session = await sessionsRepository
        .createQueryBuilder('session')
        .setLock('pessimistic_write')
        .where('session.id = :id', { id: sessionId })
        .getOne();

      if (!session) {
        return null;
      }

      if (session.refreshTokenExpiresAt <= new Date()) {
        await sessionsRepository.delete(session.id);
        return null;
      }

      const refreshedSession = this.isAccessTokenRefreshNeeded(session)
        ? await this.refreshSession(session, request, sessionsRepository)
        : session;
      if (!refreshedSession) {
        return null;
      }

      refreshedSession.lastUsedAt = new Date();
      await sessionsRepository.save(refreshedSession);
      return this.sessionCrypto.decrypt(refreshedSession.accessTokenEncrypted);
    });

    if (!accessToken) {
      throw new UnauthorizedException('Session could not be refreshed.');
    }

    return accessToken;
  }

  private async refreshSession(
    session: BffSessionEntity,
    request: Request,
    sessionsRepository: Pick<Repository<BffSessionEntity>, 'delete'>,
  ) {
    let authRefreshRejected = false;

    try {
      const refreshToken = this.sessionCrypto.decrypt(
        session.refreshTokenEncrypted,
      );
      const refreshedSession = await pRetry(
        async () => {
          try {
            return await this.authServerClient.refresh(refreshToken);
          } catch (error) {
            if (isAuthRejectionError(error)) {
              authRefreshRejected = true;
              throw new AbortError(
                getAuthErrorMessage(error) ?? 'Refresh token is invalid.',
              );
            }
            throw error;
          }
        },
        {
          retries: 1,
          minTimeout: 250,
          maxTimeout: 1000,
          factor: 2,
          randomize: false,
        },
      );

      session.userSnapshot = refreshedSession.user;
      session.accessTokenEncrypted = this.sessionCrypto.encrypt(
        refreshedSession.accessToken,
      );
      session.refreshTokenEncrypted = this.sessionCrypto.encrypt(
        refreshedSession.refreshToken,
      );
      session.accessTokenExpiresAt = new Date(
        refreshedSession.accessTokenExpiresAt,
      );
      session.refreshTokenExpiresAt = new Date(
        refreshedSession.refreshTokenExpiresAt,
      );
      session.userAgent = request.headers['user-agent']?.slice(0, 512) ?? null;
      session.ipAddress = request.ip?.slice(0, 128) ?? null;

      return session;
    } catch (error) {
      if (authRefreshRejected || isAuthRejectionError(error)) {
        await sessionsRepository.delete(session.id);
        return null;
      }

      // Keep persisted session for transient failures (network/auth-service downtime)
      // so users are not force-logged-out by temporary infra issues.
      throw new ServiceUnavailableException(
        'Authentication service is temporarily unavailable.',
      );
    }
  }

  private isAccessTokenRefreshNeeded(session: BffSessionEntity) {
    return (
      session.accessTokenExpiresAt.getTime() - Date.now() <=
      ACCESS_TOKEN_REFRESH_BUFFER_MS
    );
  }

  private getSessionUser(session: BffSessionEntity): SessionUser {
    return session.userSnapshot as SessionUser;
  }

  private readSessionToken(request: Request) {
    const sessionToken = readCookie(request, getSessionCookieName());
    if (!sessionToken) {
      throw new UnauthorizedException('Session cookie is missing.');
    }

    return sessionToken;
  }

  private hashToken(token: string) {
    return createHash('sha256').update(token).digest('hex');
  }
}

function getSessionCookieName() {
  return process.env['BFF_SESSION_COOKIE_NAME'] ?? 'openmind_session';
}

function getSessionCookieMaxAgeMs() {
  const days = boundedInteger('AUTH_REFRESH_TOKEN_TTL_DAYS', 30, 1, 30);
  return days * 24 * 60 * 60 * 1000;
}

function readCookie(request: Request, cookieName: string) {
  const rawCookieHeader = request.headers.cookie;
  if (!rawCookieHeader) {
    return null;
  }

  const cookie = rawCookieHeader
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${cookieName}=`));

  if (!cookie) {
    return null;
  }

  try {
    return decodeURIComponent(cookie.slice(cookieName.length + 1));
  } catch {
    return null;
  }
}

function isSecureCookieEnabled() {
  return (
    process.env['NODE_ENV'] === 'production' ||
    process.env['BFF_COOKIE_SECURE'] === 'true'
  );
}

function isAuthRejectionError(error: unknown) {
  if (error instanceof AbortError || getErrorName(error) === 'AbortError') {
    return true;
  }

  const status = getAuthErrorStatus(error);
  return status === 401 || status === 403;
}

function getErrorName(error: unknown) {
  if (error && typeof error === 'object' && 'name' in error) {
    const name = error.name;
    return typeof name === 'string' ? name : undefined;
  }

  return undefined;
}

function getAuthErrorStatus(error: unknown) {
  if (axios.isAxiosError(error)) {
    return error.response?.status;
  }

  if (error instanceof HttpException) {
    return error.getStatus();
  }

  return undefined;
}

function getAuthErrorMessage(error: unknown) {
  if (axios.isAxiosError(error)) {
    const message = error.response?.data?.message;
    return typeof message === 'string' ? message : undefined;
  }

  if (error instanceof HttpException) {
    const response = error.getResponse();
    if (typeof response === 'string') {
      return response;
    }

    if (response && typeof response === 'object' && 'message' in response) {
      const message = response.message;
      return typeof message === 'string' ? message : undefined;
    }
  }

  return undefined;
}
