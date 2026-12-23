import { Image as ExpoImage, type ImageSource } from 'expo-image';
import { useEffect, useId, type ReactNode } from 'react';
import { Image, View, type ImageSourcePropType, type ImageStyle, type ViewStyle } from 'react-native';
import Svg, { ClipPath, Defs, G, Image as SvgImage, Path, Text as SvgText, TextPath } from 'react-native-svg';

import { collectibleStyle } from '@/domain/collection';
import type { CollectibleItem, Tier } from '@/domain/types';
import { useAppearance } from '@/state/appearance';
import { fonts } from '@/theme';

import frames from './frames.json';
import { artKeys, courseEngravingKeys, courseHeroKeys, firstArt, getArt, useArtRevision, type ArtHit } from './index';
import { CollectibleArt, EmblemMark, EngravingStrip, Landscape, ringPaths, TreeMark } from './placeholders';

export { courseEngravingKeys, courseHeroKeys };

/**
 * A downloaded painting (an uploaded course hero): cached on disk after the first view, with the bundled fallback
 * (e.g. the region hero) showing while it loads or when there's no connection.
 */
export function RemoteArt({ hit, size = 'full', style }: { hit: ArtHit; size?: 'full' | 'thumb'; style?: ImageStyle }) {
  return (
    <ExpoImage
      // Remote art is always { uri }; the placeholder is a bundled require() (a number).
      source={(size === 'thumb' ? hit.thumb : hit.src) as ImageSource}
      placeholder={hit.placeholder as number | undefined}
      placeholderContentFit="cover"
      contentFit="cover"
      cachePolicy="memory-disk"
      transition={120}
      style={style}
    />
  );
}

/**
 * A bundled (or downloaded) art image drawn through expo-image: decoded off the main thread at the size it's shown,
 * and kept in memory, so lists of badges, collectibles and thumbnails scroll and reappear without re-decoding.
 */
export function ArtImage({ source, style, fit = 'contain' }: { source: ImageSourcePropType; style?: ImageStyle; fit?: 'contain' | 'cover' | 'fill' }) {
  return <ExpoImage source={source as ImageSource} style={style} contentFit={fit} cachePolicy="memory-disk" transition={0} />;
}

/** Landscape: first painting found in `artKeys` (e.g. course hero → region), else the vector scene. */
export function SceneImage({ artKeys: keys, seed, style, onReady }: { artKeys?: string | string[]; seed: string; style?: ViewStyle; onReady?: () => void }) {
  useArtRevision();
  const hit = keys ? firstArt(Array.isArray(keys) ? keys : [keys]) : undefined;
  const fill = { width: '100%', height: '100%' } as const;
  // `onReady` fires once the bundled painting has loaded. The vector scene and a downloaded painting (which shows its
  // placeholder first) have nothing to wait for, so they report ready straight away.
  const waits = !!hit && !hit.remote;
  useEffect(() => {
    if (!waits) onReady?.();
  }, [waits, onReady]);
  return (
    <View style={[{ overflow: 'hidden' }, style]}>
      {!hit ? <Landscape seed={seed} /> : hit.remote ? <RemoteArt hit={hit} style={fill} /> : <ExpoImage source={hit.src as ImageSource} style={fill} contentFit="cover" cachePolicy="memory-disk" transition={0} onLoad={onReady} />}
    </View>
  );
}

/** Hero/thumbnail for a course: destination override → region hero → vector placeholder (seeded by region). */
export function CourseScene({ course, style }: { course: { id: string; region: string }; style?: ViewStyle }) {
  return <SceneImage artKeys={courseHeroKeys(course)} seed={course.region} style={style} />;
}

// ── Collectibles ────────────────────────────────────────────────────────────

