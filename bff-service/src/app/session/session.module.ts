import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthServerClientService } from '../auth/auth-server-client.service';
import { BffSessionEntity } from './entities/bff-session.entity';
import { BffSessionService } from './bff-session.service';
import { SessionCryptoService } from './session-crypto.service';

@Module({
  imports: [TypeOrmModule.forFeature([BffSessionEntity])],
  providers: [AuthServerClientService, SessionCryptoService, BffSessionService],
  exports: [AuthServerClientService, BffSessionService, SessionCryptoService],
})
export class SessionModule {}
