import { createApi } from '@reduxjs/toolkit/query/react';
import type { BaseQueryFn } from '@reduxjs/toolkit/query';
import { sessionClient } from '@/auth/session';
import { ApiError } from '@/auth/errors';
import type { Credentials, Registration, TelegramAttempt, User } from '@/auth/types';

interface ApiRequest { url: string; body?: unknown; protected?: boolean; method?: string }
const baseQuery: BaseQueryFn<ApiRequest, unknown, { status: number; code?: string; message?: string }> = async ({ url, body, protected: isProtected, method }) => {
  try {
    const options: RequestInit = { method: method || (body === undefined ? 'GET' : 'POST'), ...(body === undefined ? {} : { body: body instanceof FormData ? body : JSON.stringify(body) }) };
    const data = await (isProtected ? sessionClient.request(url, options) : sessionClient.raw(url, options));
    return { data };
  } catch (error) { return { error: { status: error instanceof ApiError ? error.status : 0, code: error instanceof ApiError ? error.code : undefined, ...(error instanceof ApiError && error.safeMessage ? { message: error.safeMessage } : {}) } }; }
};
const sessionMutation = async (run: () => Promise<User | void>) => {
  try { return { data: await run() }; }
  catch (error) { return { error: { status: error instanceof ApiError ? error.status : 0, code: error instanceof ApiError ? error.code : undefined } }; }
};
export const api = createApi({
  reducerPath: 'api', baseQuery,
  tagTypes: ['Reports', 'Report', 'User', 'Photo', 'ReviewQueueCount', 'EmbroideryProjects', 'EmbroideryProject', 'EmbroideryDesigners', 'EmbroideryImages'],
  endpoints: builder => ({
    login: builder.mutation<User | void, Credentials>({ queryFn: body => sessionMutation(() => sessionClient.login('/auth/login', body)) }),
    logout: builder.mutation<User | void, void>({ queryFn: () => sessionMutation(() => sessionClient.logout()) }),
    register: builder.mutation<{ message: string }, Registration>({ query: body => ({ url: '/auth/register', body }) }),
    forgotPassword: builder.mutation<{ message: string }, { email: string }>({ query: body => ({ url: '/auth/forgot-password', body }) }),
    resendVerification: builder.mutation<{ message: string }, { email: string }>({ query: body => ({ url: '/auth/resend-verification', body }) }),
    verifyEmail: builder.mutation<{ message: string }, { token: string }>({ query: body => ({ url: '/auth/verify-email', body }) }),
    resetPassword: builder.mutation<{ message: string }, { token: string; password: string }>({ query: body => ({ url: '/auth/reset-password', body }) }),
    me: builder.query<User, void>({ query: () => ({ url: '/me', protected: true }), keepUnusedDataFor: 300, providesTags: ['User'] }),
  }),
});
export const { useLoginMutation, useLogoutMutation, useRegisterMutation, useForgotPasswordMutation, useResendVerificationMutation, useVerifyEmailMutation, useResetPasswordMutation, useMeQuery } = api;
// Nonce and ID token never enter Redux actions or caches.
export function startTelegram() { return sessionClient.raw<TelegramAttempt>('/auth/telegram/start', { method: 'POST', body: '{}' }); }
