import { createHash, timingSafeEqual } from 'node:crypto';

const DEFAULT_MINIMUM_SECRET_LENGTH = 32;

export type RuntimeSecretOptions = {
  envNames: readonly string[];
  localDefault?: string;
  minimumLength?: number;
};

export type VerifiedTlsOptions =
  | false
  | {
      rejectUnauthorized: true;
      ca?: string;
    };

export function resolveVerifiedTlsOptions({
  enabled,
  caEnvNames = [],
}: {
  enabled: boolean;
  caEnvNames?: readonly string[];
}): VerifiedTlsOptions {
  if (!enabled) {
    return false;
  }

  const configuredCa = caEnvNames
    .map((envName) => process.env[envName]?.trim())
    .find((value): value is string => Boolean(value));
  const ca = configuredCa?.replace(/\\n/g, '\n');

  return {
    rejectUnauthorized: true,
    ...(ca ? { ca } : {}),
  };
}

export function resolveRuntimeSecret({
  envNames,
  localDefault,
  minimumLength = DEFAULT_MINIMUM_SECRET_LENGTH,
}: RuntimeSecretOptions): string {
  const configuredSecret = envNames
    .map((envName) => process.env[envName]?.trim())
    .find((value): value is string => Boolean(value));
  const secret = configuredSecret ?? localDefault?.trim() ?? '';

  if (process.env['NODE_ENV'] !== 'production') {
    return secret;
  }

  const primaryEnvName = envNames[0] ?? 'runtime secret';
  if (!secret) {
    throw new Error(`${primaryEnvName} is required in production.`);
  }
  if (localDefault && secret === localDefault.trim()) {
    throw new Error(
      `${primaryEnvName} must not use the local development default in production.`,
    );
  }
  if (secret.length < minimumLength) {
    throw new Error(
      `${primaryEnvName} must be at least ${minimumLength} characters in production.`,
    );
  }

  return secret;
}

export function constantTimeSecretEquals(
  providedSecret: string | null | undefined,
  expectedSecret: string,
): boolean {
  const normalizedProvidedSecret = providedSecret ?? '';
  const providedDigest = createHash('sha256')
    .update(normalizedProvidedSecret)
    .digest();
  const expectedDigest = createHash('sha256').update(expectedSecret).digest();
  const matches = timingSafeEqual(providedDigest, expectedDigest);

  return (
    normalizedProvidedSecret.length > 0 && expectedSecret.length > 0 && matches
  );
}
