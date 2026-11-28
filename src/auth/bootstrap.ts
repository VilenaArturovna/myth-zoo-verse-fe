import { store } from '@/app/store';
import { api } from '@/app/api';
import { sessionClient } from './session';
import { authenticated, signedOut, restoring, restoreFailed } from './authSlice';
import { ApiError, authError } from './errors';

let flight: Promise<void> | null = null;
export function restoreSession() {
  if (!flight) {
    store.dispatch(restoring());
    flight = sessionClient.restore().then(user => { if (store.getState().auth.status === 'loading') store.dispatch(authenticated(user)); }).catch((error: unknown) => {
      if (store.getState().auth.status === 'loading') store.dispatch(error instanceof ApiError && error.status === 401 ? signedOut() : restoreFailed(authError(error)));
    }).finally(() => { flight = null; });
  }
  return flight;
}
const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('platform-auth');
channel?.addEventListener('message', event => {
  if (event.data === 'logout') { sessionClient.clear(); store.dispatch(signedOut()); store.dispatch(api.util.resetApiState()); }
  if (event.data === 'login') { sessionClient.clear(); store.dispatch(api.util.resetApiState()); void restoreSession(); }
});
export function announceAuth(event: 'login' | 'logout') { channel?.postMessage(event); }
