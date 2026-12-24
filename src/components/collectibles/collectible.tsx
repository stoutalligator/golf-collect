import { useEffect, useId, useState, type ReactNode } from 'react';
import { Platform, View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { useHoleMap } from '@/data/hole-maps';
import type { CollectibleItem, Tier } from '@/domain/types';
import type { CourseHoleMap } from '@/domain/holeMap';
import { useCourse } from '@/state/app-data';



import { backWordsArea, brassBack } from './brass';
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
 * Drawing takes long enough that a screen full of them at once holds up the tap that opened it. So new drawings wait in
 * a line and are made one at a time, with a gap for touches and scrolling in between. What's on screen (`waiting`)
 * goes ahead of what's only being made ready for later (`ahead`).
 */
const waiting: (() => void)[] = [];
const ahead: (() => void)[] = [];
let running = false;

function next() {
  const job = waiting.shift() ?? ahead.shift();
  running = !!job;
  if (!job) return;
  job();
  setTimeout(next, 16);
}

/** Run `job` when its turn comes. Returns a way to drop it (the item scrolled or navigated away). */
function inTurn(job: () => void, line: (() => void)[]): () => void {
  line.push(job);
  if (!running) {
    running = true;
    setTimeout(next, 16);
  }
  return () => {
    const i = line.indexOf(job);
    if (i >= 0) line.splice(i, 1);
  };
}

interface Piece {
  courseId: string; kind: CollectibleItem; tier?: Tier | null; dim?: boolean;
  /** Framed Scorecard: the eclectic card to write into the boxes (left empty when omitted, e.g. small thumbnails). */
  card?: FrameCard;
  /** The hole the piece is about (`ruleHole`), so its drawing shows that one. */
  hole?: number;
}

/** The drawing for a piece: at once if it has been made before, else when its turn comes. */
function useDrawing({ courseId, kind, tier, dim = false, card, hole }: Piece, line: (() => void)[]): string | undefined {
  const { course } = useCourse(courseId);
  const { map, loading } = useHoleMap(courseId);
  const rim = kind === 'ball-marker' ? tier ?? 'base' : 'base';
  const scores = card?.holes.map((h) => h.best);
  const best = card ? bestLine(card) : '';
  // Nothing to draw until both are here: better than showing one drawing and swapping it for another.
  const key = course && !loading ? [courseId, kind, rim, dim, !!map, scores?.join(), best, hole].join('|') : null;
  const ready = key ? drawn.get(key) : undefined;
  const [made, setMade] = useState<{ courseId: string; kind: string; hole?: number; xml: string }>();
  useEffect(() => {
    if (!key || !course || drawn.has(key)) return;
    return inTurn(() => setMade({ courseId, kind, hole, xml: drawing(key, () => draw(kind, courseId, facts(course), { map: map as CourseHoleMap | undefined, rim, locked: dim, scores, best, hole })) }), line);
    // Everything drawn from is named in the key.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  // While a changed one (a better tier, say) waits its turn, the last drawing of the same piece stays up.
  return ready ?? (made?.courseId === courseId && made.kind === kind && made.hole === hole ? made.xml : undefined);
}

/**
 * A course collectible, drawn from the course's own map, scorecard and name (docs/plan/course-collectibles.md). It
 * fills a `size` square; tall ones (tag, patch, pin) sit centred in it. Only ball markers are tiered. The hole map
 * downloads the first time and is kept on the phone; a course without one gets card and name art.
 */
export function Collectible({ size = 120, back = false, children, ...piece }: Piece & {
  size?: number;
  /** The reverse of the piece: the same outline in plain brass. */
  back?: boolean;
  /** Words stamped on the back, placed inside the piece's outline. */
  children?: ReactNode;
}) {
  const made = useDrawing(piece, waiting);
  const drawing = made && back ? brassBack(made) : made;
  // On the web every SVG shares one page, so a second copy's clip ids would point at the first's. Give each its own.
  const own = useId().replace(/\W/g, '');
  const xml = drawing && Platform.OS === 'web' ? drawing.replace(/(\bid="|url\(#|href="#)/g, `$1${own}-`) : drawing;
  const area = xml && children ? backWordsArea(xml) : null;
  return (
    <View style={[{ width: size, height: size }, piece.dim && { opacity: 0.75 }]} pointerEvents="none">
      {xml ? <SvgXml xml={xml} width={size} height={size} /> : null}
      {area ? (
        <View style={{ position: 'absolute', left: area.left * size, right: area.right * size, top: area.top * size, bottom: area.bottom * size, alignItems: 'center', justifyContent: 'center', gap: 4 }}>
          {children}
        </View>
      ) : null}
    </View>
  );
}

/** Makes a piece's drawing before it's asked for, so the screen that shows it opens already filled in. */
export function PrepareCollectible(piece: Piece) {
  useDrawing(piece, ahead);
  return null;
}

function facts(c: NonNullable<ReturnType<typeof useCourse>['course']>): DrawCourse {
  return { name: c.name, city: c.city, state: c.state, architect: c.architect, year: c.yearOpened, holes: c.holes };
}
