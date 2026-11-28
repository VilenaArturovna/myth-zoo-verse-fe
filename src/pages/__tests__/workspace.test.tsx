import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import auth, { type AuthState } from '@/auth/authSlice';
import type { User } from '@/auth/types';
import { user, report, detail } from './fixtures';

const mocks = vi.hoisted(() => ({ profile: vi.fn(), reports: vi.fn(), detail: vi.fn(), logout: vi.fn(), retry: vi.fn(), create: vi.fn(), photo: vi.fn() }));
vi.mock('@/profile/useCurrentUser', () => ({ useCurrentUser: mocks.profile }));
vi.mock('@/profile/api', () => ({ useUpdateProfileMutation: () => [vi.fn(), {}], useUploadAvatarMutation: () => [vi.fn(), {}], useDeleteAvatarMutation: () => [vi.fn(), {}], useLazyAvatarQuery: () => [vi.fn(), {}], useChangePasswordMutation: () => [vi.fn(), {}] }));
vi.mock('@/profile/useSignOut', () => ({ useSignOut: () => ({ signOut: mocks.logout, isLoading: false, error: undefined }) }));
vi.mock('@/reports/UnsavedChanges', () => ({ UnsavedChanges: () => null }));
vi.mock('@/reports/api', () => ({ useMyReportsQuery: mocks.reports, useReportQuery: mocks.detail, useCreateReportMutation: () => [mocks.create], useLazyPhotoQuery: () => [mocks.photo], useUploadPhotoMutation: () => [vi.fn()] }));

import WorldPage from '@/pages/WorldPage';
import ProfilePage from '@/pages/ProfilePage';
import ReportsPage from '@/pages/ReportsPage';
import ReportPage, { NewReportPage } from '@/pages/ReportPage';

function mount(element: React.ReactNode, currentUser: User | null = user, status?: AuthState['status']) {
  const store = configureStore({ reducer: { auth }, preloadedState: { auth: { user: currentUser, status: status ?? (currentUser ? 'authenticated' : 'anonymous'), error: null } } });
  return render(<Provider store={store}><MemoryRouter>{element}</MemoryRouter></Provider>);
}
function link(name: string) { return screen.getByRole('link', { name }); }
function CurrentPath() { return <output data-testid="current-path">{useLocation().pathname}</output>; }
function readyReports(data = [report('draft')]) {
  mocks.reports.mockReturnValue({ data, isLoading: false, isFetching: false, error: undefined, refetch: mocks.retry });
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.create.mockReturnValue({ unwrap: () => Promise.resolve(detail(report('draft', 'created'))) });
  mocks.retry.mockReturnValue({ unwrap: () => Promise.resolve([]) });
  mocks.photo.mockReturnValue({ unwrap: () => Promise.reject({ status: 404 }) });
  mocks.profile.mockReturnValue({ user, isLoading: false, isFetching: false, refetch: mocks.retry });
  readyReports();
  mocks.detail.mockImplementation((id: string) => ({ data: detail(report(id as 'draft', id)), isLoading: false, error: undefined, refetch: mocks.retry }));
});

