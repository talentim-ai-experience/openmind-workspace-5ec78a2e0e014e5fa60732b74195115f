import axios from 'axios';
import { resolveRuntimeSecret } from '@openmind/shared/runtime-security';
import { serviceUrl } from '../../../../shared/src/lib/service-url';
export function createAuthServerClient() {
  return axios.create({
    baseURL: serviceUrl(
      'BFF_AUTH_SERVICE_BASE_URL',
      'http://127.0.0.1:3101/api',
    ),
    timeout: 10000,
    maxRedirects: 0,
    headers: {
      'x-internal-service-token': resolveRuntimeSecret({
        envNames: ['AUTH_SERVICE_INTERNAL_TOKEN'],
        localDefault: 'openmind-local-internal-token-change-me',
      }),
    },
  });
}
