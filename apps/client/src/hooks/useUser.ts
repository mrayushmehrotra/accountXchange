import { trpc } from "../api/trpc";
import { useAuth } from "../store/auth";

export function useCurrentUser() {
  const { user, setUser, token } = useAuth();
  const query = trpc.user.me.useQuery(undefined, {
    enabled: !!token,
    retry: 1,
    staleTime: 1000 * 60 * 2,
  });

  if (query.data && (!user || query.data.id !== user.id)) {
    setUser(query.data);
  }

  return { user: user ?? query.data ?? null, isLoading: query.isLoading, refetch: query.refetch };
}
