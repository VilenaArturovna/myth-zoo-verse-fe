import type { GalleryItem, GalleryPage } from './model';
export function item(id = 'public-report'): GalleryItem {
  return {
    id, authorId: '11111111-1111-4111-8111-111111111111', authorUsername: 'Вилена', reviewerUsername: 'Проверяющий', codeWord: `Слово ${id}`, createdAt: new Date(Date.now() - 172800000).toISOString(), submittedAt: new Date(Date.now() - 90000000).toISOString(), approvedAt: new Date(Date.now() - 86400000).toISOString(),
    crosses: 100, halfCrosses: 20, backstitch: 10, petits: 15, beads: 3, stitchesNormalized: 127,
    startPhotoUrl: `https://storage.test/${id}/start?temporary=one`,
    finishPhotoUrl: `https://storage.test/${id}/finish?temporary=one`,
    startThumbnailUrl: `https://storage.test/${id}/start-thumb?temporary=one`,
    finishThumbnailUrl: `https://storage.test/${id}/finish-thumb?temporary=one`,
    sagaScreenshotUrl: `https://storage.test/${id}/screenshot?temporary=one`,
  };
}
export function page(data = [item()], pageNumber = 1, total = data.length): GalleryPage {
  return { data, page: pageNumber, total, limit: 12 };
}