type FrameLayout = {
  window: { type: 'circle'; cx: number; cy: number; r: number } | { type: 'path'; d: string; box: number[] } | null;
  label:
    | { type?: 'lines'; x: number; y: number; maxWidth: number; maxFontSize: number; lines: number; lineHeight?: number; color: string; /** Dark edge, for a name written over a painting. */ outline?: string; /** Stitched look: gold thread with a satin edge (`outline`), a soft shadow and a dashed highlight. */ embroidery?: boolean; /** Most height the name block may take, so more lines mean smaller type. */ maxHeight?: number; font: string }
    | { type: 'ring'; cx: number; cy: number; rTop: number; rBottom: number; maxFontSize: number; subMaxFontSize: number; maxArc: number; color: string; colorByTier?: Partial<Record<Tier, string>>; rBottomByTier?: Partial<Record<Tier, number>>; font: string }
    | null;
  /** Score boxes (the Framed Scorecard): rows of nine hole boxes plus a total box, in canvas units. */
  boxes?: { rows: { y: number[]; holes: number[][]; total: number[] }[]; color: string; underColor: string; dateColor: string; font: string };
};
const FRAMES = frames.frames as unknown as Record<string, FrameLayout>;

/** What the Framed Scorecard writes into its boxes: best score per hole (with par, and the date it was made). */
export interface FrameCard {
  holes: { best: number | null; par: number; date?: string }[];
}
const CANVAS = frames.canvas;

/** Font size that fits `t` within `maxWidth` (approx. glyph width 0.72em for Playfair bold caps). */
const fitSize = (t: string, maxWidth: number, max: number) => Math.min(max, maxWidth / (Math.max(t.length, 1) * 0.72));

function splitLines(text: string, lines: number): string[] {
  const words = text.split(' ');
  if (lines < 2 || words.length < 2) return [text];
  const mid = Math.ceil(words.length / 2);
  return [words.slice(0, mid).join(' '), words.slice(mid).join(' ')];
}

/**
 * A course collectible, composed from shared layers. Only ball markers are tiered:
 *   1. region vignette clipped into the frame's window
 *   2. the standard frame PNG for this kind (+ tier rim for ball markers)
 *   3. the course name drawn as text in the frame's label area
 * A one-off image at courses/<id>/collectibles/<itemId> replaces the whole thing.
 * Any missing layer falls back to the vector placeholder.
 */
export function Collectible({ courseId, region, kind, id = kind, tier, label, sublabel, size = 120, dim = false, card }: {
  courseId: string; region: string; kind: CollectibleItem; id?: string; tier?: Tier | null; label: string; sublabel?: string; size?: number; dim?: boolean;
  /** Framed Scorecard: the eclectic card to write into the boxes (left empty when omitted, e.g. small thumbnails). */
  card?: FrameCard;
}) {
  const clipId = `cw${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  useArtRevision(); // the Framed Scorecard's window can show a downloaded course hero
  const opacity = dim ? 0.28 : 1;
  // Only ball markers are tiered (by best score at the course); other collectibles have one fixed look.
  if (kind !== 'ball-marker') tier = null;

  const custom = getArt(artKeys.courseCollectible(courseId, id));
  if (custom) return <ArtImage source={custom} style={{ width: size, height: size, opacity }} />;

  // Pitch markers and pins have five looks, picked per course; a look without art yet falls back to the classic frame.
  const style = collectibleStyle(kind, courseId);
  const styled = style === 'classic' ? undefined : getArt(artKeys.frame(`${kind}-${style}`));
  const frameKind = styled ? `${kind}-${style}` : kind;
  const frame = styled ?? (kind === 'ball-marker'
    ? firstArt([artKeys.frame(kind, tier), artKeys.frame(kind)])?.src
    : getArt(artKeys.frame(kind)));
  if (!frame) return <CollectibleArt courseId={region} item={kind} tier={tier ?? 'base'} label={label} sublabel={sublabel} size={size} dim={dim} vignette={getArt(artKeys.regionVignette(region))} />;

  const layout = FRAMES[frameKind] ?? FRAMES[kind];
  // The Framed Scorecard hangs the course's own painting (or its region's) in its window; others use the vignette.
  const hero = kind === 'framed-scorecard' ? firstArt(courseHeroKeys({ id: courseId, region })) : undefined;
  const vignette = hero ? (size < 240 ? hero.thumb : hero.src) : getArt(artKeys.regionVignette(region));
  const text = label.toUpperCase();
  const k = size / CANVAS;
  const fill = { position: 'absolute', left: 0, top: 0, width: size, height: size } as const;
  // Layers: the painting in the window, the frame over it, then the name and scores. Images go through expo-image
  // (cached, decoded off the main thread); SVG only clips a shaped window and draws the text.
  let windowLayer: ReactNode = null;
  if (layout.window?.type === 'circle') {
    const w = layout.window;
    const r = w.r + 6;
    windowLayer = (
      <View style={{ position: 'absolute', left: (w.cx - r) * k, top: (w.cy - r) * k, width: 2 * r * k, height: 2 * r * k, borderRadius: r * k, overflow: 'hidden' }}>
        {vignette
          ? <ArtImage source={vignette} fit="cover" style={{ position: 'absolute', left: -2 * k, top: -2 * k, width: (2 * r + 4) * k, height: (2 * r + 4) * k }} />
          : <Svg width="100%" height="100%" viewBox={`${w.cx - r} ${w.cy - r} ${2 * r} ${2 * r}`}><WindowScene region={region} layout={layout} /></Svg>}
      </View>
    );
  } else if (layout.window) {
    const win = layout.window;
    windowLayer = (
      <Svg width={size} height={size} viewBox={`0 0 ${CANVAS} ${CANVAS}`} style={fill}>
        <Defs>
          <ClipPath id={clipId}>
            <Path d={win.d} />
          </ClipPath>
        </Defs>
        <G clipPath={`url(#${clipId})`}>
          {vignette ? <WindowImage src={vignette} layout={layout} /> : <WindowScene region={region} layout={layout} />}
        </G>
      </Svg>
    );
  }
  const hasText = !!layout.label || (!!card && !!layout.boxes);
  return (
    <View style={{ width: size, height: size, opacity }}>
      {windowLayer}
      <ArtImage source={frame} style={fill} />
      {hasText ? (
        <Svg width={size} height={size} viewBox={`0 0 ${CANVAS} ${CANVAS}`} style={fill} pointerEvents="none">
          {layout.label?.type === 'ring'
            ? <RingLabel id={clipId} text={text} sub={sublabel?.toUpperCase()} tier={tier} layout={layout.label} />
            : layout.label ? <FrameLabel text={text} layout={layout.label} /> : null}
          {card && layout.boxes ? <CardScores card={card} boxes={layout.boxes} dates={size >= 300} /> : null}
        </Svg>
      ) : null}
    </View>
  );
}

