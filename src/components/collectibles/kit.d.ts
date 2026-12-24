import type { CourseHoleMap } from '@/domain/holeMap';
import type { CollectibleItem, Tier } from '@/domain/types';

export interface DrawCourse {
  name: string;
  city: string;
  state: string;
  architect?: string;
  year?: number;
  holes: { par: number; handicap: number }[];
}

/** One collectible as SVG text (generated: scripts/art/build-collectible-kit.mjs). */
export function draw(kind: CollectibleItem, courseId: string, course: DrawCourse, options?: {
  map?: CourseHoleMap;
  /** Ball marker rim; other kinds have one finish. */
  rim?: Tier | 'base';
  /** Not earned yet: a grey blank. */
  locked?: boolean;
  /** Framed Scorecard: best score per hole (null = not played), and the line under the card. */
  scores?: (number | null)[];
  best?: string;
  /** Patch and pin: the hole the piece was earned on, when its rule names one. */
  hole?: number;
}): string;
