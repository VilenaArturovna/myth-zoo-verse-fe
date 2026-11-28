import { expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { AuthCard } from './AuthForm';
import { StatusPage } from './StatusPage';

it('uses the interface title on auth pages without styling form headings as decorative', () => {
  render(<AuthCard title="Восстановление пароля" description="Описание"><h2>Данные аккаунта</h2></AuthCard>);
  expect(screen.getByRole('heading', { name: 'Восстановление пароля' })).toHaveClass('page-title');
  expect(screen.getByRole('heading', { name: 'Данные аккаунта' })).not.toHaveClass('page-title', 'welcome-heading');
  expect(document.querySelector('.welcome-heading')).toBeNull();
});
it('keeps shared status page titles on the interface face', () => {
  render(<StatusPage title="Страница не найдена" description="Описание" />);
  expect(screen.getByRole('heading', { name: 'Страница не найдена' })).toHaveClass('page-title');
  expect(document.querySelector('.welcome-heading')).toBeNull();
});