/** The eclectic card written into the Framed Scorecard's boxes: holes 1–9 on the top row, 10–18 below, nine totals. */
function CardScores({ card, boxes, dates }: { card: FrameCard; boxes: NonNullable<FrameLayout['boxes']>; dates: boolean }) {
  const family = boxes.font === 'display' ? fonts.displayBold : fonts.bodyBold;
  const short = (d?: string) => (d ? `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}` : '');
  return (
    <>
      {boxes.rows.map((row, r) => {
        const nine = card.holes.slice(r * 9, r * 9 + 9);
        if (!nine.length) return null;
        const [y0, y1] = row.y;
        const h = y1 - y0;
        const cy = dates ? y0 + h * 0.42 : y0 + h / 2;
        const total = nine.every((x) => x.best !== null) ? nine.reduce((t, x) => t + x.best!, 0) : null;
        return (
          <G key={r}>
            {nine.map((hole, i) => {
              const [x0, x1] = row.holes[i];
              return hole.best === null ? null : (
                <G key={i}>
                  <SvgText x={(x0 + x1) / 2} y={cy} fontSize={h * 0.5} fontFamily={family} fill={hole.best < hole.par ? boxes.underColor : boxes.color} textAnchor="middle" alignmentBaseline="middle">{hole.best}</SvgText>
                  {dates ? <SvgText x={(x0 + x1) / 2} y={y1 - h * 0.12} fontSize={h * 0.17} fontFamily={fonts.bodySemibold} fill={boxes.dateColor} textAnchor="middle">{short(hole.date)}</SvgText> : null}
                </G>
              );
            })}
            {total === null ? null : (
              <SvgText x={(row.total[0] + row.total[1]) / 2} y={y0 + h / 2} fontSize={h * 0.5} fontFamily={family} fill={boxes.color} textAnchor="middle" alignmentBaseline="middle">{total}</SvgText>
            )}
          </G>
        );
      })}
    </>
  );
}

