import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  createDatabaseDataSource,
  localDatabaseSyncEnabled,
  databaseOptions,
} from '@openmind/shared';
import { HealthController } from '../../../shared/src/lib/health.controller';
import { TokenService } from '@openmind/shared/auth-token';
import { UserEntity } from './users/user.entity';
import { UsersController } from './users/users.controller';
@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      useFactory: () => ({ ...databaseOptions(), entities: [UserEntity] }),
      dataSourceFactory: async (options) => {
        if (!options) throw new Error('Database options are required.');
        return createDatabaseDataSource(
          options as import('typeorm').DataSourceOptions,
          localDatabaseSyncEnabled('MAIN_API_DB_SYNC'),
        );
      },
    }),
    TypeOrmModule.forFeature([UserEntity]),
  ],
  controllers: [HealthController, UsersController],
  providers: [TokenService],
})
export class AppModule {}
