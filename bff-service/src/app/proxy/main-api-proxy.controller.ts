import { Controller, Get, HttpException, Req } from '@nestjs/common';
import type { Request } from 'express';
import { serviceUrl } from '../../../../shared/src/lib/service-url';
import { BffSessionService } from '../session/bff-session.service';
@Controller('me')
export class MainApiProxyController {
  constructor(private readonly sessions: BffSessionService) {}
  @Get() async me(@Req() req: Request) {
    const token = await this.sessions.getAccessTokenForRequest(req);
    try {
      const response = await fetch(
        `${serviceUrl('BFF_MAIN_API_BASE_URL', 'http://127.0.0.1:3100/api')}/me`,
        {
          headers: { authorization: `Bearer ${token}` },
          redirect: 'error',
          signal: AbortSignal.timeout(10000),
        },
      );
      if (!response.ok)
        throw new HttpException(
          'Unable to load your account.',
          response.status === 401 ? 401 : 503,
        );
      return response.json();
    } catch (error) {
      if (error instanceof HttpException) throw error;
      throw new HttpException('Unable to load your account.', 503);
    }
  }
}