function windowBox(layout: FrameLayout): [number, number, number, number] {
  const w = layout.window!;
  if (w.type === 'circle') return [w.cx - w.r, w.cy - w.r, w.r * 2, w.r * 2];
  const [x0, y0, x1, y1] = w.box;
  return [x0, y0, x1 - x0, y1 - y0];
}

function WindowImage({ src, layout }: { src: ImageSourcePropType; layout: FrameLayout }) {
  const [x, y, w, h] = windowBox(layout);
  return <SvgImage href={src} x={x - 8} y={y - 8} width={w + 16} height={h + 16} preserveAspectRatio="xMidYMid slice" />;
}

function WindowScene({ region, layout }: { region: string; layout: FrameLayout }) {
  const [x, y, w, h] = windowBox(layout);
  const s = Math.max(w / 300, h / 200);
  return (
    <G transform={`translate(${x + w / 2 - 150 * s} ${y + h / 2 - 100 * s}) scale(${s})`}>
      <Landscape seed={region} inline />
    </G>
  );
}

/** Poker-chip ring text: name over the top, town · state under the bottom. */
function RingLabel({ id, text, sub, tier, layout }: { id: string; text: string; sub?: string; tier?: Tier | null; layout: Extract<NonNullable<FrameLayout['label']>, { type: 'ring' }> }) {
  const color = (tier && layout.colorByTier?.[tier]) || layout.color;
  // A tier's chip can need the bottom line nudged (e.g. Diamond's 6 o'clock gem reaches into the band).
  const paths = ringPaths(layout.cx, layout.cy, layout.rTop, (tier && layout.rBottomByTier?.[tier]) || layout.rBottom);
  const family = layout.font === 'display' ? fonts.displayBold : fonts.bodyBold;
  return (
    <>
      <Defs>
        <Path id={`${id}rt`} d={paths.top} />
        <Path id={`${id}rb`} d={paths.bottom} />
      </Defs>
      <SvgText fontSize={fitSize(text, layout.maxArc, layout.maxFontSize)} fontFamily={family} fill={color} letterSpacing={6} textAnchor="middle">
        <TextPath href={`#${id}rt`} startOffset="50%">{text}</TextPath>
      </SvgText>
      {sub ? (
        <SvgText fontSize={fitSize(sub, layout.maxArc, layout.subMaxFontSize)} fontFamily={fonts.bodySemibold} fill={color} letterSpacing={5} textAnchor="middle">
          <TextPath href={`#${id}rb`} startOffset="50%">{sub}</TextPath>
        </SvgText>
      ) : null}
    </>
  );
}

/** `words` in `n` lines, split so the longest line is as short as it can be. */
function balancedLines(words: string[], n: number): string[] {
  let best: string[] = [words.join(' ')];
  let bestMax = Infinity;
  const go = (from: number, left: number, acc: string[]) => {
    if (left === 1) {
      const lines = [...acc, words.slice(from).join(' ')];
      const longest = Math.max(...lines.map((l) => l.length));
      if (longest < bestMax) { bestMax = longest; best = lines; }
      return;
    }
    for (let end = from + 1; end <= words.length - (left - 1); end++) go(end, left - 1, [...acc, words.slice(from, end).join(' ')]);
  };
  go(0, Math.min(n, words.length), []);
  return best;
}

/** A name over a painting: of 1..max lines, the split that lets the type be biggest (fewer lines on a tie). */
function bestLines(text: string, layout: { maxWidth: number; maxFontSize: number; lines: number; maxHeight?: number }): string[] {
  const words = text.split(' ');
  let best = [text];
  let bestSize = -1;
  for (let n = 1; n <= Math.min(layout.lines, words.length); n++) {
    const lines = balancedLines(words, n);
    const size = Math.min(...lines.map((l) => fitSize(l, layout.maxWidth, layout.maxFontSize)), layout.maxHeight ? layout.maxHeight / (n * 1.15) : Infinity);
    if (size > bestSize + 0.5) { bestSize = size; best = lines; }
  }
  return best;
}

