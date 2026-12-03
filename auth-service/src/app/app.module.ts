import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  createDatabaseDataSource,
  localDatabaseSyncEnabled,
  databaseOptions,
  InternalGuard,
} from '@openmind/shared';
import { HealthController } from '../../../shared/src/lib/health.controller';
import { AuthController } from './auth/auth.controller';
import { AuthService } from './auth/auth.service';
import { AuthUserEntity } from './auth/entities/user.entity';
import { CredentialEntity } from './auth/entities/credential.entity';
import { RefreshTokenEntity } from './auth/entities/refresh-token.entity';
import { PasswordHasherService } from './auth/password-hasher.service';
import { TokenService } from '@openmind/shared/auth-token';
@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      useFactory: () => ({
        ...databaseOptions(),
        entities: [AuthUserEntity, CredentialEntity, RefreshTokenEntity],
      }),
      dataSourceFactory: async (options) => {
        if (!options) throw new Error('Database options are required.');
        return createDatabaseDataSource(
          options as import('typeorm').DataSourceOptions,
          localDatabaseSyncEnabled('AUTH_SERVICE_DB_SYNC'),
        );
      },
    }),
    TypeOrmModule.forFeature([
      AuthUserEntity,
      CredentialEntity,
      RefreshTokenEntity,
    ]),
  ],
  controllers: [AuthController, HealthController],
  providers: [AuthService, PasswordHasherService, TokenService, InternalGuard],
})
export class AppModule {}
