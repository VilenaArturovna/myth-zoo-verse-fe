import { statuses, type Project, type Status } from './model';
export type PublicProject = Pick<Project,
  'id' | 'title' | 'trackingMode' | 'completedAt' | 'startedAt' | 'status' | 'article' | 'technique' | 'description' |
  'chartWidth' | 'chartHeight' | 'finishedWidthCm' | 'finishedHeightCm' | 'fabricType' | 'fabricCount' | 'fabricColor' |
  'colorCount' | 'threadManufacturer' | 'patternType' | 'totalCrosses' | 'totalHalfCrosses' | 'totalPetits' | 'totalBeads' | 'totalBackstitch' |
  'designer' | 'cover' | 'progressPercentage'
> & { author: { username: string | null; firstName: string | null } | null };
const publicFields = ['id', 'title', 'trackingMode', 'completedAt', 'startedAt', 'status', 'article', 'technique', 'description', 'chartWidth', 'chartHeight', 'finishedWidthCm', 'finishedHeightCm', 'fabricType', 'fabricCount', 'fabricColor', 'colorCount', 'threadManufacturer', 'patternType', 'totalCrosses', 'totalHalfCrosses', 'totalPetits', 'totalBeads', 'totalBackstitch', 'progressPercentage'] as const;
export function publicProject(value: PublicProject): PublicProject {
  // Public responses have a separate allowlist, never the owner's diary or account projection.
  return {
    ...Object.fromEntries(publicFields.map(key => [key, value[key]])) as Omit<PublicProject, 'author' | 'designer' | 'cover'>,
    author: value.author ? { username: value.author.username, firstName: value.author.firstName } : null,
    designer: value.designer ? { id: value.designer.id, name: value.designer.name } : null,
    cover: value.cover ? { id: value.cover.id, type: value.cover.type, width: value.cover.width, height: value.cover.height, mimeType: value.cover.mimeType, uploadedAt: value.cover.uploadedAt } : null,
  };
}
export interface CatalogFilters {
  q?: string; status?: Status; designerId?: string; article?: string; technique?: string; fabricType?: string; fabricCount?: string;
  onlyStitched?: boolean; sort?: 'createdAt' | 'title' | 'completedAt'; direction?: 'asc' | 'desc';
}
export function catalogFilters(params: URLSearchParams): CatalogFilters {
  const result: CatalogFilters = {};
  for (const key of ['q', 'designerId', 'article', 'technique', 'fabricType', 'fabricCount'] as const) { const value = params.get(key)?.trim(); if (value) result[key] = value; }
  if (statuses.includes(params.get('status') as Status)) result.status = params.get('status') as Status;
  if (params.get('onlyStitched') === 'true') { result.onlyStitched = true; result.status = 'completed'; }
  const sort = params.get('sort');
  if (sort === 'createdAt' || sort === 'title' || sort === 'completedAt') { result.sort = sort; result.direction = sort === 'title' ? 'asc' : 'desc'; }
  return result;
}
export function catalogPageCount(params: URLSearchParams) { const count = Number(params.get('pages')); return Number.isInteger(count) && count > 0 ? Math.min(count, 100000) : 1; }
export function catalogQuery(filters: CatalogFilters, page: number) {
  return new URLSearchParams({ ...Object.fromEntries(Object.entries(filters).filter(([, value]) => value !== undefined).map(([key, value]) => [key, String(value)])), page: String(page), limit: '24' });
}
export function distinctProjects(pages: { data: PublicProject[] }[]): PublicProject[] {
  const seen = new Set<string>();
  return pages.flatMap(page => page.data).filter(project => { if (seen.has(project.id)) return false; seen.add(project.id); return true; });
}
const scrollPositions = new Map<string, number>();
export function rememberCatalogScroll(key: string, y: number) {
  if (scrollPositions.size >= 100 && !scrollPositions.has(key)) scrollPositions.delete(scrollPositions.keys().next().value!);
  scrollPositions.set(key, Math.max(0, y));
}
export function catalogScroll(key: string) { return scrollPositions.get(key); }
export function catalogBackState(state: unknown): { url: string; scrollY: number } {
  const value = state && typeof state === 'object' && 'catalogReturn' in state ? state.catalogReturn as { url?: unknown; scrollY?: unknown; key?: unknown } : null;
  const url = typeof value?.url === 'string' && (value.url === '/embroidery/catalog' || value.url.startsWith('/embroidery/catalog?')) ? value.url : '/embroidery/catalog';
  return { url, scrollY: (typeof value?.key === 'string' ? catalogScroll(value.key) : undefined) ?? (typeof value?.scrollY === 'number' && Number.isFinite(value.scrollY) ? Math.max(0, value.scrollY) : 0) };
}