function FrameLabel({ text, layout }: { text: string; layout: Extract<NonNullable<FrameLayout['label']>, { type?: 'lines' }> }) {
  const overPainting = !!layout.outline || !!layout.embroidery;
  const lines = overPainting ? bestLines(text, layout) : splitLines(text, layout.lines);
  // One size for every line (the longest line decides), so wrapped names look evenly set.
  const size = Math.min(...lines.map((l) => fitSize(l, layout.maxWidth, layout.maxFontSize)), layout.maxHeight ? layout.maxHeight / (lines.length * 1.15) : Infinity);
  // A name over a painting or stitched on sets its lines close to the size actually used, so a long, small name doesn't float apart.
  const lh = overPainting ? Math.min(layout.lineHeight ?? layout.maxFontSize * 1.1, size * 1.2) : (layout.lineHeight ?? layout.maxFontSize * 1.1);
  const startY = layout.y - ((lines.length - 1) * lh) / 2;
  const family = layout.font === 'embroidery' ? fonts.embroidery : layout.font === 'display' ? fonts.displayBold : fonts.bodyBold;
  return (
    <>
      {lines.map((line, i) => {
        const common = { x: layout.x, y: startY + i * lh, fontSize: size, fontFamily: family, textAnchor: 'middle', alignmentBaseline: 'middle' } as const;
        return (
          <G key={i}>
            {layout.embroidery ? (
              <>
                <SvgText {...common} x={layout.x + size * 0.035} y={common.y + size * 0.05} fill="#0B0D18" fillOpacity={0.55} stroke="#0B0D18" strokeOpacity={0.55} strokeWidth={size * 0.06} strokeLinejoin="round">{line}</SvgText>
                <SvgText {...common} fill={layout.color} stroke={layout.outline ?? layout.color} strokeWidth={size * 0.05} strokeLinejoin="round">{line}</SvgText>
                <SvgText {...common} fill="none" stroke="#FFF0B0" strokeOpacity={0.9} strokeWidth={size * 0.022} strokeDasharray={[size * 0.07, size * 0.05]}>{line}</SvgText>
              </>
            ) : (
              <>
                {layout.outline ? <SvgText {...common} fill={layout.outline} stroke={layout.outline} strokeWidth={size * 0.2} strokeLinejoin="round">{line}</SvgText> : null}
                <SvgText {...common} fill={layout.color}>{line}</SvgText>
              </>
            )}
          </G>
        );
      })}
    </>
  );
}

// ── Badges & brand ─────────────────────────────────────────────────────────

/** Brand emblem (shield + laurels). On dark backgrounds uses the reversed cream/gold version when available. */
export function Emblem({ size = 40, onDark = true }: { size?: number; onDark?: boolean }) {
  const src = firstArt(onDark ? [artKeys.emblemOnDark, artKeys.emblem] : [artKeys.emblem, artKeys.emblemOnDark])?.src;
  if (src) return <ArtImage source={src} style={{ width: size, height: size }} />;
  return <EmblemMark size={size} flagColor={onDark ? '#F2E6CF' : '#1F3D2F'} />;
}

/**
 * The app mark (engraved tree and flag), drawing only on a transparent background: forest green on light pages, cream
 * on dark. Follows the app's scheme; pass `onDark` for surfaces that are always dark (true) or always light (false).
 */
export function Mark({ size = 40, onDark }: { size?: number; onDark?: boolean }) {
  const { scheme } = useAppearance();
  const dark = onDark ?? scheme === 'dark';
  const src = getArt(dark ? artKeys.markDark : artKeys.markLight);
  if (!src) return <EmblemMark size={size} flagColor={dark ? '#F2E6CF' : '#1F3D2F'} />;
  return <ArtImage source={src} style={{ width: size, height: size * 0.64 }} />;
}

export function Tree({ size = 44 }: { size?: number }) {
  const src = getArt(artKeys.scorecardTree);
  if (src) return <ArtImage source={src} style={{ width: size, height: size * 0.8 }} />;
  return <TreeMark size={size} />;
}

/** Full-width strip at a fixed 3:1 aspect (matches the 1200×400 asset spec): course override → region → vector. */
export function ScorecardEngraving({ course }: { course: { id: string; region: string } }) {
  const hit = firstArt(courseEngravingKeys(course));
  return (
    <View style={{ width: '100%', aspectRatio: 3 }}>
      {hit ? <Image source={hit.src} style={{ width: '100%', height: '100%' }} resizeMode="contain" /> : <EngravingStrip seed={course.region} height="100%" />}
    </View>
  );
}