describe('home', () => {
  it('offers sign-in, registration and gallery to guests without private stats', () => {
    mocks.profile.mockReturnValue({ user: null });
    mount(<WorldPage />, null);
    expect(link('Войти')).toHaveAttribute('href', '/login');
    expect(link('Создать аккаунт')).toHaveAttribute('href', '/register');
    expect(link('Все отчёты')).toHaveAttribute('href', '/gallery');
    expect(link('Общий каталог')).toHaveAttribute('href', '/embroidery/catalog');
    expect(screen.queryByRole('link', { name: 'Дневник вышивки' })).not.toBeInTheDocument();
    expect(screen.queryByText('Вы вышили')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1 })).toHaveClass('page-title');
    expect(document.querySelector('.welcome-heading')).toBeNull();
    expect(mocks.reports).toHaveBeenCalledWith(undefined, { skip: true });
  });
  it('shows the server total and greets the user', () => {
    mount(<WorldPage />);
    expect(screen.getByRole('heading', { name: 'Здравствуйте, Вилена!' })).toBeInTheDocument();
    expect(screen.getByText(/12\s345/)).toBeInTheDocument();
    expect(screen.getByText('Вы вышили')).toBeInTheDocument(); expect(screen.getByText('крестиков')).toBeInTheDocument();
    expect(screen.queryByText('Личное пространство')).not.toBeInTheDocument(); expect(screen.queryByText('Каждый стежок — часть вашей истории.')).not.toBeInTheDocument();
    expect(link('Мои отчёты')).toHaveAttribute('href', '/reports'); expect(link('Все отчёты')).toHaveAttribute('href', '/gallery');
    expect(mocks.reports).toHaveBeenCalledWith(undefined, { skip: false }); expect(mocks.create).not.toHaveBeenCalled();
  });
  it('places the local hero illustration beside the unchanged greeting as decoration', () => {
    mount(<WorldPage />);
    const greeting = screen.getByRole('heading', { name: 'Здравствуйте, Вилена!' });
    const hero = greeting.closest('.dashboard-welcome')!.querySelector('img')!;
    expect(hero).toHaveAttribute('src', '/images/watercolor/hero-background.webp');
    expect(hero).toHaveAttribute('alt', '');
    expect(hero).toHaveAttribute('aria-hidden', 'true');
    expect(hero).toHaveAttribute('loading', 'eager');
    expect(hero).toHaveAttribute('width', '1672');
    expect(hero).toHaveAttribute('height', '941');
    expect(hero.parentElement!.firstElementChild).toBe(hero);
    expect(greeting.closest('.workspace-hero__content')).toBeInTheDocument();
    expect(within(greeting).getByText('Вилена!')).toHaveClass('welcome-name');
    expect(greeting.querySelector('br')).toBeNull();
    expect(screen.getByText('Рады видеть тебя на платформе')).toHaveClass('welcome-description-line');
    expect(screen.getByText('для любителей вышивки ♡')).toHaveClass('welcome-description-line');
    expect(screen.queryByText('Стежок за стежком — в своём ритме. Продолжим вашу работу?')).not.toBeInTheDocument();
    expect(greeting.closest('.dashboard-welcome')).toHaveAttribute('data-long-greeting', 'false');
  });
  it('maps section illustrations to existing routes and opens the diary and keeps the boutique unavailable', () => {
    mount(<WorldPage />);
    const cards = [
      ['Мои отчёты', 'reports-clipboard.webp', '/reports'],
      ['Все отчёты', 'catalog-hoop.webp', '/gallery'],
      ['Цветочный бутик', 'flower-cart.webp', null],
      ['Дневник вышивки', 'embroidery-diary.webp', '/embroidery/my'],
      ['Общий каталог', 'catalog-hoop.webp', '/embroidery/catalog'],
    ] as const;
    for (const [title, file, destination] of cards) {
      const card = screen.getByRole('heading', { name: title }).closest<HTMLElement>('.home-section-card')!;
      const image = card.querySelector('img')!;
      expect(image).toHaveAttribute('src', `/images/watercolor/${file}`);
      expect(image).toHaveAttribute('alt', '');
      expect(image).toHaveAttribute('aria-hidden', 'true');
      expect(image).toHaveAttribute('loading', 'lazy');
      expect(image).toHaveAttribute('width', '128');
      expect(image).toHaveAttribute('height', '128');
      if (destination) expect(within(screen.getByRole('region', { name: 'Ваше пространство' })).getByRole('link', { name: title })).toHaveAttribute('href', destination);
      else {
        expect(within(card).getByText('Скоро')).toBeInTheDocument();
        expect(card).not.toHaveAttribute('href');
        expect(within(card).queryByRole('button')).not.toBeInTheDocument();
      }
    }
    expect(document.querySelector('.home-section-card img[src$="embroidery-diary.webp"]')).toBeInTheDocument();
  });
  it('updates the greeting from current /me firstName without using the public nickname', () => {
    const view = mount(<WorldPage />);
    mocks.profile.mockReturnValue({ user: { ...user, firstName: 'Анна', username: 'Публичный_ник' } });
    view.rerender(<Provider store={configureStore({ reducer: { auth }, preloadedState: { auth: { user, status: 'authenticated' as const, error: null } } })}><MemoryRouter><WorldPage /></MemoryRouter></Provider>);
    expect(screen.getByRole('heading', { name: 'Здравствуйте, Анна!' })).toBeInTheDocument();
    expect(screen.queryByText(/Здравствуйте, Публичный_ник/)).not.toBeInTheDocument();
  });
  it('keeps a long Cyrillic greeting intact and limits decorative typography to the page title', () => {
    const firstName = 'Александра-Екатерина ДлинноеИмяБезПробелов';
    mocks.profile.mockReturnValue({ user: { ...user, firstName } });
    mount(<WorldPage />);
    const greeting = screen.getByRole('heading', { name: `Здравствуйте, ${firstName}!` });
    expect(greeting).toHaveClass('welcome-heading');
    expect(greeting.closest('.dashboard-welcome')).toHaveAttribute('data-long-greeting', 'true');
    expect(document.querySelectorAll('.welcome-heading')).toHaveLength(1);
    for (const name of ['Ваше пространство', 'Мои отчёты', 'Все отчёты', 'Кодовое слово']) {
      expect(screen.getByRole('heading', { name })).not.toHaveClass('welcome-heading');
    }
    expect(screen.getByText(/12\s345/)).toBeInTheDocument();
  });
  it('uses the same stat card content for real stitches and own reports', () => {
    mocks.profile.mockReturnValue({ user: { ...user, totalStitches: Number.MAX_SAFE_INTEGER } });
    readyReports([report('pending'), report('inReview'), report('approved')]);
    mount(<WorldPage />);
    const stitches = screen.getByRole('heading', { name: 'Вы вышили' }).closest<HTMLElement>('.stat-card')!;
    const waiting = link('На проверке 2 отчёта');
    expect(stitches).toHaveAttribute('data-theme', 'neutral');
    expect(waiting).toHaveAttribute('data-theme', 'lavender');
    expect(stitches.className).toBe(waiting.className);
    expect(Array.from(stitches.children).map(child => child.className)).toEqual(Array.from(waiting.children).map(child => child.className));
    expect(within(stitches).getByText(/9\s007\s199\s254\s740\s991/)).toBeInTheDocument();
    expect(waiting).toHaveAttribute('href', '/reports');
  });
  it('continues the existing draft even when it is not the first report', () => {
    readyReports([report('approved'), report('draft', 'saved-draft')]);
    mount(<><WorldPage /><CurrentPath /></>);
    expect(link('Сдать отчёт')).toHaveAttribute('href', '/reports/saved-draft');
    expect(screen.getByText('Слово saved-draft')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Получить кодовое слово' })).not.toBeInTheDocument();
    fireEvent.click(link('Сдать отчёт')); expect(screen.getByTestId('current-path')).toHaveTextContent('/reports/saved-draft'); expect(mocks.create).not.toHaveBeenCalled();
  });
  it('creates the code word on home without going to /reports/new', async () => {
    readyReports([report('rejected')]); mount(<><WorldPage /><CurrentPath /></>);
    expect(screen.getByRole('button', { name: 'Получить кодовое слово' })).toBeEnabled(); expect(document.querySelector('a[href="/reports/new"]')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Получить кодовое слово' })); await screen.findByText('Слово created');
    expect(screen.getByTestId('current-path').textContent).toBe('/'); expect(mocks.create).toHaveBeenCalledOnce();
  });
  it('counts multiple pending and in-review reports', () => {
    readyReports([report('pending', 'one'), report('pending', 'two'), report('inReview'), report('approved')]);
    mount(<WorldPage />); expect(screen.getByText('3')).toBeInTheDocument();
    expect(link('На проверке 3 отчёта')).toHaveAttribute('href', '/reports');
    expect(screen.getByRole('button', { name: 'Получить кодовое слово' })).toBeEnabled();
  });
  it.each([[1, 'крестик'], [2, 'крестика'], [5, 'крестиков'], [11, 'крестиков'], [21, 'крестик']] as const)('labels %i server stitches as %s', (totalStitches, noun) => {
    mocks.profile.mockReturnValue({ user: { ...user, totalStitches } }); mount(<WorldPage />);
    const card = screen.getByRole('heading', { name: 'Вы вышили' }).closest('article')!;
    expect(within(card).getByText(String(totalStitches))).toBeInTheDocument(); expect(within(card).getByText(noun)).toBeInTheDocument();
  });
  it.each([[0, 'отчётов'], [1, 'отчёт'], [2, 'отчёта'], [5, 'отчётов'], [11, 'отчётов'], [21, 'отчёт']] as const)('links the waiting card for %i own reports', (count, noun) => {
    readyReports([...Array.from({ length: count }, (_, i) => report(i % 2 ? 'pending' : 'inReview', String(i))), report('approved'), report('rejected'), report('draft')]);
    mount(<><WorldPage /><CurrentPath /></>); fireEvent.click(link(`На проверке ${count} ${noun}`));
    expect(screen.getByTestId('current-path')).toHaveTextContent('/reports');
    expect(mocks.create).not.toHaveBeenCalled();
  });
  it.each(['reviewer', 'admin'] as const)('does not duplicate review navigation in home content for %s', role => {
    const reviewer = { ...user, role }; mocks.profile.mockReturnValue({ user: reviewer });
    mount(<WorldPage />, reviewer); expect(document.querySelector('a[href="/review"]')).toBeNull();
  });
  it('does not offer review to an ordinary user', () => {
    mount(<WorldPage />); expect(screen.queryByRole('link', { name: 'Проверить отчёты' })).not.toBeInTheDocument();
  });
  it('shows future sections without active buttons or links', () => {
    mount(<WorldPage />);
    for (const title of ['Цветочный бутик']) {
      const card = screen.getByRole('heading', { name: title }).closest('article')!;
      expect(within(card).queryByRole('button')).not.toBeInTheDocument(); expect(within(card).queryByRole('link')).not.toBeInTheDocument();
    }
  });
  it('groups the draft before existing sections and preserves accessible card destinations', () => {
    mount(<WorldPage />);
    const sections = screen.getByRole('region', { name: 'Ваше пространство' });
    expect(within(sections).getAllByRole('link').map(item => item.getAttribute('href'))).toEqual(['/reports', '/gallery', '/embroidery/my', '/embroidery/catalog']);
    expect(within(sections).getByRole('link', { name: 'Мои отчёты' })).toContainElement(screen.getByRole('heading', { name: 'Мои отчёты' }));
    expect(within(sections).getAllByText('Скоро')).toHaveLength(1);
    const draft = screen.getByRole('region', { name: 'Продолжим вышивать' });
    expect(within(draft).getByRole('link', { name: 'Сдать отчёт' })).toHaveAttribute('href', '/reports/draft');
    expect(draft.compareDocumentPosition(sections) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
  it('waits for restoration instead of showing private controls', () => {
    mocks.profile.mockReturnValue({ user: null }); mount(<WorldPage />, null, 'loading');
    expect(screen.getByRole('status')).toBeInTheDocument(); expect(screen.queryByRole('link', { name: 'Получить кодовое слово' })).not.toBeInTheDocument();
  });
  it('does not offer a new report while checking the draft', () => {
    mocks.reports.mockReturnValue({ isLoading: true }); mount(<WorldPage />);
    expect(screen.getByText('Проверяем текущий черновик…')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Получить кодовое слово' })).not.toBeInTheDocument();
  });
  it('does not invent a zero count or a missing draft after an API error', () => {
    mocks.reports.mockReturnValue({ error: { status: 503 }, refetch: mocks.retry }); mount(<WorldPage />);
    expect(screen.getByText('—')).toBeInTheDocument(); expect(screen.queryByRole('link', { name: 'Получить кодовое слово' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Повторить' })); expect(mocks.retry).toHaveBeenCalledOnce();
  });
});

describe('profile', () => {
  it('uses the interface page title and keeps decorative headings off working pages', () => {
    mount(<ProfilePage />);
    expect(screen.getByRole('heading', { name: 'Мой профиль' })).toHaveClass('page-title');
    expect(document.querySelector('.welcome-heading')).toBeNull();
  });
  it('shows Telegram-only account without email or verification controls', () => {
    const telegram = { ...user, username: null, hasPassword: false, email: null, emailVerifiedAt: null };
    mocks.profile.mockReturnValue({ user: telegram }); mount(<ProfilePage />, telegram);
    expect(screen.queryByText('Способ авторизации')).not.toBeInTheDocument();
    expect(screen.queryByText('Подтверждение почты')).not.toBeInTheDocument();
    expect(screen.queryByText(/12\s345/)).not.toBeInTheDocument();
    expect(screen.queryByRole('form', { name: 'Смена пароля' })).not.toBeInTheDocument();
    expect(screen.queryByText(user.id)).not.toBeInTheDocument();
  });
  it('shows role, creation date and verified email', () => {
    mount(<ProfilePage />); expect(screen.getByText(user.email!)).toBeInTheDocument(); expect(screen.queryByText('Способ авторизации')).not.toBeInTheDocument();
    expect(screen.getByText(/1 января 2026/)).toBeInTheDocument(); expect(screen.getByText('Участник', { selector: 'p' })).toBeInTheDocument(); expect(screen.queryByText('Роль')).not.toBeInTheDocument();
  });
  it('offers verification only for an unverified existing email', () => {
    mocks.profile.mockReturnValue({ user: { ...user, emailVerifiedAt: null } }); mount(<ProfilePage />);
    expect(link('Подтвердить почту')).toHaveAttribute('href', '/auth/resend-verification');
  });
  it('uses the existing sign-out flow', () => {
    mount(<ProfilePage />); fireEvent.click(screen.getByRole('button', { name: 'Выйти из аккаунта' })); expect(mocks.logout).toHaveBeenCalledOnce();
  });
  it('keeps available user data visible and offers retry on a refresh error', () => {
    mocks.profile.mockReturnValue({ user, error: { status: 503 }, refetch: mocks.retry }); mount(<ProfilePage />);
    expect(screen.getByText(user.email!)).toBeInTheDocument(); fireEvent.click(screen.getByRole('button', { name: 'Повторить' })); expect(mocks.retry).toHaveBeenCalledOnce();
  });
});

describe('my reports', () => {
  it('renders all five statuses in the server order with appropriate actions', () => {
    const reports = (['draft', 'pending', 'inReview', 'approved', 'rejected'] as const).map(status => report(status));
    readyReports(reports); mount(<ReportsPage />);
    expect(screen.getAllByRole('article').map(article => article.getAttribute('aria-label'))).toEqual(reports.map(item => `Отчёт: ${item.codeWord}`));
    for (const item of reports) {
      const card = within(screen.getByRole('article', { name: `Отчёт: ${item.codeWord}` }));
      expect(card.getByText('250 крестиков')).toBeInTheDocument();
      const action = item.status === 'draft' ? 'Продолжить отчёт' : item.status === 'rejected' ? 'Исправить отчёт' : 'Посмотреть отчёт';
      expect(card.getByRole('link', { name: action })).toHaveAttribute('href', `/reports/${item.id}`);
      if (['pending', 'inReview', 'approved'].includes(item.status)) {
        expect(card.queryByRole('link', { name: /Продолжить|Исправить/ })).not.toBeInTheDocument();
      }
    }
    expect(screen.getByText('На проверке')).toBeInTheDocument(); expect(screen.getByText('Подтверждён', { selector: '.report-status' })).toBeInTheDocument(); expect(screen.getByText('Отклонён')).toBeInTheDocument();
    expect(screen.getByText('Не видно кодовое слово')).toBeInTheDocument();
    expect(screen.getByText('Подтверждён', { selector: '.report-date > span' }).nextElementSibling).toHaveAttribute('datetime', '2026-11-16T12:00:00Z');
    expect(screen.queryByRole('button', { name: /Удалить/ })).not.toBeInTheDocument();
  });
  it('does not let stale detail cache restore an edit action after the list status changes', () => {
    readyReports([report('approved', 'changed')]);
    mocks.detail.mockReturnValue({ data: detail(report('draft', 'changed')) });
    mount(<ReportsPage />);
    const card = within(screen.getByRole('article'));
    expect(card.getByText('Подтверждён')).toBeInTheDocument();
    expect(card.getByRole('link', { name: 'Посмотреть отчёт' })).toHaveAttribute('href', '/reports/changed');
    expect(card.queryByRole('link', { name: 'Продолжить отчёт' })).not.toBeInTheDocument();
  });
  it('shows a short empty state without a duplicate report entry', () => {
    readyReports([]); mount(<ReportsPage />); expect(screen.getByText('Пока нет отчётов.')).toBeInTheDocument(); expect(screen.queryByRole('link', { name: 'Сдать отчёт' })).not.toBeInTheDocument(); expect(screen.queryByText('Следующий шаг — ваш отчёт')).not.toBeInTheDocument();
  });
  it('shows loading without fake reports', () => {
    mocks.reports.mockReturnValue({ isLoading: true }); mount(<ReportsPage />); expect(screen.getByRole('status')).toHaveTextContent('Загружаем ваши отчёты'); expect(screen.queryByRole('article')).not.toBeInTheDocument();
  });
  it('shows list errors with retry', () => {
    mocks.reports.mockReturnValue({ error: { status: 0 }, refetch: mocks.retry }); mount(<ReportsPage />);
    expect(screen.getByRole('alert')).toHaveTextContent('соединение'); fireEvent.click(screen.getByRole('button', { name: 'Повторить' })); expect(mocks.retry).toHaveBeenCalledOnce();
  });
  it('preserves summary fields when detail metadata is unavailable', () => {
    mocks.detail.mockReturnValue({ error: { status: 404 }, refetch: mocks.retry }); mount(<ReportsPage />);
    expect(screen.getByRole('article')).toHaveTextContent('Слово draft'); expect(screen.getByRole('article')).toHaveTextContent('250');
    expect(screen.getByRole('alert')).toHaveTextContent('Дата и комментарий недоступны');
    fireEvent.click(screen.getByRole('button', { name: 'Повторить загрузку подробностей' })); expect(mocks.retry).toHaveBeenCalledOnce();
  });
  it('limits metadata requests to the visible page without server query parameters', () => {
    const reports = Array.from({ length: 11 }, (_, index) => report('pending', `item-${index}`)); readyReports(reports);
    mocks.detail.mockImplementation((id: string) => ({ data: detail(report('pending', id)) })); mount(<ReportsPage />);
    expect(screen.getAllByRole('article')).toHaveLength(10); expect(mocks.reports).toHaveBeenCalledWith();
    fireEvent.click(screen.getByRole('button', { name: 'Следующая страница отчётов' }));
    expect(screen.getAllByRole('article')).toHaveLength(1); expect(screen.getByRole('article')).toHaveTextContent('Слово item-10');
  });
});

describe('report entry routes', () => {
  it('redirects a new report route to the existing draft', async () => {
    readyReports([report('draft', 'existing')]);
    mount(<Routes><Route path="/" element={<NewReportPage />} /><Route path="/reports/existing" element={<p>Existing draft</p>} /></Routes>);
    expect(await screen.findByText('Existing draft')).toBeInTheDocument();
  });
  it.each(['pending', 'inReview', 'approved'] as const)('has no editor for %s detail', async status => {
    mocks.detail.mockReturnValue({ data: detail(report(status)) }); await act(async () => { mount(<ReportPage />); });
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument(); expect(screen.queryByRole('button', { name: /Исправить|Сохранить|Отправить/ })).not.toBeInTheDocument();
  });
});
