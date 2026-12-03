import { TokenService } from './token.service';
describe('isolated JWT access tokens', () => {
  const user = {
    id: '7aa47f64-c345-40d6-8620-46d33d73b501',
    email: 'user@example.test',
    fullName: null,
  };
  it('issues and verifies the OpenMind issuer and audience', async () => {
    const tokens = new TokenService();
    const token = await tokens.createAccessToken(user);
    expect(await tokens.verifyAccessToken(token)).toEqual({
      sub: user.id,
      email: user.email,
    });
  });
  it('rejects a modified signature', async () => {
    const tokens = new TokenService();
    const token = await tokens.createAccessToken(user);
    const [a, b, c] = token.split('.');
    await expect(
      tokens.verifyAccessToken(
        `${a}.${b}.${c[0] === 'a' ? 'b' : 'a'}${c.slice(1)}`,
      ),
    ).rejects.toThrow();
  });
  it('keeps refresh tokens opaque and hashed', () => {
    const tokens = new TokenService();
    const raw = tokens.generateRefreshToken();
    expect(tokens.hashRefreshToken(raw)).not.toContain(raw);
    expect(tokens.hashRefreshToken(raw)).toHaveLength(64);
  });
});
