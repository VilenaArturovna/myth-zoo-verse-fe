import { api } from '@/app/api';
import type { ProfileNames } from './model';
interface AvatarResponse { avatarUrl: string | null }
export const profileApi = api.injectEndpoints({
  endpoints: builder => ({
    updateProfile: builder.mutation<ProfileNames & { id: string }, ProfileNames>({
      query: body => ({ url: '/me', method: 'PATCH', body, protected: true }),
      invalidatesTags: (_data, error) => error ? [] : ['User'],
      async onQueryStarted(_input, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          dispatch(api.util.updateQueryData('me', undefined, user => { user.firstName = data.firstName; user.username = data.username; }));
        } catch { /* The form retains the edits and displays the error. */ }
      },
    }),
    avatar: builder.query<AvatarResponse, void>({
      query: () => ({ url: '/me/avatar', protected: true }), keepUnusedDataFor: 0, providesTags: ['User'],
    }),
    uploadAvatar: builder.mutation<AvatarResponse, File>({
      query: file => { const body = new FormData(); body.append('file', file); return { url: '/me/avatar', method: 'POST', body, protected: true }; },
      invalidatesTags: (_data, error) => error ? [] : ['User'],
      async onQueryStarted(_file, { dispatch, queryFulfilled }) {
        try { const { data } = await queryFulfilled; dispatch(api.util.updateQueryData('me', undefined, user => { user.avatarUrl = data.avatarUrl; })); }
        catch { /* The avatar control displays the upload error. */ }
      },
    }),
    deleteAvatar: builder.mutation<AvatarResponse, void>({
      query: () => ({ url: '/me/avatar', method: 'DELETE', protected: true }),
      invalidatesTags: (_data, error) => error ? [] : ['User'],
      async onQueryStarted(_input, { dispatch, queryFulfilled }) {
        try { await queryFulfilled; dispatch(api.util.updateQueryData('me', undefined, user => { user.avatarUrl = null; })); }
        catch { /* Keep the current avatar visible for retry. */ }
      },
    }),
    changePassword: builder.mutation<{ message: string }, { currentPassword: string; newPassword: string }>({
      query: body => ({ url: '/me/password', method: 'PATCH', body, protected: true }),
    }),
  }),
});
export const { useUpdateProfileMutation, useLazyAvatarQuery, useUploadAvatarMutation, useDeleteAvatarMutation, useChangePasswordMutation } = profileApi;
