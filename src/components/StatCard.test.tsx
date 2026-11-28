import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { StatCard } from './StatCard';
import { readFileSync } from 'node:fs';

const styles = readFileSync('src/components/StatCard.css', 'utf8');

let stylesheet: HTMLStyleElement;
beforeEach(() => {
  stylesheet = document.createElement('style');
  stylesheet.textContent = styles;
  document.head.append(stylesheet);
});
afterEach(() => stylesheet.remove());

describe('StatCard', () => {
  it('changes the theme and matching sprig without changing content or structure', () => {
    const { rerender } = render(<StatCard title="Вы вышили" value={12345} caption="крестиков" theme="neutral" />);
    const card = screen.getByRole('article');
    const markup = Array.from(card.children).filter(child => child.tagName !== 'IMG').map(child => child.outerHTML);
    expect(card).toHaveAttribute('data-theme', 'neutral');
    rerender(<StatCard title="Вы вышили" value={12345} caption="крестиков" theme="lavender" />);
    expect(card).toHaveAttribute('data-theme', 'lavender');
    expect(Array.from(card.children).filter(child => child.tagName !== 'IMG').map(child => child.outerHTML)).toEqual(markup);
  });
  it('keeps identical geometry and numeric styles for linked and neutral cards', () => {
    render(<MemoryRouter>
      <StatCard title="Вы вышили" value={12345} caption="крестиков" theme="neutral" />
      <StatCard title="На проверке" value={3} caption="отчёта" theme="lavender" to="/reports" />
    </MemoryRouter>);
    const cards = [screen.getByRole('article'), screen.getByRole('link')];
    expect(cards.map(card => Array.from(card.children).map(child => child.tagName))).toEqual([['H2', 'P', 'P', 'IMG'], ['H2', 'P', 'P', 'IMG']]);
    for (const selector of ['', ' .stat-card-title', ' .stat-card-value', ' .stat-card-caption']) {
      const computed = cards.map(card => getComputedStyle(selector ? card.querySelector(selector.trim())! : card));
      for (const property of ['padding', 'font-size', 'font-weight', 'line-height', 'row-gap', 'grid-template-rows', 'border-radius', 'border-width', 'overflow-wrap']) {
        expect(computed[0].getPropertyValue(property), `${selector}: ${property}`).toBe(computed[1].getPropertyValue(property));
      }
    }
    expect(getComputedStyle(cards[0].querySelector('.stat-card-value')!).fontVariantNumeric).toBe('tabular-nums');
  });
  it.each([['neutral', 'left'], ['lavender', 'right']] as const)('uses a decorative local sprig for the %s theme', (theme, side) => {
    const { container } = render(<StatCard title="Статистика" value={1} caption="Подпись" theme={theme} />);
    const sprig = container.querySelector('img')!;
    expect(sprig).toHaveAttribute('src', `/images/watercolor/lavender-${side}.webp`);
    expect(sprig).toHaveAttribute('alt', '');
    expect(sprig).toHaveAttribute('aria-hidden', 'true');
    expect(sprig).toHaveAttribute('loading', 'lazy');
    expect(sprig).toHaveAttribute('width', '88');
    expect(sprig).toHaveAttribute('height', '44');
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });
  it('keeps a large server value intact and allows wrapping within the card', () => {
    render(<StatCard title="Вы вышили" value={Number.MAX_SAFE_INTEGER} caption="крестик" theme="neutral" />);
    const value = within(screen.getByRole('article')).getByText(/9\s007\s199\s254\s740\s991/);
    expect(value).toHaveClass('stat-card-value');
    expect(getComputedStyle(screen.getByRole('article')).overflowWrap).toBe('anywhere');
  });
  it('preserves the reports destination and an unavailable value without inventing zero', () => {
    render(<MemoryRouter><StatCard title="На проверке" value={null} caption="Не удалось загрузить отчёты" theme="lavender" to="/reports" /></MemoryRouter>);
    const card = screen.getByRole('link', { name: 'На проверке — Не удалось загрузить отчёты' });
    expect(card).toHaveAttribute('href', '/reports');
    expect(within(card).queryByText('0')).not.toBeInTheDocument();
  });
});
