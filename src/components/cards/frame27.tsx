/**
 * The 2027 base card: a bevelled chrome frame round the course painting, the year cut into the corner, and the name on
 * an angled plate. The finish is the rarity: clean silver (Bogey), blue chrome (Par), brushed gold (Birdie), contour
 * holo (Eagle) and woven gold holo (Albatross). Drawn in layers: what's printed, then two foils that trade places as
 * the card tilts, then the metal and lettering on top.
 */
import { memo } from 'react';
import Svg, { ClipPath, Defs, G, LinearGradient, Mask, Path, RadialGradient, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { StyleSheet } from 'react-native';

import { useSvgId } from '@/components/cards/art';
import type { Rarity } from '@/domain/cards';
import { fonts } from '@/theme';

import {
  BLADE_INNER, BLADE_OUTER, contours, facets, FRAME, GRAIN, insetPoly, namePlate, OUTER, poly, RECESS, RIM, SHARD_LEFT, SHARD_RIGHT,
  TOP_SHARD, WEAVE, WINDOW, YEAR_PATH, YEAR_TAB, type Pt,
} from './frame27-paths';

export interface Finish {
  pips: number;
  /** Metal from brightest to darkest. */
  m: [string, string, string, string, string];
  body: [string, string];
  line: string;
  ink: string;
  place: string;
  pip: string;
  plate: [string, string, string];
  recess?: string;
  texture?: 'brush' | 'topo' | 'weave';
  rim?: string[];
  signature?: { ink: [string, string]; glow: string };
}

export const FINISHES: Record<Exclude<Rarity, 'insert'>, Finish> = {
  bogey: { pips: 1, m: ['#ffffff', '#dfe4e3', '#a3acaa', '#59625f', '#262d2b'], body: ['#0d3a24', '#04130c'], line: '#3fae72', ink: '#141816', place: '#f3efe4', pip: '#e6ebe9', plate: ['#ffffff', '#e3e4e0', '#b4b8b4'] },
  par: { pips: 2, m: ['#f2fbff', '#7cc6ff', '#2379e0', '#0d3d94', '#051a49'], body: ['#0b3a8c', '#030d26'], line: '#3fe6f2', ink: '#0a1830', place: '#eef6ff', pip: '#7fd0ff', plate: ['#ffffff', '#dce6ef', '#a9b8c8'] },
  birdie: { pips: 3, m: ['#fff6d0', '#f1cf72', '#c6953a', '#7d5418', '#3a2506'], body: ['#c99a42', '#5a3a0e'], line: '#ffe9a8', ink: '#241804', place: '#fff3d2', pip: '#ffe6a0', recess: '#2e1c04', texture: 'brush', plate: ['#fffdf4', '#efe3c4', '#c4ae7c'] },
  eagle: {
    pips: 4, m: ['#f4f8ff', '#9fb8ff', '#4b62e6', '#24298f', '#0c0f42'], body: ['#1a2478', '#050822'], line: '#8fd8ff', ink: '#0d1236', place: '#f1f3ff', pip: '#c5b5ff', plate: ['#ffffff', '#dfe2f2', '#a7acd0'], texture: 'topo',
    rim: ['#3f5cf0', '#6fd6ff', '#ffffff', '#1b1f86', '#8a4df0', '#ff9ae6', '#3f5cf0'], signature: { ink: ['#ffffff', '#d5ecff'], glow: '#5fb4ff' },
  },
  albatross: {
    pips: 5, m: ['#fffbe2', '#ffd968', '#d99a1c', '#8a5606', '#3b2302'], body: ['#5e3d07', '#170d01'], line: '#fff0a8', ink: '#241702', place: '#fff6da', pip: '#ffe48a', plate: ['#fffdf0', '#f0dfae', '#c9a654'], texture: 'weave',
    signature: { ink: ['#ffffff', '#ffeeb0'], glow: '#ffb51f' },
  },
};

const BOX = '0 0 300 450';
const RAINBOW = ['#ff2f95', '#ff9a3c', '#ffee4a', '#3dffa0', '#22cbff', '#5b6bff', '#cf4dff'];
const R = (v: number) => Math.round(v * 100) / 100;

function Layer({ children }: { children: React.ReactNode }) {
  return <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" viewBox={BOX}>{children}</Svg>;
}

function Linear({ id, at, stops }: { id: string; at: [number, number, number, number]; stops: [number, string, number?][] }) {
  return (
    <LinearGradient id={id} gradientUnits="userSpaceOnUse" x1={at[0]} y1={at[1]} x2={at[2]} y2={at[3]}>
      {stops.map(([offset, color, opacity = 1], i) => <Stop key={i} offset={offset} stopColor={color} stopOpacity={opacity} />)}
    </LinearGradient>
  );
}
const even = (colors: string[], at?: number[]): [number, string][] => colors.map((c, i) => [at ? at[i] : i / (colors.length - 1), c]);

const bevel = (outer: Pt[], inner: Pt[], up: 1 | -1 = 1) => facets(outer, inner, up).map((f, i) => <Path key={i} d={f.d} fill={f.fill} opacity={f.opacity} />);

/** A rounded chrome moulding: outer slope, bright crown, inner slope. */
function Moulding({ outer, width, fill }: { outer: Pt[]; width: number; fill: string }) {
  const crown = insetPoly(outer, width * 0.45);
  const inner = insetPoly(outer, width);
  return (
    <>
      <Path d={poly(outer) + poly(inner)} fillRule="evenodd" fill={fill} />
      {bevel(outer, crown)}
      {bevel(crown, inner, -1)}
      <Path d={poly(crown)} fill="none" stroke="#fff" strokeWidth={0.55} opacity={0.75} />
      <Path d={poly(outer) + poly(inner)} fill="none" stroke="#000" strokeWidth={0.5} opacity={0.6} />
    </>
  );
}

/** A raised bevelled plate. */
function Slab({ shape, width, fill, edge = '#000', children }: { shape: Pt[]; width: number; fill: string; edge?: string; children?: React.ReactNode }) {
  const d = poly(shape);
  const inner = insetPoly(shape, width);
  return (
    <>
      <Path d={d} transform="translate(1 2)" fill="#000" opacity={0.35} />
      <Path d={d} transform="translate(0.4 0.9)" fill="#000" opacity={0.45} />
      <Path d={d} fill={fill} />
      {children}
      {bevel(shape, inner)}
      <Path d={poly(inner)} fill="none" stroke="#fff" strokeWidth={0.45} opacity={0.55} />
      <Path d={d} fill="none" stroke={edge} strokeWidth={0.6} opacity={0.7} />
    </>
  );
}

const Grain = ({ strength = 1 }: { strength?: number }) => (
  <>{GRAIN.map((g, i) => <Path key={i} d={g.d} fill="none" stroke={g.color} strokeWidth={g.width} opacity={R(g.opacity * strength)} />)}</>
);

/** Where foil shows: all of the frame, and over the painting only as much as the finish allows. */
function FoilMask({ id, weave }: { id: string; weave: boolean }) {
  const stops: [number, string, number][] = weave
    ? [[0, '#fff', 0], [0.64, '#fff', 0], [0.8, '#fff', 0.34], [0.95, '#fff', 1], [1, '#fff', 1]]
    : [[0, '#fff', 0.5], [0.22, '#fff', 0.2], [0.4, '#fff', 0.04], [0.62, '#fff', 0.06], [0.78, '#fff', 0.62], [1, '#fff', 1]];
  return (
    <>
      <Linear id={`${id}mg`} at={[0, 0, 0, 356]} stops={stops} />
      <Mask id={id} maskUnits="userSpaceOnUse" x={0} y={0} width={300} height={450}>
        <Rect width={300} height={450} fill={`url(#${id}mg)`} />
        <Path d={poly(OUTER) + poly(WINDOW)} fillRule="evenodd" fill="#fff" />
      </Mask>
    </>
  );
}

/** What's printed on the card: the frame's ground and texture, and the shading inside the window. */
export const Frame27Base = memo(function Frame27Base({ finish: f, courseId, detail }: { finish: Finish; courseId: string; detail: boolean }) {
  const id = useSvgId();
  const u = (x: string) => `url(#${id}${x})`;
  const ring = poly(OUTER) + poly(WINDOW);
  const green = f.texture === 'topo' ? contours(courseId) : null;
  return (
    <Layer>
      <Defs>
        <Linear id={`${id}b`} at={[0, 0, 220, 450]} stops={even([f.body[0], f.body[1], f.body[0], f.body[1]], [0, 0.42, 0.72, 1])} />
        <Linear id={`${id}f`} at={[0, 300, 0, 356]} stops={[[0, f.body[1], 0], [1, f.body[1], f.texture === 'brush' ? 0.5 : 0.72]]} />
        <ClipPath id={`${id}ring`}><Path d={ring} clipRule="evenodd" /></ClipPath>
        <ClipPath id={`${id}w`}><Path d={poly(WINDOW)} /></ClipPath>
        <RadialGradient id={`${id}v`} gradientUnits="userSpaceOnUse" cx={50} cy={40} r={70}>
          <Stop offset={0} stopColor="#021024" stopOpacity={0.5} />
          <Stop offset={1} stopColor="#021024" stopOpacity={0} />
        </RadialGradient>
        {f.texture === 'topo' || f.texture === 'weave' ? <FoilMask id={`${id}m`} weave={f.texture === 'weave'} /> : null}
      </Defs>
      <Path d={ring} fillRule="evenodd" fill={u('b')} />
      {f.texture === 'brush' && detail ? <G clipPath={u('ring')}><Grain /></G> : null}
      <G clipPath={u('w')}>
        <Rect width={300} height={450} fill={u('f')} />
        <Rect width={140} height={120} fill={u('v')} />
        {[[12, 0.16], [7, 0.2], [3, 0.35]].map(([w, o]) => <Path key={w} d={poly(WINDOW)} fill="none" stroke="#000" strokeWidth={w} opacity={o} />)}
      </G>
      {green ? (
        <G mask={u('m')}>
          <Path d={green.lines.join('')} fill="none" stroke="#02031a" strokeWidth={1.5} opacity={0.55} transform="translate(0.7 0.9)" />
          <Path d={green.lines.join('')} fill="none" stroke="#7f8fe8" strokeWidth={0.8} opacity={0.6} />
          <Path d={green.arrows} fill="none" stroke="#e6efff" strokeWidth={0.7} opacity={0.6} strokeLinecap="round" strokeLinejoin="round" />
        </G>
      ) : null}
      {f.texture === 'weave' ? (
        <G mask={u('m')}>
          <Rect width={300} height={450} fill="#1a0e01" opacity={0.8} />
          <G transform="rotate(-45 150 225)">
            <Path d={WEAVE.a + WEAVE.b} fill="none" stroke="#4d2f04" strokeWidth={3.7} strokeLinecap="round" />
            <Path d={WEAVE.a} fill="none" stroke="#b07a18" strokeWidth={2.3} strokeLinecap="round" />
            <Path d={WEAVE.b} fill="none" stroke="#8a5a0c" strokeWidth={2.3} strokeLinecap="round" />
            <Path d={WEAVE.edges} fill="none" stroke="#140a00" strokeWidth={1.3} opacity={0.7} />
          </G>
        </G>
      ) : null}
      <Path d={poly(insetPoly(RIM, 2.6))} fill="none" stroke={f.line} strokeWidth={3} opacity={0.18} />
      <Path d={poly(insetPoly(RIM, 2.6))} fill="none" stroke={f.line} strokeWidth={1} opacity={0.85} />
    </Layer>
  );
});

/** A foil that catches the light. There are two, at different angles: tilting fades one into the other. */
export const Frame27Foil = memo(function Frame27Foil({ finish: f, courseId, side }: { finish: Finish; courseId: string; side: 0 | 1 }) {
  const id = useSvgId();
  const u = (x: string) => `url(#${id}${x})`;
  if (!f.texture) return null;

  // Rainbow bands across the card, a different way and a different phase on each side.
  const rainbow: [number, string, number][] = Array.from({ length: 22 }, (_, i) => [
    i / 21, RAINBOW[(i + side * 3) % 7], R(0.15 + 0.85 * Math.max(0, Math.sin((i / 21) * Math.PI * 6 - 0.6 + side * 3)) ** 1.5),
  ]);
  // Bands of one colour: gold flare on the weave, white light on brushed metal.
  const bands = (color: string, strength: number): [number, string, number][] =>
    [0, 1, 2].flatMap((i) => [[0.05, 0], [0.17, strength], [0.29, 0]].map(([o, a]): [number, string, number] => [R((i + o * 2 + side * 0.45) / 3.5), color, a]));

  return (
    <Layer>
      <Defs>
        {f.texture === 'topo' ? <Linear id={`${id}c`} at={side ? [330, -40, -60, 480] : [-60, -20, 340, 470]} stops={rainbow} /> : null}
        {f.texture === 'weave' ? <Linear id={`${id}c`} at={side ? [320, 0, -40, 460] : [-40, -20, 330, 440]} stops={bands('#fff6c4', 1)} /> : null}
        {f.texture === 'brush' ? <Linear id={`${id}c`} at={[-40, 60, 340, -10]} stops={bands('#fffbe6', 0.4)} /> : null}
        <ClipPath id={`${id}ring`}><Path d={poly(OUTER) + poly(WINDOW)} clipRule="evenodd" /></ClipPath>
        {f.texture === 'topo' || f.texture === 'weave' ? <FoilMask id={`${id}m`} weave={f.texture === 'weave'} /> : null}
      </Defs>
      {f.texture === 'topo' ? (
        <G mask={u('m')}>
          <Path d={contours(courseId).lines.join('')} fill="none" stroke={u('c')} strokeWidth={1.1} />
          <Path d={contours(courseId).lines.filter((_, i) => i % 5 === (side ? 0 : 2)).join('')} fill="none" stroke={u('c')} strokeWidth={2} />
        </G>
      ) : null}
      {f.texture === 'weave' ? (
        <G mask={u('m')}>
          <G transform="rotate(-45 150 225)">
            <Path d={side ? WEAVE.b : WEAVE.a} fill="none" stroke={u('c')} strokeWidth={2.5} strokeLinecap="round" />
          </G>
        </G>
      ) : null}
      {f.texture === 'brush' ? <G clipPath={u('ring')}><Rect width={300} height={450} fill={u('c')} /></G> : null}
    </Layer>
  );
});

/** An estimate of how wide a line of Playfair is, in ems: enough to decide what fits on the plate. */
const ems = (text: string) => [...text].reduce((w, c) => w + ('ilIj.,’\' '.includes(c) ? 0.3 : 'mwMW'.includes(c) ? 0.86 : c >= 'A' && c <= 'Z' ? 0.71 : 0.54), 0);

/** The name shrinks a little to fit, then breaks into two lines. Letters are never squeezed. */
function fitName(name: string): { rows: string[]; size: number } {
  const one = 212 / ems(name);
  const words = name.split(' ');
  if (one >= 14 || words.length < 2) return { rows: [name], size: Math.min(19, one) };
  let rows = [name];
  for (let i = 1; i < words.length; i++) {
    const next = [words.slice(0, i).join(' '), words.slice(i).join(' ')];
    if (rows.length === 1 || Math.max(...next.map(ems)) < Math.max(...rows.map(ems))) rows = next;
  }
  return { rows, size: Math.min(15, ...rows.map((t) => 204 / ems(t))) };
}

/** The metal and lettering: frame, corner pieces, the cut year, the name plate and the rarity diamonds. */
export const Frame27Top = memo(function Frame27Top({ finish: f, name, place, detail }: { finish: Finish; name: string; place: string; detail: boolean }) {
  const id = useSvgId();
  const u = (x: string) => `url(#${id}${x})`;
  const { m } = f;
  const brushed = f.texture === 'brush' && detail;
  const { rows, size } = fitName(name);
  const height = rows.length > 1 ? 47 : 38;
  const top = 391 - height;
  const plate = namePlate(top, height);
  const placeSize = Math.min(13.5, 192 / ems(place));
  const tight = (c: string[]) => even(c, [0, 0.1, 0.2, 0.28, 0.33, 0.36, 0.46, 0.6, 0.68, 0.76, 0.8, 0.88, 1]);
  const metal = [m[2], m[3], m[2], m[1], m[0], m[1], m[2], m[3], m[2], m[1], m[0], m[2], m[3]];
  // The chrome of the outer frame: a band of highlights repeated down the card.
  const rim = f.rim ?? [m[2], m[1], m[0], m[3], m[2], m[1], m[2]];
  const chrome = [0, 1, 2].flatMap((k) => [0, 0.07, 0.12, 0.15, 0.23, 0.28, 0.32].map((v, i): [number, string] => [R(k * 0.333 + v), rim[i]]));
  // Everything of the digits' box except the digits: shifted copies of it are the shadow inside the cut.
  const hole = `M-9 -40H60V14H-9Z${YEAR_PATH}`;

  return (
    <Layer>
      <Defs>
        <Linear id={`${id}r`} at={[-60, -90, 360, 540]} stops={chrome} />
        <Linear id={`${id}c`} at={[186, 452, 306, 366]} stops={tight(metal)} />
        <Linear id={`${id}q`} at={[0, 250, 40, 350]} stops={tight(metal)} />
        <Linear id={`${id}tb`} at={[210, 8, 300, 90]} stops={even([m[1], m[0], m[1], m[2], m[1]], [0, 0.3, 0.5, 0.8, 1])} />
        <Linear id={`${id}p`} at={[0, top, 30, top + height]} stops={even([f.plate[0], f.plate[1], f.plate[2], f.plate[1]], [0, 0.45, 0.82, 1])} />
        <Linear id={`${id}y`} at={[0, -25, 0, 1]} stops={even([m[4], m[3], m[2]], [0, 0.6, 1])} />
        <ClipPath id={`${id}tc`}><Path d={poly(YEAR_TAB)} /></ClipPath>
        <ClipPath id={`${id}pc`}><Path d={poly(plate)} /></ClipPath>
        <ClipPath id={`${id}yc`}><Path d={YEAR_PATH} /></ClipPath>
      </Defs>

      <Path d={poly(insetPoly(FRAME, -1.2))} fill="none" stroke="#000" strokeWidth={2.4} opacity={0.35} />
      <Moulding outer={FRAME} width={4.5} fill={u('r')} />
      <Moulding outer={OUTER} width={5.5} fill={u('r')} />
      <Slab shape={TOP_SHARD} width={1.3} fill={u('tb')} />
      <Slab shape={SHARD_LEFT} width={2} fill={u('q')} />
      <Slab shape={SHARD_RIGHT} width={2} fill={u('q')} />
      <Slab shape={BLADE_OUTER} width={2} fill={u('c')} />
      <Slab shape={BLADE_INNER} width={2.2} fill={u('tb')} />

      <Slab shape={YEAR_TAB} width={2.8} fill={u('tb')}>
        {detail ? <G clipPath={u('tc')}><Grain strength={brushed ? 0.75 : 0.28} /></G> : null}
      </Slab>
      {/* Cut into the metal: a lit lip on the far edge, a darker floor, then the near wall's shadow across it. */}
      <G transform="translate(241 43.5) scale(0.86)">
        <Path d={YEAR_PATH} transform="translate(1 1.25)" fill="#fff" opacity={0.9} />
        <Path d={YEAR_PATH} transform="translate(-0.6 -0.7)" fill="#000" opacity={0.4} />
        <Path d={YEAR_PATH} fill={u('y')} />
        <G clipPath={u('yc')}>
          {[[2.6, 3, 0.28], [1.8, 2.1, 0.38], [1, 1.2, 0.6]].map(([x, y, o]) => <Path key={x} d={hole} fillRule="evenodd" transform={`translate(${x} ${y})`} fill="#000" opacity={o} />)}
          <Path d={hole} fillRule="evenodd" transform="translate(-0.7 -0.8)" fill={m[1]} opacity={0.75} />
        </G>
      </G>

      <Path d={poly(RECESS)} fill={f.recess ?? f.body[1]} opacity={f.texture ? 0.86 : 0.55} />
      {bevel(RECESS, insetPoly(RECESS, 1.7), -1)}
      <Path d={poly(RECESS)} fill="none" stroke={m[1]} strokeWidth={0.6} opacity={0.65} />

      <Slab shape={plate} width={2.6} fill={u('p')} edge={m[4]}>
        {detail ? <G clipPath={u('pc')}><Grain strength={brushed ? 0.3 : 0.16} /></G> : null}
      </Slab>
      {rows.map((text, i) => {
        const y = R(top + height / 2 + size * 0.345 + (i - (rows.length - 1) / 2) * size * 1.14);
        const common = { fontSize: R(size), fontFamily: fonts.displayBold, textAnchor: 'middle' } as const;
        return (
          <G key={text}>
            <SvgText {...common} x={156.4} y={y + 0.7} fill="#fff" opacity={0.85}>{text}</SvgText>
            <SvgText {...common} x={156} y={y} fill={f.ink}>{text}</SvgText>
          </G>
        );
      })}
      <SvgText x={142.4} y={410.8} fontSize={R(placeSize)} fontFamily={fonts.displayItalic} textAnchor="middle" fill="#000" opacity={0.5}>{place}</SvgText>
      <SvgText x={142} y={410} fontSize={R(placeSize)} fontFamily={fonts.displayItalic} textAnchor="middle" fill={f.place}>{place}</SvgText>

      {[0, 1, 2, 3, 4].map((i) => {
        const x = 142 + (i - 2) * 12.5;
        const y = 424.5;
        const q = 4.1;
        return i < f.pips ? (
          <G key={i}>
            <Path d={`M${x} ${y - q}L${x + q} ${y}L${x} ${y + q}L${x - q} ${y}Z`} fill={f.pip} />
            <Path d={`M${x} ${y - q}L${x} ${y}L${x - q} ${y}Z`} fill="#fff" opacity={0.6} />
            <Path d={`M${x} ${y + q}L${x} ${y}L${x + q} ${y}Z`} fill="#000" opacity={0.28} />
          </G>
        ) : (
          <Path key={i} d={`M${x} ${y - 3.4}L${x + 3.4} ${y}L${x} ${y + 3.4}L${x - 3.4} ${y}Z`} fill={f.body[1]} fillOpacity={0.45} stroke={f.pip} strokeWidth={0.8} strokeOpacity={0.6} />
        );
      })}
    </Layer>
  );
});
