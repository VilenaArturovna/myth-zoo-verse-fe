import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router';
import RegisterPage from '@/pages/RegisterPage';
const mocks = vi.hoisted(() => ({ register: vi.fn(), busy: false }));
vi.mock('@/app/api', () => ({ useRegisterMutation: () => [mocks.register, { isLoading: mocks.busy }] }));
beforeEach(() => {
  mocks.register.mockReset().mockReturnValue({ unwrap: () => Promise.resolve({ message: 'ok' }) }); mocks.busy = false;
  vi.stubGlobal('URL', class extends URL { static createObjectURL = vi.fn(() => 'blob:preview'); static revokeObjectURL = vi.fn(); });
});
function mount() { return render(<MemoryRouter><RegisterPage /></MemoryRouter>); }
function fill() {
  for (const [label, value] of [['Имя', 'Вилена'], ['Никнейм', 'Вилена_2026'], ['Email', 'test@example.com'], ['Новый пароль', 'ValidPassword1!']]) fireEvent.change(screen.getByLabelText(label, { exact: true }), { target: { value } });
}
function submit() { fireEvent.submit(screen.getByRole('form', { name: 'Регистрация' })); }
describe('email registration', () => {
  it('requires names and does not derive a nickname from email', () => {
    mount(); expect(screen.getByLabelText('Имя', { exact: true })).toBeRequired(); expect(screen.getByLabelText('Никнейм')).toBeRequired();
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'test@example.com' } }); submit(); expect(mocks.register).not.toHaveBeenCalled(); expect(screen.getByLabelText('Никнейм')).toHaveValue(''); expect(screen.getAllByRole('alert')).toHaveLength(2);
  });
  it('registers with a Cyrillic nickname and no avatar, preserving email confirmation', async () => {
    mount(); fill(); submit(); await screen.findByRole('heading', { name: 'Проверьте вашу почту' });
    expect(mocks.register).toHaveBeenCalledExactlyOnceWith({ firstName: 'Вилена', username: 'Вилена_2026', email: 'test@example.com', password: 'ValidPassword1!' }); expect(screen.getByRole('link', { name: 'Запросить письмо повторно' })).toHaveAttribute('href', '/auth/resend-verification');
  });
  it('shows a taken username at the field and retains entered values', async () => {
    mocks.register.mockReturnValue({ unwrap: () => Promise.reject({ status: 409, code: 'USERNAME_TAKEN' }) }); mount(); fill(); submit();
    await screen.findByText('Этот никнейм уже занят.'); expect(screen.getByLabelText('Никнейм')).toHaveAttribute('aria-invalid', 'true'); expect(screen.getByLabelText('Имя', { exact: true })).toHaveValue('Вилена');
  });
  it('previews an optional avatar, excludes it from registration and defers authenticated upload', async () => {
    mount(); fill(); const file = new File(['image'], 'avatar.png', { type: 'image/png' });
    fireEvent.change(screen.getByLabelText('Фотография (необязательно)'), { target: { files: [file] } }); expect(await screen.findByAltText('Предпросмотр аватара')).toHaveAttribute('src', 'blob:preview');
    submit(); await screen.findByText('Аватар можно загрузить после входа в профиле.');
    expect(Object.keys(mocks.register.mock.calls[0][0]).sort()).toEqual(['email', 'firstName', 'password', 'username']); expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:preview');
    expect(localStorage.length).toBe(0); expect(sessionStorage.length).toBe(0);
  });
  it('rejects an invalid nickname before sending', () => { mount(); fill(); fireEvent.change(screen.getByLabelText('Никнейм'), { target: { value: 'has space' } }); submit(); expect(mocks.register).not.toHaveBeenCalled(); });
  it('keeps registration available after an invalid optional avatar', async () => {
    mount(); fill(); fireEvent.change(screen.getByLabelText('Фотография (необязательно)'), { target: { files: [new File(['svg'], 'x.svg', { type: 'image/svg+xml' })] } }); expect(screen.getByRole('alert')).toHaveTextContent('JPG'); submit(); await screen.findByText(/Запрос принят/); expect(mocks.register).toHaveBeenCalledOnce();
  });
  it('blocks repeated submissions while pending and shows server failures', async () => {
    let reject!: (error: unknown) => void; mocks.register.mockReturnValue({ unwrap: () => new Promise((_resolve, fail) => { reject = fail; }) }); mount(); fill(); submit(); submit(); expect(mocks.register).toHaveBeenCalledOnce(); reject({ status: 503 }); await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('недоступен'));
  });
});
