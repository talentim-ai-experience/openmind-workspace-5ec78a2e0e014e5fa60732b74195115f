import { ForbiddenException, Injectable } from '@nestjs/common';
import type { CanActivate, ExecutionContext } from '@nestjs/common';
@Injectable()
export class BrowserOriginGuard implements CanActivate {
  canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest();
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return true;
    const expected = process.env['WEB_BASE_URL'] ?? 'http://localhost:4300';
    if (
      req.headers.origin !== expected ||
      req.headers['content-type']?.split(';')[0] !== 'application/json'
    ) {
      throw new ForbiddenException('A same-origin JSON request is required.');
    }
    return true;
  }
}
