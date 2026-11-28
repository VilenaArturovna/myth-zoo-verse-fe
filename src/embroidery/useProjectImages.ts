import { useEmbroideryCoverQuery, useEmbroideryPhotosQuery } from './api';
import { isPhotoExpired } from './photoModel';
import { usePublicEmbroideryCoverQuery, usePublicEmbroideryPhotosQuery } from './catalogApi';

export function useProjectImages(id: string, publicAccess = false) {
  const ownCover = useEmbroideryCoverQuery(id, { skip: publicAccess, refetchOnMountOrArgChange: 60 });
  const ownPhotos = useEmbroideryPhotosQuery(id, { skip: publicAccess, refetchOnMountOrArgChange: 60 });
  const publicCover = usePublicEmbroideryCoverQuery(id, { skip: !publicAccess, refetchOnMountOrArgChange: 60 });
  const publicPhotos = usePublicEmbroideryPhotosQuery(id, { skip: !publicAccess, refetchOnMountOrArgChange: 60 });
  const cover = publicAccess ? publicCover : ownCover;
  const photos = publicAccess ? publicPhotos : ownPhotos;
  const images = [...(!cover.error && cover.currentData ? [cover.currentData] : []), ...(!photos.error ? photos.currentData?.data ?? [] : [])];
  async function refresh() {
    // Both links come from the existing read endpoints; the original file is never uploaded again.
    await Promise.all([cover.refetch().unwrap(), photos.refetch().unwrap()]);
  }
  async function prepareOpen() {
    if (images.some(photo => isPhotoExpired(photo))) await refresh();
  }
  return { cover, photos, images, refresh, prepareOpen };
}
