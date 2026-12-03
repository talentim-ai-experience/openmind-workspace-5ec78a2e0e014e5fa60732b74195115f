import { Module } from '@nestjs/common';
import { createLlmClient } from '@openmind/orchestrator-sdk';
import { InternalGuard } from '@openmind/shared';
import { HealthController } from '../../../shared/src/lib/health.controller';
import { ChatController } from './chat/chat.controller';
import { ChatService } from './chat/chat.service';
@Module({
  controllers: [HealthController, ChatController],
  providers: [
    ChatService,
    InternalGuard,
    { provide: 'LLM_CLIENT', useFactory: createLlmClient },
  ],
})
export class AppModule {}
