import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { InternalGuard } from '@openmind/shared';
import { ChatService } from './chat.service';
import { AgentChatDto } from './chat.dto';
@Controller('chat')
@UseGuards(InternalGuard)
export class ChatController {
  constructor(private readonly chat: ChatService) {}
  @Post('messages') message(@Body() dto: AgentChatDto) {
    return this.chat.answer(dto);
  }
}
