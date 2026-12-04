import { useEffect, useState } from 'react';

import type { CourseSummary } from '@/domain/types';

import { useAppData } from './app-data';

/**
 * Course search as you type, on the server (a short pause after the last key). `results` is null until a search is
 * made: under two letters, nothing is searched.
 */
export function useCourseSearch(query: string): { results: CourseSummary[] | null; searching: boolean } {
  const { searchCourses } = useAppData();
  const q = query.trim();
  const active = q.length >= 2;
  const [results, setResults] = useState<CourseSummary[] | null>(null);
  useEffect(() => {
    if (!active) return;
    let live = true;
    const t = setTimeout(() => {
      searchCourses(q)
        .then((r) => { if (live) setResults(r); })
        .catch(() => { if (live) setResults([]); });
    }, 250);
    return () => { live = false; clearTimeout(t); };
  }, [q, active, searchCourses]);
  return { results: active ? results : null, searching: active && results === null };
}
