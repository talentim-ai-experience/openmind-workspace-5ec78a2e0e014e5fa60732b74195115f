import {
  Body,
  Controller,
  Get,
  Post,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { LoginDto, SignupDto } from '@openmind/shared';
import { AuthServerClientService } from './auth-server-client.service';
import { BffSessionService } from '../session/bff-session.service';
import { BrowserOriginGuard } from './browser-origin.guard';
@Controller('auth')
@UseGuards(BrowserOriginGuard)
export class BffAuthController {
  constructor(
    private readonly auth: AuthServerClientService,
    private readonly sessions: BffSessionService,
  ) {}
  @Post('signup') async signup(
    @Body() dto: SignupDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const session = await this.auth.signup(dto);
    await this.sessions.replaceBrowserSession(session, req, res);
    return { user: session.user };
  }
  @Post('login') async login(
    @Body() dto: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const session = await this.auth.login(dto);
    await this.sessions.replaceBrowserSession(session, req, res);
    return { user: session.user };
  }
  @Get('session') async session(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    res.set('Cache-Control', 'no-store');
    try {
      return {
        user: await this.auth.verify(
          await this.sessions.getAccessTokenForRequest(req),
        ),
      };
    } catch (error) {
      if (
        error instanceof UnauthorizedException ||
        (error as { getStatus?: () => number }).getStatus?.() === 401
      ) {
        this.sessions.clearSessionCookie(res);
        return { user: null };
      }
      throw error;
    }
  }
  @Post('logout') async logout(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    try {
      await this.sessions.destroySessionForRequest(req);
    } finally {
      this.sessions.clearSessionCookie(res);
    }
    return { ok: true };
  }
}
