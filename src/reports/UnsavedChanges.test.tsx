import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { createMemoryRouter, Link, RouterProvider } from 'react-router';
import { UnsavedChanges } from './UnsavedChanges';
function mount(when: boolean, onSubmit = () => {}) {
  const router = createMemoryRouter([
    { path: '/', element: <form onSubmit={event => { event.preventDefault(); onSubmit(); }}><UnsavedChanges when={when} /><Link to="/other">Уйти</Link></form> },
    { path: '/other', element: <p>Другая страница</p> },
  ]);
  return render(<RouterProvider router={router} />);
}
describe('unsaved changes warning', () => {
  it('blocks closing the tab only when there are unsaved changes', () => {
    const { unmount } = mount(true); const event = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(event); expect(event.defaultPrevented).toBe(true);
    unmount(); const cleanEvent = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(cleanEvent); expect(cleanEvent.defaultPrevented).toBe(false);
  });
  it('allows staying or explicitly leaving after a route warning', async () => {
    const submit = vi.fn(); mount(true, submit); await act(async () => { fireEvent.click(screen.getByRole('link', { name: 'Уйти' })); });
    expect(screen.getByRole('alertdialog')).toHaveTextContent('несохранённые');
    fireEvent.click(screen.getByRole('button', { name: 'Остаться' })); expect(screen.queryByText('Другая страница')).not.toBeInTheDocument(); expect(submit).not.toHaveBeenCalled();
    await act(async () => { fireEvent.click(screen.getByRole('link', { name: 'Уйти' })); });
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Уйти без сохранения' })); });
    expect(screen.getByText('Другая страница')).toBeInTheDocument();
  });
  it('does not interrupt navigation after changes are saved', async () => {
    mount(false); await act(async () => { fireEvent.click(screen.getByRole('link', { name: 'Уйти' })); }); expect(screen.getByText('Другая страница')).toBeInTheDocument();
  });
});
