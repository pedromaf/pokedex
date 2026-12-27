import { MutationCache, QueryClient } from '@tanstack/react-query';

function isSessionLocked(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'hint' in error && error.hint === 'session_locked';
}

export const queryClient: QueryClient = new QueryClient({
  mutationCache: new MutationCache({
    onError: (error) => {
      if (isSessionLocked(error)) void queryClient.invalidateQueries({ queryKey: ['transfer-session'] });
    },
  }),
  defaultOptions: {
    queries: {
      retry: 2,
      refetchOnWindowFocus: false,
    },
  },
});
