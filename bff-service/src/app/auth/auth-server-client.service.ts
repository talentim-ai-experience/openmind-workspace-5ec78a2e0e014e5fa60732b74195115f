import { HttpException, Injectable } from '@nestjs/common';
import { createAuthServerClient } from './auth-server-client.provider';
import type { AuthServerSession, User } from '@openmind/shared';
import { LoginDto, SignupDto } from '@openmind/shared';
import axios from 'axios';
@Injectable()
export class AuthServerClientService {
  private readonly client = createAuthServerClient();
  async login(input: LoginDto) {
    return this.call<AuthServerSession>('post', '/auth/login', input);
  }
  async signup(input: SignupDto) {
    return this.call<AuthServerSession>('post', '/auth/signup', input);
  }
  async refresh(refreshToken: string) {
    return this.call<AuthServerSession>('post', '/auth/refresh', {
      refreshToken,
    });
  }
  async logout(refreshToken: string) {
    return this.call('post', '/auth/logout', { refreshToken });
  }
  async verify(token: string) {
    return this.call<User>('get', '/auth/verify', undefined, token);
  }
  async call<T>(
    method: string,
    url: string,
    data?: unknown,
    token?: string,
  ): Promise<T> {
    try {
      return (
        await this.client.request<T>({
          method,
          url,
          data,
          headers: token ? { authorization: `Bearer ${token}` } : {},
        })
      ).data;
    } catch (error) {
      const status = axios.isAxiosError(error)
        ? error.response?.status
        : undefined;
      const messages: Record<number, string> = {
        400: 'Check the information you entered.',
        401: 'Invalid credentials or expired session.',
        409: 'An account with this email already exists.',
        429: 'Too many attempts. Please try again later.',
      };
      throw new HttpException(
        messages[status ?? 503] ?? 'Authentication is temporarily unavailable.',
        status && status < 500 ? status : 503,
      );
    }
  }
}
