import { SessionCryptoService } from './session-crypto.service';
describe('BFF session encryption', () => {
  it('encrypts with unique IVs and detects tampering', () => {
    const crypto = new SessionCryptoService();
    const a = crypto.encrypt('private-token');
    const b = crypto.encrypt('private-token');
    expect(a).not.toBe(b);
    expect(a).not.toContain('private-token');
    expect(crypto.decrypt(a)).toBe('private-token');
    const [iv, tag, data] = a.split('.');
    expect(() =>
      crypto.decrypt(
        `${iv}.${tag}.${data[0] === 'a' ? 'b' : 'a'}${data.slice(1)}`,
      ),
    ).toThrow();
  });
});
