import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { User } from '@/auth/types';
import { user } from '@/pages/__tests__/fixtures';
interface Request { url: string; method?: string; body?: unknown; protected?: boolean }
interface Definition {
  query: (input?: unknown) => Request;
  invalidatesTags?: (data: unknown, error?: unknown) => string[];
  onQueryStarted?: (input: unknown, context: { dispatch: (action: unknown) => void; queryFulfilled: Promise<{ data: unknown }> }) => Promise<void>;
}
const mocks = vi.hoisted(() => ({ definitions: {} as Record<string, Definition>, cached: null as User | null, update: vi.fn() }));
vi.mock('@/app/api', () => ({ api: {
  injectEndpoints: ({ endpoints }: { endpoints: (builder: { mutation: (definition: Definition) => Definition; query: (definition: Definition) => Definition }) => Record<string, Definition> }) => {
    mocks.definitions = endpoints({ mutation: definition => definition, query: definition => definition }); return {};
  },
  util: { updateQueryData: (endpoint: string, arg: unknown, recipe: (user: User) => void) => { mocks.update(endpoint, arg); if (mocks.cached) recipe(mocks.cached); return { type: 'cache/updated' }; } },
} }));
import './api';
beforeEach(() => { mocks.cached = { ...user }; mocks.update.mockClear(); });
describe('profile API contracts and successful cache updates', () => {
  it('uses only allowed names for PATCH /me and preserves the rest of the cached profile', async () => {
    const definition = mocks.definitions.updateProfile; const names = { firstName: 'Анна', username: 'Anna_1' };
    expect(definition.query(names)).toEqual({ url: '/me', method: 'PATCH', body: names, protected: true });
    await definition.onQueryStarted!(names, { dispatch: vi.fn(), queryFulfilled: Promise.resolve({ data: { id: user.id, ...names } }) });
    expect(mocks.update).toHaveBeenCalledWith('me', undefined); expect(mocks.cached).toEqual({ ...user, ...names }); expect(definition.invalidatesTags!(names)).toEqual(['User']);
  });
  it('posts multipart file to /me/avatar and updates /me without replacing other fields', async () => {
    const file = new File(['png'], 'avatar.png', { type: 'image/png' }); const definition = mocks.definitions.uploadAvatar; const request = definition.query(file);
    expect(request).toMatchObject({ url: '/me/avatar', method: 'POST', protected: true }); expect((request.body as FormData).get('file')).toBe(file);
    await definition.onQueryStarted!(file, { dispatch: vi.fn(), queryFulfilled: Promise.resolve({ data: { avatarUrl: 'https://storage.test/temporary' } }) }); expect(mocks.cached).toEqual({ ...user, avatarUrl: 'https://storage.test/temporary' }); expect(definition.invalidatesTags!(null)).toEqual(['User']);
  });
  it('gets a fresh avatar link and deletes via the actual routes', async () => {
    expect(mocks.definitions.avatar.query()).toEqual({ url: '/me/avatar', protected: true }); const definition = mocks.definitions.deleteAvatar;
    expect(definition.query()).toEqual({ url: '/me/avatar', method: 'DELETE', protected: true }); mocks.cached!.avatarUrl = 'https://storage.test/old';
    await definition.onQueryStarted!(undefined, { dispatch: vi.fn(), queryFulfilled: Promise.resolve({ data: { avatarUrl: null } }) }); expect(mocks.cached!.avatarUrl).toBeNull(); expect(definition.invalidatesTags!(null)).toEqual(['User']);
  });
  it('sends currentPassword and newPassword to PATCH /me/password', () => {
    const input = { currentPassword: 'old', newPassword: 'new long password' }; expect(mocks.definitions.changePassword.query(input)).toEqual({ url: '/me/password', method: 'PATCH', body: input, protected: true });
  });
  it.each(['updateProfile', 'uploadAvatar', 'deleteAvatar'])('preserves the cache on %s failure without invalidation', async endpoint => {
    const definition = mocks.definitions[endpoint]; await definition.onQueryStarted!(undefined, { dispatch: vi.fn(), queryFulfilled: Promise.reject({ status: 503 }) }); expect(mocks.cached).toEqual(user); expect(mocks.update).not.toHaveBeenCalled(); expect(definition.invalidatesTags!(undefined, { status: 503 })).toEqual([]);
  });
});
