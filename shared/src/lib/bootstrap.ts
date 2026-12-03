import 'reflect-metadata';
import { Catch, HttpException, ValidationPipe } from '@nestjs/common';
import type { ArgumentsHost, ExceptionFilter, Type } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';
import { createWinstonLogger } from './logger';
@Catch()
class SafeExceptionFilter implements ExceptionFilter {
  catch(error: unknown, host: ArgumentsHost) {
    const status = error instanceof HttpException ? error.getStatus() : 500;
    const message =
      error instanceof HttpException
        ? error.message
        : 'The request could not be completed.';
    // Never serialize exceptions, request objects, SQL parameters or provider bodies.
    host
      .switchToHttp()
      .getResponse()
      .status(status)
      .set('Cache-Control', 'no-store')
      .json({ statusCode: status, message });
  }
}
export async function bootstrap(
  module: Type<unknown>,
  name: string,
  port: number,
) {
  const app = await NestFactory.create<NestExpressApplication>(module, {
    logger: createWinstonLogger(name),
    abortOnError: false,
  });
  app.use(helmet());
  app.useBodyParser('json', { limit: '24kb' });
  app.enableShutdownHooks();
  app.setGlobalPrefix('api');
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      validationError: { target: false, value: false },
    }),
  );
  app.useGlobalFilters(new SafeExceptionFilter());
  const portEnvName = `${name.replaceAll('-', '_').toUpperCase()}_PORT`;
  await app.listen(
    Number(process.env[portEnvName] ?? process.env['PORT'] ?? port),
    process.env['HOST'] ?? '127.0.0.1',
  );
  return app;
}
