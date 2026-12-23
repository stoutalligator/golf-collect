/**
 * Vector placeholder art in the Greens Keeper palette. Shapes follow the brand boards;
 * real painted PNGs (assets/art, via getArt) replace them automatically.
 */
import { useId } from 'react';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { colors } from '@/theme';

export function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

function seeded(seed: number) {
  let a = seed || 1;
  return () => {
    a = (a * 1664525 + 1013904223) >>> 0;
    return a / 4294967296;
  };
}

const useSvgId = (prefix: string) => `${prefix}${useId().replace(/[^a-zA-Z0-9]/g, '')}`;

// ── Landscape scene (300×200 units) ──────────────────────────────────────────

const PAL = {
  skyTop: '#8DB0C8', skyBottom: '#EADCC0', cloud: '#F7F0E2', far: '#8FA39C', treeline: '#4E6B47',
  sea: '#486E8B', seaLight: '#7FA0B5', cliff: '#B98B57', cliffDark: '#8C6239', fairway: '#6F8F45',
  fairwayLight: '#93AE5B', green: '#A7C46A', tree: '#2E4A33', trunk: '#5A4030', fore: '#3F5E36',
  sand: '#E4D3A5',
};

export type SceneStyle = 'coastal' | 'parkland' | 'hills';

export function sceneStyleFor(seed: string): SceneStyle {
  return (['coastal', 'parkland', 'hills'] as const)[hashString(seed) % 3];
}

function SceneShapes({ seed, idp, style, detail = true }: { seed: string; idp: string; style?: SceneStyle; detail?: boolean }) {
  const r = seeded(hashString(seed));
  const s = style ?? sceneStyleFor(seed);
  const flagX = 120 + r() * 70;
  const treeX = r() < 0.5 ? 40 + r() * 50 : 210 + r() * 50;
  const clouds = [0, 1, 2].map(() => ({ x: r() * 300, y: 20 + r() * 40, w: 30 + r() * 40 }));
  return (
    <G>
      <Defs>
        <LinearGradient id={`${idp}sky`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={PAL.skyTop} />
          <Stop offset="1" stopColor={PAL.skyBottom} />
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="300" height="200" fill={`url(#${idp}sky)`} />
      {clouds.map((c, i) => (
        <G key={i} opacity={0.85}>
          <Ellipse cx={c.x} cy={c.y} rx={c.w} ry={c.w * 0.22} fill={PAL.cloud} />
          <Ellipse cx={c.x + c.w * 0.3} cy={c.y - 5} rx={c.w * 0.5} ry={c.w * 0.18} fill={PAL.cloud} />
        </G>
      ))}
      {s === 'coastal' && (
        <G>
          <Rect x="0" y="100" width="300" height="50" fill={PAL.sea} />
          <Path d="M0 110 H300 M20 120 H120 M160 128 H280" stroke={PAL.seaLight} strokeWidth="1.2" opacity="0.7" />
          <Path d="M300 92 L238 96 C214 104 206 126 214 150 L300 150 Z" fill={PAL.cliff} />
          <Path d="M300 92 L238 96 C228 100 222 106 220 112 L300 108 Z" fill={PAL.fairwayLight} />
          <Path d="M232 118 C226 128 228 140 234 150" stroke={PAL.cliffDark} strokeWidth="2" fill="none" />
          {detail && (
            <G>
              <Rect x="268" y="74" width="6" height="20" fill="#F4EEE2" />
              <Rect x="266" y="70" width="10" height="5" fill={PAL.cliffDark} />
              <Path d="M266 70 L271 64 L276 70 Z" fill="#B5462E" />
            </G>
          )}
        </G>
      )}
      {s === 'parkland' && (
        <G>
          <Path d="M0 112 C40 96 80 104 120 98 C170 92 220 104 300 96 V140 H0 Z" fill={PAL.far} />
          {Array.from({ length: 14 }).map((_, i) => (
            <Ellipse key={i} cx={i * 23 + (r() * 10 - 5)} cy={118 - r() * 8} rx={14 + r() * 6} ry={12 + r() * 6} fill={PAL.treeline} />
          ))}
        </G>
      )}
      {s === 'hills' && (
        <G>
          <Path d="M0 120 L60 70 L95 98 L150 58 L210 104 L250 80 L300 112 V140 H0 Z" fill={PAL.far} />
          <Path d="M150 58 L138 72 L150 68 L162 74 Z M60 70 L52 80 L62 77 Z" fill="#E9E4D8" />
          <Path d="M0 128 C60 108 120 120 180 112 C230 106 270 116 300 112 V140 H0 Z" fill={PAL.treeline} />
        </G>
      )}
      <Path d="M0 150 C80 124 170 140 300 124 V200 H0 Z" fill={PAL.fairway} />
      <Path d="M30 200 C70 170 120 152 210 140 C240 137 270 136 300 134 V146 C240 150 180 160 140 178 C120 188 110 196 108 200 Z" fill={PAL.fairwayLight} />
      <Ellipse cx={flagX} cy={142} rx={30} ry={7} fill={PAL.green} />
      <Ellipse cx={flagX - 34} cy={146} rx={10} ry={3.5} fill={PAL.sand} />
      <Path d={`M${flagX} 142 V112`} stroke="#3A3A32" strokeWidth="1.4" />
      <Path d={`M${flagX} 112 L${flagX + 13} 116 L${flagX} 120 Z`} fill={colors.pennant} />
      <G>
        <Path d={`M${treeX} 160 C${treeX + 2} 140 ${treeX - 4} 128 ${treeX + 6} 112`} stroke={PAL.trunk} strokeWidth="3.5" fill="none" />
        <Ellipse cx={treeX + 8} cy={110} rx={30} ry={8} fill={PAL.tree} />
        <Ellipse cx={treeX - 4} cy={100} rx={22} ry={7} fill={PAL.tree} />
        <Ellipse cx={treeX + 14} cy={92} rx={18} ry={6} fill={PAL.tree} />
      </G>
      <Path d="M0 185 C50 172 90 182 140 186 C200 190 250 178 300 182 V200 H0 Z" fill={PAL.fore} />
      {detail && Array.from({ length: 22 }).map((_, i) => (
        <Circle key={i} cx={r() * 300} cy={184 + r() * 14} r={1.6 + r() * 1.4} fill={['#E0823A', '#E7A3B3', '#E8C547'][i % 3]} />
      ))}
    </G>
  );
}

/** Full-bleed landscape (fills its container, cropping as needed). */
export function Landscape({ seed, style, inline = false }: { seed: string; style?: SceneStyle; inline?: boolean }) {
  const idp = useSvgId('ls');
  if (inline) return <SceneShapes seed={seed} idp={idp} style={style} />;
  return (
    <Svg width="100%" height="100%" viewBox="0 0 300 200" preserveAspectRatio="xMidYMid slice">
      <SceneShapes seed={seed} idp={idp} style={style} />
    </Svg>
  );
}

// ── Brand marks ──────────────────────────────────────────────────────────────

export function EmblemMark({ size = 40, flagColor = colors.cream, swoosh = colors.gold, pennant = colors.pennant }: {
  size?: number; flagColor?: string; swoosh?: string; pennant?: string;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Path d="M52 74 V14" stroke={flagColor} strokeWidth="3.5" strokeLinecap="round" />
      <Path d="M52 15 L78 23 L52 32 Z" fill={pennant} />
      <Path d="M8 80 C30 62 62 60 94 70 C70 66 40 70 18 84 Z" fill={swoosh} />
      <Path d="M14 86 C36 74 64 72 90 76" stroke={swoosh} strokeWidth="2" fill="none" opacity="0.6" />
    </Svg>
  );
}

/** Engraved-style lone cypress mark. */
export function TreeMark({ size = 44, color = colors.ink }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size * 0.8} viewBox="0 0 100 80">
      <G stroke={color} strokeLinecap="round" fill="none">
        <Path d="M50 76 C52 60 46 50 56 36" strokeWidth="3" />
        <Path d="M54 44 C44 40 34 42 24 46 M56 40 C66 34 78 34 88 38" strokeWidth="2" />
        <Path d="M18 44 C30 34 50 32 70 34 C80 35 90 38 94 42 C80 46 40 48 18 44 Z" strokeWidth="1.6" />
        <Path d="M28 32 C38 24 54 22 70 26 C60 30 40 32 28 32 Z" strokeWidth="1.6" />
        <Path d="M24 42 L30 38 M36 42 L42 37 M48 42 L54 37 M60 41 L66 37 M72 41 L78 38 M40 30 L45 27 M52 29 L57 26" strokeWidth="1" />
        <Path d="M10 78 C30 72 70 72 92 78" strokeWidth="1.4" />
      </G>
    </Svg>
  );
}

