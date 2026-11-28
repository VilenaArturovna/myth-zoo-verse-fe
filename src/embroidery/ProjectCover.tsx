import { useState } from 'react';
import { Link } from 'react-router';
import { Button } from '@/components/ui/button';
import { useEmbroideryCoverQuery } from './api';

export function ProjectCover({ projectId, coverId, title }: { projectId: string; coverId: string; title: string }) {
  const cover = useEmbroideryCoverQuery({ projectId, coverId }, { refetchOnMountOrArgChange: true });
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const url = cover.currentData?.thumbnailUrl;
  const failed = !!cover.error || (!!url && failedUrl === url);
  return <div className="embroidery-cover-preview">
    <Link to={`/embroidery/projects/${encodeURIComponent(projectId)}`} aria-label={`Открыть вышивку «${title}»`}>{url && !failed ? <img src={url} alt={`Обложка вышивки «${title}»`} loading="lazy" referrerPolicy="no-referrer" onError={() => setFailedUrl(url)} /> : <div className="embroidery-cover"><span>{title}</span></div>}</Link>
    {cover.isFetching && <span role="status" className="field-hint">Загружаем обложку…</span>}
    {failed && <Button type="button" variant="outline" disabled={cover.isFetching} onClick={async () => { await cover.refetch(); setFailedUrl(null); }}>Обновить обложку</Button>}
  </div>;
}
