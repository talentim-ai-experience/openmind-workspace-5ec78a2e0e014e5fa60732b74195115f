import { IsUUID } from 'class-validator';
import { ChatDto } from '@openmind/shared';
export class AgentChatDto extends ChatDto {
  @IsUUID() userId!: string;
}
