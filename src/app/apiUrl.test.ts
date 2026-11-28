import { describe, expect, it } from 'vitest';
import { apiBaseUrl } from './apiUrl';
describe('API base URL', () => {
  it('uses the same-origin dev proxy by default', () => { expect(apiBaseUrl(undefined, true)).toBe('/api'); });
  it('leaves the production fallback unchanged', () => { expect(apiBaseUrl(undefined, false)).toBe('http://localhost:3000'); });
  it('preserves an explicit production API URL', () => { expect(apiBaseUrl('https://backend.example.com/', false)).toBe('https://backend.example.com'); });
  it('preserves an explicit same-origin production root', () => { expect(apiBaseUrl('/', false)).toBe(''); });
  it('does not duplicate the dev prefix', () => { expect(`${apiBaseUrl('/api/', true)}/auth/telegram/start`).toBe('/api/auth/telegram/start'); });
});
