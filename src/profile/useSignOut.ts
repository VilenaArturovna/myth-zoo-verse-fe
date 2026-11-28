import { useNavigate } from 'react-router';
import { useAppDispatch } from '@/app/hooks';
import { api, useLogoutMutation } from '@/app/api';
import { signedOut } from '@/auth/authSlice';
import { announceAuth } from '@/auth/bootstrap';

// Same logout flow used by the header; cookies/CSRF/refresh remain in the existing client.
export function useSignOut() {
  const [logout, state] = useLogoutMutation();
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  async function signOut() {
    try {
      await logout().unwrap();
      dispatch(signedOut());
      dispatch(api.util.resetApiState());
      announceAuth('logout');
      navigate('/login');
      return true;
    } catch { return false; }
  }
  return { signOut, isLoading: state.isLoading, error: state.error };
}
