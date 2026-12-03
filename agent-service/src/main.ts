import { bootstrap } from '../../shared/src/lib/bootstrap';
import { AppModule } from './app/app.module';
const INTERNAL_TOKEN = process.env['AGENT_SERVICE_INTERNAL_TOKEN'];
if (!process.env['INTERNAL_SERVICE_TOKEN'] && INTERNAL_TOKEN) {
  process.env['INTERNAL_SERVICE_TOKEN'] = INTERNAL_TOKEN;
}
void bootstrap(AppModule, 'agent-service', 3113);
