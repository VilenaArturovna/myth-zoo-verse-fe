import { formatDateTime, formatReportInterval } from '@/lib/format';

interface Props {
  createdAt?: string | null;
  submittedAt?: string | null;
  approvedAt?: string | null;
  showInterval?: boolean;
  className?: string;
}
export function ReportDates({ createdAt, submittedAt, approvedAt, showInterval = false, className = '' }: Props) {
  const dates = [['Получено КС', createdAt], ['Отправлен', submittedAt], ['Подтверждён', approvedAt]] as const;
  const valid = dates.map(([label, value]) => ({ label, value, text: formatDateTime(value) })).filter(date => date.text !== null);
  if (valid.length === 0) return null;
  const interval = showInterval ? formatReportInterval(createdAt, submittedAt) : null;
  return <div className={`report-dates ${className}`} aria-label="Даты отчёта">
    {valid.map(({ label, value, text }) => <p className="report-date" key={label}><span>{label}</span><time dateTime={value!}>{text}</time></p>)}
    {interval && <p className="report-date report-interval"><span>До отправки</span><span>{interval}</span></p>}
  </div>;
}
