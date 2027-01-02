import type { Round } from './types';

/** A round nobody finished stops being "live" after this long. */
const STALE_MS = 12 * 3600e3;

/** Being played right now: still open, dated today and started recently. */
export const isLive = (r: Round, today: string, now = Date.now()) =>
  r.status === 'active' && r.date === today && now - new Date(r.createdAt).getTime() < STALE_MS;
