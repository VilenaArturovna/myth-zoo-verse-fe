import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router';
import RegisterPage from '@/pages/RegisterPage';
import { TokenPage } from '@/pages/RecoveryPage';
import { PasswordChange } from '@/profile/PasswordChange';
const mocks = vi.hoisted(() => ({ register: vi.fn(), reset: vi.fn(), change: vi.fn(), dispatch: vi.fn() }));
vi.mock('@/app/api', () => ({
  useRegisterMutation: () => [mocks.register, {}], useResetPasswordMutation: () => [mocks.reset, {}], useVerifyEmailMutation: () => [vi.fn(), {}],
  api: { util: { resetApiState: () => ({ type: 'reset' }) } },
}));
vi.mock('@/profile/api', () => ({ useChangePasswordMutation: () => [mocks.change, {}] }));
vi.mock('@/app/hooks', () => ({ useAppDispatch: () => mocks.dispatch }));
vi.mock('@/auth/bootstrap', () => ({ announceAuth: vi.fn() }));
vi.mock('@/auth/session', () => ({ sessionClient: { clear: vi.fn() } }));
vi.mock('@/auth/linkToken', () => ({ getLinkToken: () => 'a'.repeat(43), clearLinkToken: vi.fn() }));
beforeEach(() => { vi.clearAllMocks(); for (const mutation of [mocks.register, mocks.reset, mocks.change]) mutation.mockReturnValue({ unwrap: () => Promise.resolve({ message: 'ok' }) }); });
const cases: [string, boolean][] = [
  ['Aa1!aaa', false], ['Aa1!aaaa', true], ['Aa1!' + 'a'.repeat(16), true], ['Aa1!' + 'a'.repeat(61), false],
  ['Пароль1!', false], ['lowercase1!', false], ['UPPERCASE1!', false], ['Password!!', false], ['Password12', true], [' Aa1!aaa', false],
];
for (const flow of ['register', 'reset', 'change'] as const) describe(`${flow} uses the shared new-password rules`, () => {
  it.each(cases)('validates %p as %s', async (password, valid) => {
    const view = render(<MemoryRouter>{flow === 'register' ? <RegisterPage /> : flow === 'reset' ? <TokenPage reset /> : <PasswordChange onSaved={vi.fn()} onCancel={vi.fn()} onBusyChange={vi.fn()} />}</MemoryRouter>);
    if (flow === 'register') for (const [label, value] of [['Имя', 'Анна'], ['Никнейм', 'Анна_1'], ['Email', 'user@example.com']]) fireEvent.change(screen.getByLabelText(label, { exact: true }), { target: { value } });
    fireEvent.change(screen.getByLabelText('Новый пароль', { exact: true }), { target: { value: password } });
    if (flow === 'change') { fireEvent.change(screen.getByLabelText('Текущий пароль'), { target: { value: 'legacy password' } }); fireEvent.change(screen.getByLabelText('Повтор нового пароля'), { target: { value: password } }); }
    fireEvent.submit(view.container.querySelector('form')!); const mutation = flow === 'register' ? mocks.register : flow === 'reset' ? mocks.reset : mocks.change;
    if (!valid) { expect(mutation).not.toHaveBeenCalled(); expect(screen.getByRole('alert')).toHaveTextContent('8–64'); }
    else { await waitFor(() => expect(mutation).toHaveBeenCalledOnce()); expect(mutation.mock.calls[0][0][flow === 'change' ? 'newPassword' : 'password']).toBe(password); }
  });
});
it('keeps the registration password visibility toggle with the new hint', () => {
  render(<MemoryRouter><RegisterPage /></MemoryRouter>); const input = screen.getByLabelText('Новый пароль'); expect(input).toHaveAttribute('type', 'password'); fireEvent.click(screen.getByRole('button', { name: 'Показать пароль' })); expect(input).toHaveAttribute('type', 'text'); expect(screen.getByText('8–64 символа: заглавная и строчная латинские буквы и цифра. Спецсимвол необязателен')).toBeInTheDocument();
});
