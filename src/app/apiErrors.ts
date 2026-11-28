// Only established user-facing domain messages cross the transport boundary.
// Unknown database/storage errors and exception details always use the UI fallback.
const domainMessages = new Set([
  'Дата записи попадает вне периода работы над проектом',
  'Дневник доступен только у проекта в процессе',
  'Изменение оставляет запись в запрещённом периоде',
  'Дата нарушает хронологию переходов',
  'Некорректная дата', 'Некорректная календарная дата', 'Дата не может быть в будущем',
  'Завершение раньше начала', 'Завершение не может быть раньше начала',
  'Для события необходима фактическая дата', 'Дата завершения изменяется в карточке проекта',
  'Для завершённого переходом проекта требуется точная дата',
  'Начальный прогресс завершённой работы нельзя менять',
  'Для процентного учёта нельзя указывать количество стежков',
  'Для учёта стежков нельзя указывать процентный прирост',
  'Процентные данные проекта превышают 100%',
  'Суммарная готовность не может превышать 100%',
  'Суммарная готовность с учётом начального прогресса не может превышать 100%',
  'Укажите изменения записи', 'Начало диапазона позже окончания',
  'Для диапазона укажите from и to без date',
]);
const fieldLabels: Record<string, string> = {
  reportDate: 'Дата записи', effectiveDate: 'Дата перехода', deltaCrosses: 'Крестики', deltaHalfCrosses: 'Полукрестики',
  deltaPetits: 'Петиты', deltaBeads: 'Бисер', deltaBackstitch: 'Бэкстич', deltaPercentage: 'Прирост готовности', minutes: 'Затраченное время',
};
export function safeApiMessage(status: number, data: unknown): string | undefined {
  if (![400, 409, 422].includes(status) || !data || typeof data !== 'object' || !('message' in data)) return;
  const raw = data.message;
  const messages = Array.isArray(raw) ? raw : [raw];
  if (!messages.length || messages.length > 20) return;
  const safe: string[] = [];
  for (const message of messages) {
    if (typeof message !== 'string' || message.length > 300) return;
    if (domainMessages.has(message)) { safe.push(message); continue; }
    const translated = message.match(/Проверьте поле «[^»]+»\./g);
    if (translated?.join(' ') === message && translated.every(part => Object.values(fieldLabels).some(label => part === `Проверьте поле «${label}».`))) { safe.push(message); continue; }
    // Nest ValidationPipe's standard constraint messages; never echo arbitrary values.
    const match = /^(\w+) (?:must be|must not be|must match|should not be empty)\b/.exec(message);
    if (match && fieldLabels[match[1]]) { safe.push(`Проверьте поле «${fieldLabels[match[1]]}».`); continue; }
    if (/^Проверьте поле «[^»]+»\.$/.test(message) && Object.values(fieldLabels).some(label => message === `Проверьте поле «${label}».`)) { safe.push(message); continue; }
    return;
  }
  return [...new Set(safe)].join(' ');
}
