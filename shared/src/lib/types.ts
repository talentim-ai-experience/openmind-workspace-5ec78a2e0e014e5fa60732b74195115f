export type User = {
  id: string;
  email: string;
  fullName: string | null;
};
export type AuthServerSession = {
  accessToken: string;
  accessTokenExpiresAt: string;
  refreshToken: string;
  refreshTokenExpiresAt: string;
  user: User;
};
export type Message = { role: 'user' | 'assistant'; content: string };
export type ChatResponse = { answer: string };