/** Wide engraved strip for the keepsake scorecard. */
export function EngravingStrip({ seed, height = 70 }: { seed: string; height?: number | string }) {
  const r = seeded(hashString(seed + 'eng'));
  const treeX = 60 + r() * 180;
  return (
    <Svg width="100%" height={height} viewBox="0 0 300 100" preserveAspectRatio="xMidYMid meet">
      <G transform="translate(0 24)">
      <G stroke={colors.ink} fill="none" strokeLinecap="round" opacity={0.75}>
        <Path d="M0 52 C60 44 120 50 180 46 C230 43 270 48 300 46" strokeWidth="1.2" />
        <Path d="M0 60 C80 54 160 62 300 56" strokeWidth="0.8" />
        {Array.from({ length: 40 }).map((_, i) => (
          <Path key={i} d={`M${i * 7.5} ${54 + (i % 3)} l4 -3`} strokeWidth="0.6" />
        ))}
        <Path d="M0 40 C40 30 80 36 120 32 C160 28 200 36 240 30 C260 28 280 32 300 30" strokeWidth="0.8" />
        <Path d={`M${treeX} 50 C${treeX + 2} 40 ${treeX - 2} 34 ${treeX + 5} 26`} strokeWidth="2" />
        <Path d={`M${treeX - 22} 26 C${treeX - 6} 18 ${treeX + 20} 18 ${treeX + 30} 24 C${treeX + 10} 28 ${treeX - 12} 30 ${treeX - 22} 26 Z`} strokeWidth="1" />
        <Path d={`M${treeX - 12} 18 C${treeX} 12 ${treeX + 14} 12 ${treeX + 20} 16 C${treeX + 6} 20 ${treeX - 4} 20 ${treeX - 12} 18 Z`} strokeWidth="1" />
        {Array.from({ length: 10 }).map((_, i) => (
          <Path key={`h${i}`} d={`M${treeX - 18 + i * 5} 25 l3 -3`} strokeWidth="0.6" />
        ))}
      </G>
      </G>
    </Svg>
  );
}
