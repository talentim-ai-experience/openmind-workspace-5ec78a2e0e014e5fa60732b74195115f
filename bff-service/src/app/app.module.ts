import { Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  createDatabaseDataSource,
  localDatabaseSyncEnabled,
  databaseOptions,
} from '@openmind/shared';
import { HealthController } from '../../../shared/src/lib/health.controller';
import { NoStoreInterceptor } from './no-store.interceptor';
import { SessionModule } from './session/session.module';
import { BffSessionEntity } from './session/entities/bff-session.entity';
import { UserEntity } from '../../../main-api/src/app/users/user.entity';
import { BffAuthController } from './auth/bff-auth.controller';
import { BrowserOriginGuard } from './auth/browser-origin.guard';
import { MainApiProxyController } from './proxy/main-api-proxy.controller';
import { ChatController } from './chat/chat.controller';
import { ChatService } from './chat/chat.service';
@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      useFactory: () => ({
        ...databaseOptions(),
        entities: [BffSessionEntity, UserEntity],
      }),
      dataSourceFactory: async (options) => {
        if (!options) throw new Error('Database options are required.');
        return createDatabaseDataSource(
          options as import('typeorm').DataSourceOptions,
          localDatabaseSyncEnabled('BFF_DB_SYNC'),
        );
      },
    }),
    SessionModule,
  ],
  controllers: [
    HealthController,
    BffAuthController,
    MainApiProxyController,
    ChatController,
  ],
  providers: [
    BrowserOriginGuard,
    ChatService,
    { provide: APP_INTERCEPTOR, useClass: NoStoreInterceptor },
  ],
})
export class AppModule {}
