import { describe, it, expect } from 'vitest';
import reducer, { authenticated, signedOut, restoring, restoreFailed } from './authSlice';
import { user } from './testFixtures';

describe('auth state', () => {
  it('starts restoring without a user', () => { expect(reducer(undefined, { type: 'init' })).toEqual({ status: 'loading', user: null, error: null }); });
  it('accepts the current profile', () => { expect(reducer(undefined, authenticated(user))).toEqual({ status: 'authenticated', user, error: null }); });
  it('clears the user on logout', () => { expect(reducer(reducer(undefined, authenticated(user)), signedOut())).toEqual({ status: 'anonymous', user: null, error: null }); });
  it('distinguishes service failure from anonymous state', () => { expect(reducer(undefined, restoreFailed('offline'))).toEqual({ status: 'error', user: null, error: 'offline' }); });
  it('can retry restoration', () => { expect(reducer(reducer(undefined, restoreFailed('offline')), restoring()).status).toBe('loading'); });
});
