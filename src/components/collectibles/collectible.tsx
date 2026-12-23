import { View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { useHoleMap } from '@/data/hole-maps';
import type { CollectibleItem, Tier } from '@/domain/types';
import type { CourseHoleMap } from '@/domain/holeMap';
import { useCourse } from '@/state/app-data';

import { draw, type DrawCourse } from './kit';

/** What the Framed Scorecard writes into its boxes: best score per hole (with par, and the date it was made). */
export interface FrameCard {
  holes: { best: number | null; par: number; date?: string }[];
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "Best 82 · Dec 2026": only once every hole has a score, dated by the latest one. */
function bestLine(card: FrameCard): string {
  if (card.holes.some((h) => h.best === null)) return '';
  const total = card.holes.reduce((t, h) => t + h.best!, 0);
  const latest = card.holes.map((h) => h.date ?? '').sort().at(-1);
  return latest ? `Best ${total} · ${MONTHS[Number(latest.slice(5, 7)) - 1]} ${latest.slice(0, 4)}` : `Best ${total}`;
}

/** Drawings already made: building one walks the course's whole map, and lists ask for the same ones again. */
const drawn = new Map<string, string>();
const LIMIT = 300;

function drawing(key: string, make: () => string): string {
  const have = drawn.get(key);
  if (have) return have;
  const xml = make();
  if (drawn.size >= LIMIT) drawn.delete(drawn.keys().next().value!);
  drawn.set(key, xml);
  return xml;
}

/**
 * A course collectible, drawn from the course's own map, scorecard and name (docs/plan/course-collectibles.md). It
 * fills a `size` square; tall ones (tag, patch, pin) sit centred in it. Only ball markers are tiered. The hole map
 * downloads the first time and is kept on the phone; a course without one gets card and name art.
 */
export function Collectible({ courseId, kind, tier, size = 120, dim = false, card }: {
  courseId: string; kind: CollectibleItem; tier?: Tier | null; size?: number; dim?: boolean;
  /** Framed Scorecard: the eclectic card to write into the boxes (left empty when omitted, e.g. small thumbnails). */
  card?: FrameCard;
}) {
  const { course } = useCourse(courseId);
  const { map, loading } = useHoleMap(courseId);
  const box = { width: size, height: size };
  // Hold the space until both are here, rather than show one drawing and swap it for another.
  if (!course || loading) return <View style={box} />;
  const rim = kind === 'ball-marker' ? tier ?? 'base' : 'base';
  const scores = card?.holes.map((h) => h.best);
  const best = card ? bestLine(card) : '';
  const key = [courseId, kind, rim, dim, !!map, scores?.join(), best].join('|');
  const xml = drawing(key, () => draw(kind, courseId, facts(course), { map: map as CourseHoleMap | undefined, rim, locked: dim, scores, best }));
  return (
    <View style={[box, dim && { opacity: 0.75 }]}>
      <SvgXml xml={xml} width={size} height={size} />
    </View>
  );
}

function facts(c: NonNullable<ReturnType<typeof useCourse>['course']>): DrawCourse {
  return { name: c.name, city: c.city, state: c.state, architect: c.architect, year: c.yearOpened, holes: c.holes };
}
