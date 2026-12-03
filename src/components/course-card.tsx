/**
 * A course trading card (docs/plan/trading-cards.md), composed from layers on a 1024×1536 canvas:
 * the course hero under the frame's transparent window → the frame (one per variant) → the course name, town/date
 * and set year as text → an optional overlay (holo sheen, golden-hour light) that slides as you drag across the card.
 * Where everything goes is in src/art/cards.json; which variants exist is config in data/config/cards.ts.
 */
import { useMemo, useState } from 'react';
import { Animated as RNAnimated, Easing, Image, PanResponder, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { getArt } from '@/art';
import cardsLayout from '@/art/cards.json';
import { courseHeroKeys, SceneImage } from '@/art/components';
import { cardSet } from '@/data/config/cards';
import { formatDate } from '@/lib/format';
import { shortCourseName } from '@/lib/names';
import { colors, fonts } from '@/theme';

interface Box { x: number; y: number; w: number; h: number }
interface FrameLayout {
  window: Box;
  name: Box & { color: string; italic?: boolean; max?: number; angle?: number };
  caption: Box & { color: string; angle?: number };
  year: { cx: number; cy: number; r: number; color: string } | null;
  /** The card's own rounded shape inside the canvas: overlays are clipped to it, so no glow spills outside the card. */
  outline: Box & { r: number };
}
interface SetLayout { frames: Record<string, FrameLayout>; overlays?: Record<string, { file: string; opacity: number } | string> }
const LAYOUT = cardsLayout as unknown as { canvas: { w: number; h: number }; sets: Record<string, SetLayout> };

/** The hero extends a little past the window so no edge shows between it and the frame. */
const HERO_BLEED = 6;
/** How far the overlay is scaled up beyond the card, so it has room to slide. */
const OVERLAY_SCALE = 1.3;

export interface CardCourse { id: string; name: string; city: string; state: string; region: string }

/** One line of text, sized to fit its box (approximate glyph width `em` times the font size). */
function FitText({ text, box, k, font, color, max, em, angle }: { text: string; box: Box; k: number; font: string; color: string; max: number; em: number; angle?: number }) {
  const size = Math.max(6, Math.min(max * k, box.h * k * 0.8, (box.w * k) / (Math.max(text.length, 1) * em)));
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: box.x * k, top: box.y * k, width: box.w * k, height: box.h * k, alignItems: 'center', justifyContent: 'center', ...(angle ? { transform: [{ rotate: `${angle}deg` }] } : {}) }}>
      <Text numberOfLines={1} style={{ fontFamily: font, fontSize: size, color, textAlign: 'center' }}>{text}</Text>
    </View>
  );
}

