import { bffClient } from '../../../lib/bff-client';
import type { AuthInput, Session } from '../types/auth';
export async function getSession(): Promise<Session> {
  return (await bffClient.get<Session>('/auth/session')).data;
}
export async function authenticate(
  input: AuthInput,
  signup: boolean,
): Promise<Session> {
  return (
    await bffClient.post<Session>(
      signup ? '/auth/signup' : '/auth/login',
      input,
    )
  ).data;
}
export async function logout() {
  await bffClient.post('/auth/logout', {});
}
