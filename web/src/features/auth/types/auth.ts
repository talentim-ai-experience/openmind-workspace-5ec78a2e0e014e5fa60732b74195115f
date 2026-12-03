export type User = {
  id: string;
  email: string;
  fullName: string | null;
};
export type AuthInput = {
  email: string;
  password: string;
  fullName?: string;
};
export type Session = { user: User | null };
