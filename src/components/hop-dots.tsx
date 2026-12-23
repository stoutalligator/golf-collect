/** Three little balls hopping in turn: the "working on it" mark inside buttons. */
import { useEffect, useState } from 'react';
import { Animated, Easing, View } from 'react-native';

export function HopDots({ color, size = 6 }: { color: string; size?: number }) {
  const [dots] = useState(() => [new Animated.Value(0), new Animated.Value(0), new Animated.Value(0)]);
  useEffect(() => {
    const move = (v: Animated.Value, toValue: number) => Animated.timing(v, { toValue, duration: 260, easing: Easing.inOut(Easing.quad), useNativeDriver: true });
    const loops = dots.map((v, i) => Animated.loop(Animated.sequence([Animated.delay(i * 150), move(v, 1), move(v, 0), Animated.delay(450 - i * 150)])));
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [dots]);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: size * 0.6, height: size * 2.4 }}>
      {dots.map((v, i) => (
        <Animated.View
          key={i}
          style={{
            width: size, height: size, borderRadius: size / 2, backgroundColor: color,
            opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] }),
            transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, -size * 0.9] }) }],
          }}
        />
      ))}
    </View>
  );
}
