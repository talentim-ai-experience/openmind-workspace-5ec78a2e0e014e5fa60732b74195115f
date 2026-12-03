import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { resolveRuntimeSecret } from '@openmind/shared/runtime-security';

const ENCRYPTION_ALGORITHM = 'aes-256-gcm';

@Injectable()
export class SessionCryptoService {
  private readonly key = createHash('sha256')
    .update(
      resolveRuntimeSecret({
        envNames: ['BFF_SESSION_ENCRYPTION_KEY'],
        localDefault: 'openmind-local-session-secret-change-me',
      }),
    )
    .digest();

  encrypt(value: string): string {
    const iv = randomBytes(12);
    const cipher = createCipheriv(ENCRYPTION_ALGORITHM, this.key, iv);
    const encrypted = Buffer.concat([
      cipher.update(value, 'utf8'),
      cipher.final(),
    ]);
    const authTag = cipher.getAuthTag();

    return `${iv.toString('base64url')}.${authTag.toString(
      'base64url',
    )}.${encrypted.toString('base64url')}`;
  }

  decrypt(payload: string): string {
    const [ivPart, authTagPart, encryptedPart] = payload.split('.');
    const decipher = createDecipheriv(
      ENCRYPTION_ALGORITHM,
      this.key,
      Buffer.from(ivPart, 'base64url'),
    );
    decipher.setAuthTag(Buffer.from(authTagPart, 'base64url'));

    return Buffer.concat([
      decipher.update(Buffer.from(encryptedPart, 'base64url')),
      decipher.final(),
    ]).toString('utf8');
  }
}
