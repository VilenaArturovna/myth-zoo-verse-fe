import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { MemoryRouter, useLocation } from 'react-router';
import { skipToken } from '@reduxjs/toolkit/query';
import auth from '@/auth/authSlice';
import type { User } from '@/auth/types';
import { user } from '@/pages/__tests__/fixtures';
import { PlatformHeader } from './PlatformHeader';

const mocks = vi.hoisted(() => ({ count: vi.fn() }));
vi.mock('@/review/api', () => ({ useReviewQueueCountQuery: mocks.count }));
beforeEach(() => { mocks.count.mockReset().mockReturnValue({}); });

beforeAll(() => {
  vi.stubGlobal('PointerEvent', MouseEvent);
  HTMLElement.prototype.scrollIntoView = vi.fn();
});
function Content() {
  const location = useLocation();
  return <main><h1>Содержимое страницы</h1><output data-testid="path">{location.pathname}</output><output data-testid="return-to">{location.state?.returnTo}</output></main>;
}
function mount(currentUser: User | null = user, path = '/') {
  const store = configureStore({ reducer: { auth }, preloadedState: { auth: { user: currentUser, status: currentUser ? 'authenticated' as const : 'anonymous' as const, error: null } } });
  return render(<Provider store={store}><MemoryRouter initialEntries={[path]}><PlatformHeader /><Content /></MemoryRouter></Provider>);
}
async function openMenu() {
  fireEvent.pointerDown(screen.getByRole('button', { name: 'Платформа' }), { button: 0, ctrlKey: false, pointerType: 'mouse' });
  return screen.findByRole('menu', { name: 'Платформа' });
}

