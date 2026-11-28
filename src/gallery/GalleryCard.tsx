import { memo } from 'react';
import { Link } from 'react-router';
import { Button } from '@/components/ui/button';
import { formatCrosses } from '@/lib/format';
import { GalleryPhoto } from './GalleryPhoto';
import { GalleryPeople } from './GalleryPeople';
import { useRefreshGalleryPhotoMutation } from './api';
import { photoUrl, publicReportPath, type GalleryItem, type GalleryFilter, type GalleryPhotoType } from './model';
import { useRetention } from './useRetention';

export const GalleryCard = memo(function GalleryCard({ report, filter, receivedAt, eager = false }: { report: GalleryItem; filter: GalleryFilter; receivedAt?: number; eager?: boolean }) {
  const expired = useRetention(report.approvedAt);
  const [refresh] = useRefreshGalleryPhotoMutation();
  const retry = async (photo: GalleryPhotoType) => (await refresh({ id: report.id, photo, list: filter }).unwrap()).url;
  return <article className="gallery-card workspace-card" aria-label="Подтверждённый отчёт">
    {report.codeWord && <h2>{report.codeWord}</h2>}
    <p className="metric-value">{formatCrosses(report.stitchesNormalized)}</p>
    <GalleryPeople author={report.authorUsername} reviewer={report.reviewerUsername} />
    {expired ? <p className="field-hint">Фотографии больше недоступны.</p> : <div className="gallery-card-photos">
      <GalleryPhoto url={photoUrl(report, 'start', true)} label="Стартовое фото" onRefresh={() => retry('start')} receivedAt={receivedAt} eager={eager} />
      <GalleryPhoto url={photoUrl(report, 'finish', true)} label="Финишное фото" onRefresh={() => retry('finish')} receivedAt={receivedAt} eager={eager} />
    </div>}
    <Button variant="outline" asChild><Link to={publicReportPath(report.id, filter.page, filter.authorId)}>Посмотреть отчёт</Link></Button>
  </article>;
});
