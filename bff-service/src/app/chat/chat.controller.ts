import { Body, Controller, Post, Req, Res, UseGuards } from '@nestjs/common';
import type { Request, Response } from 'express';
import { ChatDto, validateContext } from '@openmind/shared';
import { BffSessionService } from '../session/bff-session.service';
import { AuthServerClientService } from '../auth/auth-server-client.service';
import { BrowserOriginGuard } from '../auth/browser-origin.guard';
import { ChatService } from './chat.service';
@Controller('chat')
@UseGuards(BrowserOriginGuard)
export class ChatController {
  constructor(
    private readonly sessions: BffSessionService,
    private readonly auth: AuthServerClientService,
    private readonly chat: ChatService,
  ) {}
  @Post('messages') async message(
    @Body() dto: ChatDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    res.set('Cache-Control', 'no-store');
    validateContext(dto.messages);
    const user = await this.auth.verify(
      await this.sessions.getAccessTokenForRequest(req),
    );
    return this.chat.answer(dto.messages, user.id);
  }
}
