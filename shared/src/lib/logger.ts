import { WinstonModule } from 'nest-winston';
import * as winston from 'winston';

const REDACTED_ERROR_META_KEYS = new Set([
  'parameters',
  'detail',
  'messages',
  'content',
  'prompt',
  'input',
  'output',
  'authorization',
  'cookie',
  'password',
  'accessToken',
  'refreshToken',
  'apiKey',
]);

export function safeStringify(value: unknown): string {
  const seen = new WeakSet<object>();

  return JSON.stringify(value, (key, currentValue) => {
    if (REDACTED_ERROR_META_KEYS.has(key)) return '[Redacted]';

    if (typeof currentValue === 'bigint') {
      return currentValue.toString();
    }

    if (currentValue instanceof Error) {
      return {
        name: currentValue.name,
        message: currentValue.message,
        stack: currentValue.stack,
      };
    }

    if (typeof currentValue === 'object' && currentValue !== null) {
      if (seen.has(currentValue)) {
        return '[Circular]';
      }
      seen.add(currentValue);
    }

    return currentValue;
  });
}

export function createWinstonLogger(serviceName: string) {
  const level = process.env['LOG_LEVEL'] ?? 'info';

  return WinstonModule.createLogger({
    level,
    defaultMeta: { service: serviceName },
    transports: [new winston.transports.Console()],
    format: winston.format.combine(
      winston.format.timestamp(),
      winston.format.errors({ stack: true }),
      winston.format.splat(),
      winston.format.printf(
        ({ timestamp, level: logLevel, message, ...meta }) => {
          const metaString = Object.keys(meta).length
            ? ` ${safeStringify(meta)}`
            : '';
          return `${timestamp} [${serviceName}] ${logLevel}: ${String(message)}${metaString}`;
        },
      ),
    ),
  });
}
