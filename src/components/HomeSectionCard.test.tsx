import { expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { HomeSectionCard } from './HomeSectionCard';

it('keeps a card link accessible by its title and retains its functional arrow', () => {
  render(<MemoryRouter><HomeSectionCard title="Мои отчёты" description="Описание" theme="lavender" illustration="/images/watercolor/reports-clipboard.webp" to="/reports" /></MemoryRouter>);
  const card = screen.getByRole('link', { name: 'Мои отчёты' });
  expect(card).toHaveAttribute('href', '/reports');
  expect(Array.from(card.children)).toEqual([card.querySelector('img'), card.querySelector('.home-section-copy'), card.querySelector('.section-arrow')]);
  expect(card.querySelector('img')).toHaveAttribute('loading', 'lazy');
  expect(card.querySelector('.section-arrow')).toHaveAttribute('aria-hidden', 'true');
  expect(screen.queryByRole('img')).not.toBeInTheDocument();
});
it('supports an unavailable section without an illustration or invented navigation', () => {
  render(<HomeSectionCard title="Дневник вышивки" description="Описание" theme="neutral" comingSoon />);
  expect(screen.getByText('Скоро')).toBeInTheDocument();
  expect(screen.getByRole('article')).toHaveAttribute('data-illustrated', 'false');
  expect(document.querySelector('img, a, button')).toBeNull();
});