describe('shared platform header', () => {
  it('shows only the platform trigger and settings for an ordinary user', () => {
    mount(); const header = within(screen.getByRole('banner'));
    expect(header.getByRole('button', { name: 'Платформа' })).toHaveAttribute('aria-haspopup', 'menu');
    expect(header.getByRole('link', { name: 'Настройки' })).toHaveAttribute('href', '/profile');
    expect(header.getAllByRole('button')).toHaveLength(1); expect(header.getAllByRole('link')).toHaveLength(1);
    expect(header.queryByText('Платформа вышивки')).not.toBeInTheDocument();
    expect(header.queryByRole('button', { name: /меню/i })).not.toBeInTheDocument();
    expect(document.querySelector('.navigation-sheet, .mobile-toggle, .desktop-nav')).toBeNull();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
  it.each([user, null])('opens the same three platform sections for an ordinary user or guest', async currentUser => {
    mount(currentUser); const menu = within(await openMenu());
    expect(menu.getAllByRole('menuitem').map(item => item.textContent)).toEqual(['Главная', 'Цветочный бутикСкоро', 'Мои вышивки']);
    expect(menu.getByRole('menuitem', { name: 'Главная' })).toHaveAttribute('href', '/');
    expect(menu.getByRole('menuitem', { name: 'Мои вышивки' })).toHaveAttribute('href', '/embroidery/my');
    expect(menu.getAllByText('Скоро')).toHaveLength(1);
    for (const name of ['Мои отчёты', 'Все отчёты', 'Проверка отчётов', 'Профиль', 'Выход', 'Настройки', 'Отчёты']) expect(menu.queryByText(name)).not.toBeInTheDocument();
  });
  it('marks future sections disabled and does not create links or navigate to them', async () => {
    mount(user, '/profile'); const menu = within(await openMenu());
    for (const name of ['Цветочный бутик Скоро']) {
      const item = menu.getByRole('menuitem', { name }); expect(item).toHaveAttribute('aria-disabled', 'true'); expect(item).not.toHaveAttribute('href');
      expect(item.querySelector('a')).toBeNull(); fireEvent.click(item); expect(screen.getByTestId('path')).toHaveTextContent('/profile');
    }
    expect(screen.getByRole('menu')).toBeInTheDocument();
  });
  it('closes on Escape and returns focus to the trigger', async () => {
    mount(); const menu = await openMenu(); fireEvent.keyDown(menu, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());
    await waitFor(() => expect(screen.getByRole('button', { name: 'Платформа' })).toHaveFocus());
  });
  it('closes on an outside pointer press', async () => {
    mount(); await openMenu(); fireEvent.pointerDown(screen.getByRole('heading', { name: 'Содержимое страницы' }), { button: 0 });
    await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());
  });
  it('closes after selecting home and navigates without replacing content with a sheet', async () => {
    mount(user, '/profile'); fireEvent.click(within(await openMenu()).getByRole('menuitem', { name: 'Главная' }));
    await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument()); expect(screen.getByTestId('path').textContent).toBe('/');
  });
  it('opens in a portal without modifying main content, header layout or background scroll', async () => {
    mount(); const main = screen.getByRole('main'); const contents = main.innerHTML; const overflow = document.body.style.overflow;
    const header = screen.getByRole('banner'); const controls = within(header).getAllByRole('link'); const menu = await openMenu();
    expect(header).not.toContainElement(menu); expect(main.innerHTML).toBe(contents); expect(within(header).getAllByRole('link')).toEqual(controls);
    expect(document.body.style.overflow).toBe(overflow); expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
  it.each(['reviewer', 'admin'] as const)('gives %s a direct review action without a dropdown', role => {
    mount({ ...user, role }); const reports = screen.getByRole('link', { name: 'Отчёты' });
    expect(reports).toHaveAttribute('href', '/review'); expect(reports).not.toHaveAttribute('aria-haspopup');
    fireEvent.click(reports); expect(screen.getByTestId('path')).toHaveTextContent('/review'); expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });
  it.each([user, null])('does not reserve a review action for an ordinary user or guest', currentUser => {
    mount(currentUser); expect(screen.queryByRole('link', { name: 'Отчёты' })).not.toBeInTheDocument();
    expect(document.querySelector('.platform-header-actions')?.children).toHaveLength(1);
  });
  it.each(['/profile', '/reports', '/gallery/public-report', '/review'])('keeps review available on %s', path => {
    mount({ ...user, role: 'reviewer' }, path); expect(screen.getByRole('link', { name: 'Отчёты' })).toHaveAttribute('href', '/review');
  });
  it.each(['/review', '/profile'] as const)('marks the current section on %s without changing other controls', path => {
    mount({ ...user, role: 'reviewer' }, path);
    const current = screen.getByRole('link', { name: path === '/review' ? 'Отчёты' : 'Настройки' });
    expect(current).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('button', { name: 'Платформа' })).not.toHaveAttribute('aria-current');
    expect(within(screen.getByRole('navigation')).getAllByRole('link').filter(link => link.hasAttribute('aria-current'))).toEqual([current]);
  });
  it('marks the home trigger as current and clears it after navigating to settings', () => {
    mount();
    expect(screen.getByRole('button', { name: 'Платформа' })).toHaveAttribute('aria-current', 'page');
    fireEvent.click(screen.getByRole('link', { name: 'Настройки' }));
    expect(screen.getByRole('button', { name: 'Платформа' })).not.toHaveAttribute('aria-current');
    expect(screen.getByRole('link', { name: 'Настройки' })).toHaveAttribute('aria-current', 'page');
  });
  it('opens the current profile from settings', () => {
    mount(); fireEvent.click(screen.getByRole('link', { name: 'Настройки' })); expect(screen.getByTestId('path')).toHaveTextContent('/profile');
    expect(screen.queryByRole('button', { name: /Выйти/ })).not.toBeInTheDocument();
  });
  it('sends guest settings to the existing login flow with a return destination', () => {
    mount(null); const settings = screen.getByRole('link', { name: 'Настройки' }); expect(settings).toHaveAttribute('href', '/login');
    fireEvent.click(settings); expect(screen.getByTestId('path')).toHaveTextContent('/login'); expect(screen.getByTestId('return-to')).toHaveTextContent('/profile');
  });
  it.each([320, 360, 400, 1280])('keeps the same compact order and readable icon labels at viewport %i', width => {
    vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(width); mount({ ...user, role: 'reviewer' });
    const nav = screen.getByRole('navigation', { name: 'Навигация платформы' });
    const actions = Array.from(nav.querySelectorAll('button, a'));
    expect(actions.map(action => action.textContent)).toEqual(['Платформа', 'Отчёты', 'Настройки']);
    for (const action of actions) expect(action.querySelector('svg')).not.toBeNull();
    expect(screen.queryByRole('button', { name: /Открыть меню|Закрыть меню/ })).not.toBeInTheDocument();
  });
  it.each(['reviewer', 'admin'] as const)('shows the count for %s with standard polling options', role => {
    mocks.count.mockReturnValue({ currentData: { count: 3 } }); mount({ ...user, role });
    expect(screen.getByLabelText('Отчётов в очереди: 3')).toHaveTextContent('3');
    expect(screen.getByRole('link', { name: /Отчёты/ })).toHaveAttribute('href', '/review');
    expect(mocks.count).toHaveBeenCalledWith(user.id, { pollingInterval: 300000, skipPollingIfUnfocused: true, refetchOnFocus: true, refetchOnMountOrArgChange: true });
  });
  it.each([user, null])('skips the counter for users without review access', currentUser => {
    mount(currentUser); expect(mocks.count).toHaveBeenCalledWith(skipToken, expect.any(Object));
    expect(screen.queryByLabelText(/Отчётов в очереди/)).not.toBeInTheDocument();
  });
  it.each([{ currentData: { count: 0 } }, { isLoading: true }, { isError: true, currentData: { count: 7 } }])('keeps an ordinary working link without a badge on zero, loading or error', result => {
    mocks.count.mockReturnValue(result); mount({ ...user, role: 'reviewer' });
    const link = screen.getByRole('link', { name: 'Отчёты' }); expect(link).toHaveAttribute('href', '/review');
    expect(screen.queryByLabelText(/Отчётов в очереди/)).not.toBeInTheDocument();
    expect(within(screen.getByRole('banner')).queryByRole('status')).not.toBeInTheDocument(); expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    fireEvent.click(link); expect(screen.getByTestId('path')).toHaveTextContent('/review');
  });

});
