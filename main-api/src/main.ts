import { migrate } from '../../scripts/migrate';
import { bootstrap } from '../../shared/src/lib/bootstrap';
import { AppModule } from './app/app.module';
if (process.env['MIGRATE_ONLY'] === 'true') {
  void migrate().catch(() => {
    console.error('Migration failed.');
    process.exitCode = 1;
  });
} else {
  void bootstrap(AppModule, 'main-api', 3100);
}
