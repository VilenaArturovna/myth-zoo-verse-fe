import { Link, useParams, useSearchParams } from 'react-router';
import { Button } from '@/components/ui/button';
import { QueryError } from '@/components/QueryFeedback';
import { usePublicReportQuery, useRefreshGalleryPhotoMutation } from '@/gallery/api';
import { GalleryPhoto } from '@/gallery/GalleryPhoto';
import { GalleryPeople } from '@/gallery/GalleryPeople';
import { galleryError, galleryErrorStatus, galleryPage, galleryPath, GALLERY_FRESH_SECONDS, type GalleryItem, type GalleryPhotoType } from '@/gallery/model';
import { useRetention } from '@/gallery/useRetention';
import { StitchSummary } from '@/reports/StitchSummary';
import { ReportDates } from '@/reports/ReportDates';

function PublicReport({ report, receivedAt, back }: { report: GalleryItem; receivedAt?: number; back: string }) {
  const expired = useRetention(report.approvedAt);
  const [refresh] = useRefreshGalleryPhotoMutation();
  const retry = async (photo: GalleryPhotoType) => (await refresh({ id: report.id, photo }).unwrap()).url;
  if (expired) return <div className="gallery-empty"><p>Фотографии больше недоступны</p><Button asChild variant="outline"><Link to={back}>Вернуться ко всем отчётам</Link></Button></div>;
  return <div className="public-report">
    <section className="workspace-card public-report-summary" aria-label="Об отчёте">
      {report.codeWord && <h2>{report.codeWord}</h2>}
      <StitchSummary total={report.stitchesNormalized} values={report} />
      <GalleryPeople author={report.authorUsername} reviewer={report.reviewerUsername} />
      <ReportDates createdAt={report.createdAt} submittedAt={report.submittedAt} approvedAt={report.approvedAt} />
      <Button variant="outline" asChild><Link to={galleryPath(1, report.authorId)}>{report.authorUsername ? `Все отчёты @${report.authorUsername}` : 'Все отчёты автора'}</Link></Button>
    </section>
    <section className="workspace-card" aria-label="Фотографии отчёта"><div className="photo-grid gallery-detail-photos">
      <GalleryPhoto url={report.startPhotoUrl} label="Стартовое фото" onRefresh={() => retry('start')} receivedAt={receivedAt} eager enlarge />
      <GalleryPhoto url={report.finishPhotoUrl} label="Финишное фото" onRefresh={() => retry('finish')} receivedAt={receivedAt} enlarge />
      {report.sagaScreenshotUrl && <GalleryPhoto url={report.sagaScreenshotUrl} label="Скриншот Saga/Paradise" onRefresh={() => retry('screenshot')} receivedAt={receivedAt} enlarge />}
    </div></section>
  </div>;
}
export default function GalleryReportPage() {
  const { id = '' } = useParams();
  const [params] = useSearchParams();
  const back = galleryPath(galleryPage(params.get('page')), params.get('authorId') || undefined);
  const { currentData: data, error, isLoading, fulfilledTimeStamp, refetch, isFetching } = usePublicReportQuery(id, { skip: !id, refetchOnMountOrArgChange: GALLERY_FRESH_SECONDS });
  const unavailable = galleryErrorStatus(error) === 404;
  return <section className="page-section"><Link className="text-link text-sm" to={back}>← Вернуться ко всем отчётам</Link><h1 className="page-title gallery-detail-heading">Подтверждённая работа</h1>
    {unavailable ? <div className="gallery-empty"><p>Фотографии больше недоступны</p><Button asChild variant="outline"><Link to={back}>Вернуться ко всем отчётам</Link></Button></div>
      : error ? <QueryError title="Не удалось открыть публичный отчёт" error={error} message={galleryError(error)} retry={() => void refetch()} busy={isFetching} />
        : isLoading || !data ? <div className="gallery-detail-skeleton" role="status" aria-label="Загружаем работу"><div className="gallery-photo-skeleton" /></div>
          : <PublicReport key={id} report={data} receivedAt={fulfilledTimeStamp} back={back} />}
  </section>;
}
