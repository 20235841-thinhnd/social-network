import type { Paginated } from '../types';

export function uniqueItems<T extends { id: string }>(items: T[]): T[] {
  // Keep each card's position while using the newest copy of its fields.
  return [...new Map(items.map(item => [item.id, item])).values()];
}

export function normalizePage<T extends { id: string }>(
  response: Paginated<T> | T[],
  page: number,
  limit: number
): Paginated<T> {
  // Older connection endpoints return the complete array without pagination.
  const result = Array.isArray(response)
    ? { data: response, meta: { page: 1, limit, total: response.length, hasMore: false } }
    : response;
  if (
    !result ||
    !Array.isArray(result.data) ||
    result.data.some(item => !item || typeof item.id !== 'string' || !item.id) ||
    !result.meta ||
    result.meta.page !== page ||
    !Number.isSafeInteger(result.meta.page) ||
    !Number.isSafeInteger(result.meta.limit) ||
    result.meta.limit < 1 ||
    !Number.isSafeInteger(result.meta.total) ||
    result.meta.total < 0 ||
    typeof result.meta.hasMore !== 'boolean' ||
    (result.meta.hasMore && result.data.length === 0)
  ) {
    throw new Error('The server returned an invalid page. Please refresh and try again.');
  }
  return result;
}

export function nextPageParam<T>(last: Paginated<T>) {
  return last.meta.hasMore ? last.meta.page + 1 : undefined;
}

export function assertPageProgress<T extends { id: string }>(
  page: Paginated<T>,
  cachedPages: Paginated<T>[] = []
) {
  // Only compare newly appended pages. During a refetch, offsets can legitimately change.
  const last = cachedPages.at(-1);
  if (!last || page.meta.page <= last.meta.page || page.data.length === 0) return;
  const loadedIds = new Set(cachedPages.flatMap(cached => cached.data.map(item => item.id)));
  if (page.data.every(item => loadedIds.has(item.id))) {
    throw new Error('The server returned a repeated page. Please refresh and try again.');
  }
}
