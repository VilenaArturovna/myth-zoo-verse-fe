import { useAppSelector } from '@/app/hooks';
import { useMeQuery } from '@/app/api';

// Both pages subscribe to the same /me cache; route changes do not force a refetch.
export function useCurrentUser() {
  const sessionUser = useAppSelector(state => state.auth.user);
  const query = useMeQuery(undefined, { skip: !sessionUser });
  return { ...query, user: query.data ?? sessionUser };
}
