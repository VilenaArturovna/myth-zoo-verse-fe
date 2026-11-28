import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { User } from './types';

export interface AuthState { status: 'loading' | 'authenticated' | 'anonymous' | 'error'; user: User | null; error: string | null }
export const initialState: AuthState = { status: 'loading', user: null, error: null };
const slice = createSlice({ name: 'auth', initialState, reducers: {
  authenticated: (_state, action: PayloadAction<User>): AuthState => ({ status: 'authenticated', user: action.payload, error: null }),
  signedOut: (): AuthState => ({ status: 'anonymous', user: null, error: null }),
  restoring: (): AuthState => initialState,
  restoreFailed: (_state, action: PayloadAction<string>): AuthState => ({ status: 'error', user: null, error: action.payload }),
} });
export const { authenticated, signedOut, restoring, restoreFailed } = slice.actions;
export default slice.reducer;
