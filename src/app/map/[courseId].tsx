/**
 * Hole map preview from the course page (free; docs/plan/hole-maps.md): one hole at a time, measured from your tees
 * (no location). Only for courses that have a map. While you're scoring, the same map lies over the scoring screen.
 */
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { CourseMap, MapButton } from '@/components/course-map';
import { useHoleMap } from '@/data/hole-maps';

export default function HoleMapScreen() {
  const { courseId, hole, tee } = useLocalSearchParams<{ courseId: string; hole?: string; tee?: string }>();
  const { map } = useHoleMap(courseId);
  const [n, setN] = useState(() => Math.max(1, Number(hole) || 1));
  const count = map?.holes.length ?? 0;
  const step = (d: number) => () => setN((x) => ((x - 1 + d + count) % count) + 1);
  return (
    <CourseMap
      preview
      courseId={courseId}
      holeNumber={n}
      teeId={tee}
      onPrev={count ? step(-1) : undefined}
      onNext={count ? step(1) : undefined}
      toolbar={<MapButton icon="chevron-left" label="Back" onPress={() => router.back()} />}
    />
  );
}
