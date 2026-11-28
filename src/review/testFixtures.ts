import type { ReviewReport } from './model';
export function assignment(id = 'one', expiresAt = new Date(Date.now() + 180000).toISOString()): ReviewReport {
  return { id: `report-${id}`, reviewAssignmentId: `assignment-${id}`, reviewExpiresAt: expiresAt, codeWord: `Слово ${id}`, crosses: 100, halfCrosses: 10, petits: 15, beads: 6, backstitch: 20, stitchesNormalized: 129, userComment: 'Описание работы' };
}
export function reply<T>(data: T) { return { unwrap: () => Promise.resolve(data) }; }
export function deferred<T>() {
  let resolve!: (data: T) => void; let reject!: (error: unknown) => void;
  const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}
