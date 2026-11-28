import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { CodeWord } from './CodeWord';
afterEach(() => vi.unstubAllGlobals());
describe('code word', () => {
  it('copies exactly the backend word without editing controls', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined); vi.stubGlobal('navigator', { clipboard: { writeText } }); render(<CodeWord word="Незабудка" />);
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Скопировать кодовое слово' })); });
    expect(writeText).toHaveBeenCalledWith('Незабудка'); expect(screen.getByRole('button')).toHaveTextContent(''); expect(screen.queryByText('Скопировать')).not.toBeInTheDocument(); expect(screen.getByRole('status')).toHaveTextContent('скопировано'); expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(screen.getByText('Незабудка').nextElementSibling).toBe(screen.getByRole('button'));
    expect(screen.getByText('Незабудка').parentElement).toHaveClass('code-word-inline');
    expect(screen.getByRole('region')).toHaveClass('workspace-card');
  });
  it('omits the copy action when copying is disabled', () => {
    render(<CodeWord word="Прежнее слово" copyable={false} />); expect(screen.getByText('Прежнее слово')).toBeInTheDocument(); expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
  it('handles unavailable clipboard', async () => {
    vi.stubGlobal('navigator', {}); render(<CodeWord word="Незабудка" />); await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Скопировать кодовое слово' })); });
    expect(screen.getByRole('status')).toHaveTextContent('вручную');
  });
});
