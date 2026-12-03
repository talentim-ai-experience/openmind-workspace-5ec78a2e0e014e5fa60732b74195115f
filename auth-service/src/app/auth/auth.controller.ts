import {
  Body,
  Controller,
  Get,
  Headers,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import {
  InternalGuard,
  LoginDto,
  RefreshDto,
  SignupDto,
} from '@openmind/shared';
import { AuthService } from './auth.service';
@Controller('auth')
@UseGuards(InternalGuard)
export class AuthController {
  constructor(private readonly auth: AuthService) {}
  @Post('signup') signup(@Body() dto: SignupDto, @Req() req: Request) {
    return this.auth.signup(dto, { userAgent: req.headers['user-agent'] });
  }
  @Post('login') login(@Body() dto: LoginDto, @Req() req: Request) {
    return this.auth.login(dto, { userAgent: req.headers['user-agent'] });
  }
  @Post('refresh') refresh(@Body() dto: RefreshDto) {
    return this.auth.refresh(dto.refreshToken, {});
  }
  @Post('logout') async logout(@Body() dto: RefreshDto) {
    await this.auth.logout(dto.refreshToken);
    return { ok: true };
  }
  @Get('verify') verify(@Headers('authorization') token = '') {
    return this.auth.verify(token.replace(/^Bearer /, ''));
  }
}
