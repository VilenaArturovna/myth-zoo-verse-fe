import { describe, expect, it, vi } from 'vitest';
import { safeApiMessage } from './apiErrors';
import { createSessionClient } from '@/auth/session';
import { embroideryError } from '@/embroidery/model';
import { historyError } from '@/embroidery/lifecycle';

describe('safe embroidery errors through the existing transport', () => {
  it.each(['Дата нарушает хронологию переходов', 'Дневник доступен только у проекта в процессе', 'Суммарная готовность с учётом начального прогресса не может превышать 100%'])('preserves an established domain message: %s', message => {
    expect(safeApiMessage(400, { message })).toBe(message); expect(embroideryError({ status: 400, message })).toBe(message); expect(historyError({ status: 400, message })).toBe(message);
  });
  it('translates Nest ValidationPipe arrays without echoing values', () => {
    const message = safeApiMessage(400, { message: ['deltaCrosses must be an integer number', 'reportDate must be a valid ISO 8601 date string'] });
    expect(message).toBe('Проверьте поле «Крестики». Проверьте поле «Дата записи».'); expect(embroideryError({ status: 400, message })).toBe(message);
  });
  it.each([
    [500, { message: 'Дата нарушает хронологию переходов', stack: 'stack' }],
    [400, { message: 'SQL: select * from users; password=secret' }],
    [409, { message: 'S3_ACCESS_KEY=secret' }],
    [400, { message: ['deltaCrosses must be an integer', 'connection password secret'] }],
    [400, { stack: 'PostgreSQL stack trace' }],
    [400, { message: { internal: 'secret' } }],
  ])('uses a fallback for unsafe or unknown payloads %s', (status, payload) => { expect(safeApiMessage(status as number, payload)).toBeUndefined(); });
  it('carries a safe message in ApiError while preserving status and code', async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify({ code: 'EMBROIDERY_PERCENTAGE_LIMIT_EXCEEDED', message: 'Суммарная готовность с учётом начального прогресса не может превышать 100%' }), { status: 400 }));
    const client = createSessionClient('https://api.test', fetcher);
    await expect(client.raw('/embroidery/projects/p/entries')).rejects.toMatchObject({ status: 400, code: 'EMBROIDERY_PERCENTAGE_LIMIT_EXCEEDED', safeMessage: 'Суммарная готовность с учётом начального прогресса не может превышать 100%' });
  });
  it('does not introduce backend messages into authentication errors', async () => {
    const client = createSessionClient('https://api.test', vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify({ message: 'Дата нарушает хронологию переходов' }), { status: 400 })));
    await expect(client.raw('/auth/login')).rejects.toMatchObject({ status: 400, safeMessage: undefined });
  });
});
