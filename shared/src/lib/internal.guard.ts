import { Injectable, UnauthorizedException } from '@nestjs/common';
import type { CanActivate, ExecutionContext } from '@nestjs/common';
import {
  constantTimeSecretEquals,
  resolveRuntimeSecret,
} from './runtime-security';
@Injectable()
export class InternalGuard implements CanActivate {
  private readonly token = resolveRuntimeSecret({
    envNames: ['INTERNAL_SERVICE_TOKEN'],
    localDefault: 'openmind-local-internal-token-change-me',
  });
  canActivate(context: ExecutionContext) {
    if (
      !constantTimeSecretEquals(
        context.switchToHttp().getRequest().headers['x-internal-service-token'],
        this.token,
      )
    ) {
      throw new UnauthorizedException('Invalid internal service token.');
    }
    return true;
  }
}
