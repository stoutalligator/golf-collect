/**
 * Hole maps (mock: one course bundled; docs/plan/hole-maps.md). Built by scripts/courses/build-hole-maps.mjs from
 * OpenStreetMap shapes via OpenGolfAPI (© OpenStreetMap contributors, ODbL). A course only has a map when every hole
 * has its tee → green line, so the Map button shows only where one exists.
 */
import type { CourseHoleMap } from '@/domain/holeMap';

import keneyPark from './keney-park.json';

const MAPS: Record<string, CourseHoleMap> = {
  'keney-park': keneyPark as unknown as CourseHoleMap,
};

export const holeMapFor = (courseId: string | undefined): CourseHoleMap | undefined => (courseId ? MAPS[courseId] : undefined);
