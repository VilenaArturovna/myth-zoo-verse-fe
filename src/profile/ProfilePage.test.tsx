import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router';
import auth from '@/auth/authSlice';
import { user } from '@/pages/__tests__/fixtures';
import ProfilePage from '@/pages/ProfilePage';
const mocks = vi.hoisted(() => ({ profile: vi.fn(), save: vi.fn(), upload: vi.fn(), remove: vi.fn(), refresh: vi.fn(), password: vi.fn(), logout: vi.fn(), busy: false }));
vi.mock('./useCurrentUser', () => ({ useCurrentUser: mocks.profile }));
vi.mock('./useSignOut', () => ({ useSignOut: () => ({ signOut: mocks.logout, isLoading: false }) }));
vi.mock('./api', () => ({
  useUpdateProfileMutation: () => [mocks.save, { isLoading: mocks.busy }], useUploadAvatarMutation: () => [mocks.upload, { isLoading: mocks.busy }],
  useDeleteAvatarMutation: () => [mocks.remove, { isLoading: mocks.busy }], useLazyAvatarQuery: () => [mocks.refresh, { isFetching: mocks.busy }], useChangePasswordMutation: () => [mocks.password, { isLoading: mocks.busy }],
}));
const reply = (data: unknown) => ({ unwrap: () => Promise.resolve(data) });
const failure = (error: unknown) => ({ unwrap: () => Promise.reject(error) });
beforeEach(() => {
  vi.clearAllMocks(); mocks.busy = false; mocks.profile.mockReturnValue({ user });
  mocks.save.mockReturnValue(reply({ id: user.id, firstName: 'Анна', username: 'Новый_ник' })); mocks.upload.mockReturnValue(reply({ avatarUrl: 'https://storage.test/new' }));
  mocks.remove.mockReturnValue(reply({ avatarUrl: null })); mocks.refresh.mockReturnValue(reply({ avatarUrl: 'https://storage.test/refreshed' })); mocks.password.mockReturnValue(reply({ message: 'ok' }));
  vi.stubGlobal('URL', class extends URL { static createObjectURL = vi.fn(() => 'blob:avatar'); static revokeObjectURL = vi.fn(); });
});
function mount() {
  const store = configureStore({ reducer: { auth }, preloadedState: { auth: { user, status: 'authenticated' as const, error: null } } });
  return render(<Provider store={store}><MemoryRouter><ProfilePage /></MemoryRouter></Provider>);
}
function edit() { fireEvent.click(screen.getByRole('button', { name: 'Редактировать профиль' })); return screen.getByRole('form', { name: 'Редактирование профиля' }); }
function selectPhoto(type = 'image/png', bytes = 10) {
  if (!screen.queryByLabelText('Фотография (необязательно)')) fireEvent.click(screen.getByRole('button', { name: 'Изменить фото' }));
  const file = new File([new Uint8Array(bytes)], 'avatar.png', { type }); fireEvent.change(screen.getByLabelText('Фотография (необязательно)'), { target: { files: [file] } }); return file;
}
function fillPassword() {
  if (!screen.queryByLabelText('Текущий пароль')) fireEvent.click(screen.getByRole('button', { name: 'Изменить пароль' }));
  fireEvent.change(screen.getByLabelText('Текущий пароль'), { target: { value: 'old-password' } });
  for (const label of ['Новый пароль', 'Повтор нового пароля']) fireEvent.change(screen.getByLabelText(label), { target: { value: 'ValidPassword1!' } });
}
describe('compact profile and security settings', () => {
  it('hides all forms initially and opens only one editor at a time', () => {
    mount(); expect(screen.queryByRole('form')).not.toBeInTheDocument(); expect(screen.queryByLabelText('Фотография (необязательно)')).not.toBeInTheDocument();
    edit(); expect(screen.getAllByRole('form')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Изменить фото' })); expect(screen.queryByRole('form')).not.toBeInTheDocument(); expect(screen.getByLabelText('Фотография (необязательно)')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Изменить пароль' })); expect(screen.queryByLabelText('Фотография (необязательно)')).not.toBeInTheDocument(); expect(screen.getAllByRole('form')).toHaveLength(1); expect(screen.getByLabelText('Текущий пароль')).toBeInTheDocument();
  });
  it('cancels name edits without saving and reopens saved values', () => {
    mount(); edit(); fireEvent.change(screen.getByLabelText('Имя', { exact: true }), { target: { value: 'Другое' } }); fireEvent.click(screen.getByRole('button', { name: 'Отмена' })); expect(screen.queryByRole('form')).not.toBeInTheDocument(); expect(mocks.save).not.toHaveBeenCalled(); edit(); expect(screen.getByLabelText('Имя', { exact: true })).toHaveValue(user.firstName);
  });
  it('closes photo editing, revokes the preview and keeps the existing header avatar', () => {
    mocks.profile.mockReturnValue({ user: { ...user, avatarUrl: 'https://storage.test/old' } }); mount(); selectPhoto(); fireEvent.click(screen.getByRole('button', { name: 'Закрыть' }));
    expect(screen.queryByLabelText('Фотография (необязательно)')).not.toBeInTheDocument(); expect(screen.queryByAltText('Предпросмотр аватара')).not.toBeInTheDocument(); expect(screen.getByAltText('Ваш аватар')).toHaveAttribute('src', 'https://storage.test/old'); expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:avatar');
  });
  it('cancels and clears password editing without a request', () => {
    mount(); fillPassword(); fireEvent.click(screen.getByRole('button', { name: 'Отмена' })); expect(screen.queryByRole('form')).not.toBeInTheDocument(); expect(mocks.password).not.toHaveBeenCalled(); fireEvent.click(screen.getByRole('button', { name: 'Изменить пароль' })); expect(screen.getByLabelText('Новый пароль')).toHaveValue('');
  });
  it('renders the public nickname, one role and email authentication without removed content', () => {
    mount(); expect(screen.getByRole('heading', { name: user.username! })).toBeInTheDocument(); expect(screen.getAllByText('Участник', { selector: 'p' })).toHaveLength(1); expect(screen.queryByText('Способ авторизации')).not.toBeInTheDocument(); expect(screen.getByLabelText('Аватар отсутствует')).toBeInTheDocument();
    for (const text of ['Личное пространство', 'Информация о вашем аккаунте', 'Подтверждённые стежки', 'Роль', user.id]) expect(screen.queryByText(text)).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Мои отчёты' })).not.toBeInTheDocument(); expect(screen.getByText(/1 января 2026/)).toBeInTheDocument();
  });
  it('supports Telegram-only accounts without email, nickname or a password form', () => {
    mocks.profile.mockReturnValue({ user: { ...user, email: null, username: null, firstName: null, hasPassword: false } }); mount(); expect(screen.queryByText('Способ авторизации')).not.toBeInTheDocument(); expect(screen.queryByRole('button', { name: 'Изменить пароль' })).not.toBeInTheDocument(); expect(screen.getByRole('heading', { name: 'Ваш аккаунт' })).toBeInTheDocument(); expect(screen.queryByRole('form', { name: 'Смена пароля' })).not.toBeInTheDocument();
  });
  it('uses hasPassword for security even when a Telegram-origin account has an email', () => {
    mocks.profile.mockReturnValue({ user: { ...user, hasPassword: false } }); mount(); expect(screen.queryByText('Способ авторизации')).not.toBeInTheDocument(); expect(screen.queryByRole('button', { name: 'Изменить пароль' })).not.toBeInTheDocument(); expect(screen.queryByLabelText('Текущий пароль')).not.toBeInTheDocument();
  });
  it('edits the first name and nickname using only the allowed fields', async () => {
    const view = mount(); const form = edit(); fireEvent.change(screen.getByLabelText('Имя', { exact: true }), { target: { value: '  Анна  ' } }); fireEvent.change(screen.getByLabelText('Никнейм'), { target: { value: 'Новый_ник' } });
    expect(within(form).getAllByRole('textbox')).toHaveLength(2); fireEvent.submit(form); await screen.findByText('Профиль сохранён.'); expect(mocks.save).toHaveBeenCalledExactlyOnceWith({ firstName: 'Анна', username: 'Новый_ник' });
    mocks.profile.mockReturnValue({ user: { ...user, firstName: 'Анна', username: 'Новый_ник' } }); view.rerender(<Provider store={configureStore({ reducer: { auth } })}><MemoryRouter><ProfilePage /></MemoryRouter></Provider>); expect(screen.getByRole('heading', { name: 'Новый_ник' })).toBeInTheDocument();
  });
  it.each([{ status: 409 }, { status: 409, code: 'USERNAME_TAKEN' }])('keeps edits and marks a conflicting nickname near its field (%j)', async error => {
    mocks.save.mockReturnValue(failure(error)); mount(); const form = edit(); fireEvent.change(screen.getByLabelText('Никнейм'), { target: { value: 'Занят' } }); fireEvent.submit(form);
    await screen.findByText('Этот никнейм уже занят.'); expect(screen.getByLabelText('Никнейм')).toHaveValue('Занят'); expect(screen.getByLabelText('Никнейм')).toHaveAttribute('aria-invalid', 'true');
  });
  it('validates names before a profile request', () => { mount(); const form = edit(); fireEvent.change(screen.getByLabelText('Имя', { exact: true }), { target: { value: '123' } }); fireEvent.submit(form); expect(mocks.save).not.toHaveBeenCalled(); });
  it('previews and uploads a new avatar', async () => {
    mount(); const file = selectPhoto(); expect(await screen.findByAltText('Предпросмотр аватара')).toHaveAttribute('src', 'blob:avatar'); fireEvent.click(screen.getByRole('button', { name: 'Загрузить аватар' })); await screen.findByText('Аватар обновлён.');
    expect(mocks.upload).toHaveBeenCalledExactlyOnceWith(file); expect(screen.getByAltText('Ваш аватар')).toHaveAttribute('src', 'https://storage.test/new'); expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:avatar');
  });
  it('replaces an existing avatar', async () => {
    mocks.profile.mockReturnValue({ user: { ...user, avatarUrl: 'https://storage.test/old' } }); mount(); selectPhoto('image/webp'); fireEvent.click(screen.getByRole('button', { name: 'Заменить аватар' })); await screen.findByText('Аватар обновлён.'); expect(mocks.upload).toHaveBeenCalledOnce(); expect(screen.getByAltText('Ваш аватар')).toHaveAttribute('src', 'https://storage.test/new');
  });
  it('deletes an existing avatar and shows the standard icon', async () => {
    mocks.profile.mockReturnValue({ user: { ...user, avatarUrl: 'https://storage.test/old' } }); mount(); fireEvent.click(screen.getByRole('button', { name: 'Изменить фото' })); fireEvent.click(screen.getByRole('button', { name: 'Удалить аватар' })); await screen.findByText('Аватар удалён.'); expect(mocks.remove).toHaveBeenCalledOnce(); expect(screen.queryByAltText('Ваш аватар')).not.toBeInTheDocument(); expect(screen.getByLabelText('Аватар отсутствует')).toBeInTheDocument();
  });
  it('refreshes an expired signed avatar link through GET /me/avatar on user action', async () => {
    mocks.profile.mockReturnValue({ user: { ...user, avatarUrl: 'https://storage.test/expired' } }); mount(); fireEvent.error(screen.getByAltText('Ваш аватар')); fireEvent.click(screen.getByRole('button', { name: 'Изменить фото' })); fireEvent.click(screen.getByRole('button', { name: 'Обновить аватар' })); await waitFor(() => expect(screen.getByAltText('Ваш аватар')).toHaveAttribute('src', 'https://storage.test/refreshed')); expect(mocks.refresh).toHaveBeenCalledOnce();
  });
  it('keeps the selected file and old avatar after S3 upload fails', async () => {
    mocks.profile.mockReturnValue({ user: { ...user, avatarUrl: 'https://storage.test/old' } }); mocks.upload.mockReturnValue(failure({ status: 503 })); mount(); selectPhoto(); fireEvent.click(screen.getByRole('button', { name: 'Заменить аватар' })); expect(await screen.findByRole('alert')).toHaveTextContent('недоступен'); expect(screen.getByAltText('Ваш аватар')).toHaveAttribute('src', 'https://storage.test/old'); expect(screen.getByAltText('Предпросмотр аватара')).toBeInTheDocument();
  });
  it('rejects unsupported or oversized avatars without upload', () => {
    mount(); selectPhoto('image/svg+xml'); expect(screen.getByRole('alert')).toHaveTextContent('JPG'); selectPhoto('image/png', 10 * 1024 * 1024 + 1); expect(screen.getByRole('alert')).toHaveTextContent('10 МБ'); expect(mocks.upload).not.toHaveBeenCalled();
  });
  it('changes the password without persisting secrets and clears all fields on success', async () => {
    mount(); fillPassword(); fireEvent.submit(screen.getByRole('form', { name: 'Смена пароля' })); await screen.findByText('Пароль изменён. Другие сеансы завершены.'); expect(mocks.password).toHaveBeenCalledExactlyOnceWith({ currentPassword: 'old-password', newPassword: 'ValidPassword1!' });
    expect(screen.queryByRole('form', { name: 'Смена пароля' })).not.toBeInTheDocument(); fireEvent.click(screen.getByRole('button', { name: 'Изменить пароль' })); for (const label of ['Текущий пароль', 'Новый пароль', 'Повтор нового пароля']) expect(screen.getByLabelText(label)).toHaveValue(''); expect(localStorage.length).toBe(0); expect(sessionStorage.length).toBe(0);
  });
  it.each([{ status: 401, code: 'CURRENT_PASSWORD_INVALID', text: 'Текущий пароль неверен.' }, { status: 400, text: 'Проверьте новый пароль' }, { status: 503, text: 'недоступен' }])('handles password failures without losing inputs: %j', async failureCase => {
    mocks.password.mockReturnValue(failure(failureCase)); mount(); fillPassword(); fireEvent.submit(screen.getByRole('form', { name: 'Смена пароля' })); expect(await screen.findByRole('alert')).toHaveTextContent(failureCase.text); expect(screen.getByLabelText('Текущий пароль')).toHaveValue('old-password');
  });
  it('rejects short new passwords and confirmation mismatch before a request', () => {
    mount(); fillPassword(); fireEvent.change(screen.getByLabelText('Новый пароль'), { target: { value: 'short' } }); fireEvent.submit(screen.getByRole('form', { name: 'Смена пароля' })); expect(screen.getByRole('alert')).toHaveTextContent('8–64'); fillPassword(); fireEvent.change(screen.getByLabelText('Повтор нового пароля'), { target: { value: 'different password' } }); fireEvent.submit(screen.getByRole('form', { name: 'Смена пароля' })); expect(screen.getByRole('alert')).toHaveTextContent('не совпадают'); expect(mocks.password).not.toHaveBeenCalled();
  });
  it('disables mutation controls while pending', () => { mocks.busy = true; mount(); fireEvent.click(screen.getByRole('button', { name: 'Изменить пароль' })); expect(screen.getByRole('button', { name: 'Сохраняем…' })).toBeDisabled(); });
});