export function CourseCard({ course, variant, setId = '2027', date, width = 300, interactive = true, style }: {
  course: CardCourse;
  /** A variant id from the set (e.g. 'holo'). */
  variant: string;
  setId?: string;
  /** The date shown on the card (ISO), normally the round's play date. */
  date: string;
  width?: number;
  /** Drag across the card to slide the overlay (horizontal drags only, so lists still scroll). */
  interactive?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const set = cardSet(setId);
  const def = set?.variants.find((v) => v.id === variant);
  const layout = LAYOUT.sets[setId]?.frames[variant];
  const frame = getArt(`cards/${setId}/frames/${variant}`);
  const overlayCfg = LAYOUT.sets[setId]?.overlays?.[variant];
  const overlay = overlayCfg && typeof overlayCfg === 'object' ? getArt(`cards/${setId}/overlays/${variant}`) : undefined;
  const overlayOpacity = overlayCfg && typeof overlayCfg === 'object' ? overlayCfg.opacity : 0;

  const k = width / LAYOUT.canvas.w;
  const height = LAYOUT.canvas.h * k;
  const room = width * ((OVERLAY_SCALE - 1) / 2);

  // Dragging slides the overlay a little (like tilting foil). Plain responder handlers (not Animated.event), and only
  // for mostly-horizontal drags, so a vertical swipe still scrolls the list the card is in.
  const [drift] = useState(() => new RNAnimated.ValueXY({ x: 0, y: 0 }));
  const pan = useMemo(() => {
    const clamp = (v: number) => Math.max(-room, Math.min(room, v));
    const settle = () => RNAnimated.timing(drift, { toValue: { x: 0, y: 0 }, duration: 380, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    return PanResponder.create({
      onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dx) > 6 && Math.abs(g.dx) > Math.abs(g.dy) * 1.2,
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (_e, g) => drift.setValue({ x: clamp(g.dx * 0.6), y: clamp(g.dy * 0.3) }),
      onPanResponderRelease: settle,
      onPanResponderTerminate: settle,
    });
  }, [drift, room]);

  if (!layout || !frame || !def) {
    // No art for this variant yet: a plain card, so nothing breaks.
    return (
      <View style={[{ width, height, borderRadius: width * 0.05, backgroundColor: colors.paper, alignItems: 'center', justifyContent: 'center' }, style]}>
        <Text style={{ fontFamily: fonts.bodySemibold, fontSize: 13, color: colors.inkMuted }}>{shortCourseName(course.name)}</Text>
      </View>
    );
  }

  const w = layout.window;
  const place = (b: Box) => ({ position: 'absolute' as const, left: b.x * k, top: b.y * k, width: b.w * k, height: b.h * k });
  const year = set ? `’${set.id.slice(2)}` : '';
  const caption = `${course.city}, ${course.state}  ·  ${formatDate(date)}`;

  return (
    <View
      {...(interactive && overlay ? pan.panHandlers : {})}
      accessibilityRole="image"
      accessibilityLabel={`${shortCourseName(course.name)} trading card, ${def.name}, ${setId} set`}
      style={[{ width, height, borderRadius: width * 0.05, overflow: 'hidden' }, style]}>
      <SceneImage
        artKeys={courseHeroKeys(course)}
        seed={course.region}
        style={place({ x: w.x - HERO_BLEED, y: w.y - HERO_BLEED, w: w.w + HERO_BLEED * 2, h: w.h + HERO_BLEED * 2 })}
      />
      {/* Explicit size, not absoluteFill: on web an absolutely-filled image keeps its natural size and gets cropped. */}
      <Image source={frame} style={{ position: 'absolute', left: 0, top: 0, width, height }} resizeMode="stretch" />
      <FitText text={shortCourseName(course.name)} box={layout.name} k={k} font={layout.name.italic ? fonts.displayItalic : fonts.displayBold} color={layout.name.color} max={layout.name.max ?? 78} em={0.58} angle={layout.name.angle} />
      <FitText text={caption} box={layout.caption} k={k} font={fonts.bodySemibold} color={layout.caption.color} max={40} em={0.56} angle={layout.caption.angle} />
      {layout.year ? (
        <FitText
          text={year}
          box={{ x: layout.year.cx - layout.year.r * 0.78, y: layout.year.cy - layout.year.r * 0.5, w: layout.year.r * 1.56, h: layout.year.r }}
          k={k} font={fonts.displayBold} color={layout.year.color} max={52} em={0.62}
        />
      ) : null}
      {overlay ? (
        // Clipped to the card's own outline (the canvas has a margin and rounded corners), so the shine stays on the card.
        <View pointerEvents="none" style={{ ...place(layout.outline), borderRadius: layout.outline.r * k, overflow: 'hidden' }}>
          <RNAnimated.Image
            pointerEvents="none"
            source={overlay}
            resizeMode="stretch"
            style={{
              position: 'absolute', left: -room - layout.outline.x * k, top: -room * (height / width) - layout.outline.y * k,
              width: width * OVERLAY_SCALE, height: height * OVERLAY_SCALE,
              opacity: overlayOpacity, transform: [{ translateX: drift.x }, { translateY: drift.y }],
            }}
          />
        </View>
      ) : null}
    </View>
  );
}
