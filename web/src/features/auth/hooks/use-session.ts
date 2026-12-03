import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { authenticate, getSession, logout } from '../api/auth-api';
import type { AuthInput, Session } from '../types/auth';
const SESSION_KEY = ['auth', 'session'] as const;
export function useSession() {
  const client = useQueryClient();
  const session = useQuery({
    queryKey: SESSION_KEY,
    queryFn: getSession,
    retry: false,
    staleTime: 60000,
    refetchOnWindowFocus: false,
  });
  const signIn = useMutation({
    mutationFn: ({ input, signup }: { input: AuthInput; signup: boolean }) =>
      authenticate(input, signup),
    gcTime: 0,
    onSuccess: (data) => client.setQueryData(SESSION_KEY, data),
  });
  const signOut = useMutation({
    mutationFn: logout,
    gcTime: 0,
    onSuccess: () => {
      client.setQueryData<Session>(SESSION_KEY, { user: null });
    },
  });
  return { session, signIn, signOut };
}
