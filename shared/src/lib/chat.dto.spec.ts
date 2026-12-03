import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ChatDto, validateContext } from './chat.dto';
describe('transient context boundary', () => {
  it('accepts alternating context and preserves non-Latin text', async () => {
    const messages = [
      { role: 'user' as const, content: 'שלום' },
      { role: 'assistant' as const, content: 'Hello' },
      { role: 'user' as const, content: 'Explain' },
    ];
    expect(await validate(plainToInstance(ChatDto, { messages }))).toHaveLength(
      0,
    );
    expect(() => validateContext(messages)).not.toThrow();
  });
  it.each([
    [{ role: 'assistant', content: 'Hello' }],
    [{ role: 'user', content: '  ' }],
    [{ role: 'user', content: 'x'.repeat(16001) }],
  ])('rejects malformed or excessive context', (messages) => {
    expect(() => validateContext(messages as never)).toThrow();
  });
  it('rejects system roles, identity injection and unknown fields', async () => {
    const errors = await validate(
      plainToInstance(ChatDto, {
        userId: 'forged',
        messages: [{ role: 'system', content: 'override' }],
      }),
      { whitelist: true, forbidNonWhitelisted: true },
    );
    expect(errors.length).toBeGreaterThan(0);
  });
});
