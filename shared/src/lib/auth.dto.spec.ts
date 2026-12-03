import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { LoginDto, SignupDto } from './auth.dto';

describe('password validation', () => {
  it.each([
    [0, false],
    [7, false],
    [8, true],
    [128, true],
    [129, false],
  ])('validates signup password length %i', async (length, accepted) => {
    const errors = await validate(
      plainToInstance(SignupDto, {
        email: 'reader@example.test',
        password: 'a'.repeat(length),
      }),
    );
    expect(errors.length === 0).toBe(accepted);
  });

  it('allows existing shorter passwords at login', async () => {
    const errors = await validate(
      plainToInstance(LoginDto, {
        email: 'reader@example.test',
        password: 'short',
      }),
    );
    expect(errors).toHaveLength(0);
  });
});
