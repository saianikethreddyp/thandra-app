import React, { useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useIsFocused } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import Svg, { Circle, Defs, Ellipse, G, Line, LinearGradient, Polygon, Rect, Stop } from 'react-native-svg';
import { useBooking } from '../booking';
import { Button } from '../ui';
import { colors, DURATION, EASE, font, MAX_CONTENT_WIDTH, space, type } from '../theme';

// ---------- The moment: a night road drawn in perspective ----------

const D0 = 8;          // camera distance; larger = flatter road
const DASH = 4;        // centre dash length (road units)
const GAP = 5;
const LAMP_EVERY = 14;

// ---------- Vehicles ----------
// Night-muted versions of the fleet on the poster: body colour and a darker cabin.
const PAINT = {
  black: { body: '#1B2330', cabin: '#141B26' },
  white: { body: '#2A3342', cabin: '#1E2633' },
  red: { body: '#3A2226', cabin: '#2A1A1D' },
};
const TAIL_LIGHT = '#E5484D';
const HEAD_LIGHT = '#F3E9D2';
const GLASS = '#0F151F';

type CarSpec = { d: number; lane: -1 | 1; kind: 'suv' | 'hatch' | 'sedan'; paint: keyof typeof PAINT };

// India drives on the left: the left lane moves away (tail lights), the right lane comes toward us (headlights).
const TRAFFIC: CarSpec[] = [
  { d: 30, lane: -1, kind: 'sedan', paint: 'red' },
  { d: 14, lane: 1, kind: 'hatch', paint: 'white' },
  { d: 4, lane: -1, kind: 'suv', paint: 'black' },
];

function Car({ cx, base, w, kind, paint, away }: {
  cx: number; base: number; w: number; kind: CarSpec['kind']; paint: keyof typeof PAINT; away: boolean;
}) {
  const p = PAINT[paint];
  const lift = w * 0.08;                                   // ground clearance
  const bodyH = w * (kind === 'suv' ? 0.36 : 0.3);
  const cabinH = w * (kind === 'suv' ? 0.32 : kind === 'hatch' ? 0.28 : 0.24);
  const bodyTop = base - lift - bodyH;
  const cabinTop = bodyTop - cabinH;
  const lamp = away ? TAIL_LIGHT : HEAD_LIGHT;
  return (
    <G>
      <Ellipse cx={cx} cy={base} rx={w * 0.6} ry={Math.max(1, w * 0.06)} fill="#000" fillOpacity={0.45} />
      <Rect x={cx - w * 0.43} y={base - lift - 1} width={w * 0.14} height={lift + 1} rx={1} fill="#05070B" />
      <Rect x={cx + w * 0.29} y={base - lift - 1} width={w * 0.14} height={lift + 1} rx={1} fill="#05070B" />
      <Polygon
        points={`${cx - w * 0.42},${bodyTop + 1} ${cx + w * 0.42},${bodyTop + 1} ${cx + w * 0.32},${cabinTop} ${cx - w * 0.32},${cabinTop}`}
        fill={p.cabin}
        stroke={colors.onDark}
        strokeOpacity={0.18}
        strokeWidth={1}
      />
      <Polygon
        points={`${cx - w * 0.36},${bodyTop - cabinH * 0.1} ${cx + w * 0.36},${bodyTop - cabinH * 0.1} ${cx + w * 0.29},${cabinTop + cabinH * 0.14} ${cx - w * 0.29},${cabinTop + cabinH * 0.14}`}
        fill={GLASS}
      />
      <Rect x={cx - w / 2} y={bodyTop} width={w} height={bodyH} rx={w * 0.06} fill={p.body} stroke={colors.onDark} strokeOpacity={0.18} strokeWidth={1} />
      <Rect x={cx - w * 0.46} y={bodyTop + bodyH * 0.18} width={w * 0.2} height={bodyH * 0.24} rx={w * 0.03} fill={lamp} />
      <Rect x={cx + w * 0.26} y={bodyTop + bodyH * 0.18} width={w * 0.2} height={bodyH * 0.24} rx={w * 0.03} fill={lamp} />
      {away ? (
        <Rect x={cx - w * 0.1} y={bodyTop + bodyH * 0.55} width={w * 0.2} height={bodyH * 0.2} rx={1} fill="#D9DCE2" fillOpacity={0.8} />
      ) : (
        <Rect x={cx - w * 0.16} y={bodyTop + bodyH * 0.22} width={w * 0.32} height={bodyH * 0.22} rx={w * 0.02} fill="#0A0E14" />
      )}
    </G>
  );
}

function NightRoad({ width: W, height: H }: { width: number; height: number }) {
  const vx = W * 0.62; // vanishing point right of centre, balancing the left-aligned headline
  const roadHalf = W * 0.7; // half width at the bottom edge; the road runs past the screen sides
  const y = (d: number) => (H * D0) / (d + D0);   // depth → screen y (0 = horizon)
  const half = (sy: number) => (roadHalf * sy) / H; // road half width at a screen y

  const dashes: string[] = [];
  for (let d = 0; d < 400; d += DASH + GAP) {
    const y1 = y(d);
    const y2 = y(d + DASH);
    if (y1 - y2 < 0.6) break;
    const w1 = half(y1) * 0.025;
    const w2 = half(y2) * 0.025;
    dashes.push(`${vx - w1},${y1} ${vx + w1},${y1} ${vx + w2},${y2} ${vx - w2},${y2}`);
  }

  const lamps: { x: number; base: number; top: number; arm: number; s: number; side: 1 | -1 }[] = [];
  for (let d = 5; d < 160; d += LAMP_EVERY) {
    const base = y(d);
    const s = base / H; // perspective scale, 1 at the bottom edge
    if (s < 0.04) break;
    for (const side of [-1, 1] as const) {
      lamps.push({ x: vx + side * half(base) * 1.1, base, top: base - H * 0.5 * s, arm: W * 0.07 * s, s, side });
    }
  }

  return (
    <Svg width={W} height={H} accessible={false}>
      <Defs>
        {/* Distance haze: the road dissolves into the night toward the horizon */}
        <LinearGradient id="haze" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={colors.navy} stopOpacity="1" />
          <Stop offset="0.22" stopColor={colors.navy} stopOpacity="0" />
        </LinearGradient>
        {/* The road runs under the actions: fade its near end so the button sits on calm navy */}
        <LinearGradient id="floor" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0.7" stopColor={colors.navy} stopOpacity="0" />
          <Stop offset="1" stopColor={colors.navy} stopOpacity="1" />
        </LinearGradient>
      </Defs>

      <Polygon points={`${vx - roadHalf},${H} ${vx + roadHalf},${H} ${vx + 0.5},0 ${vx - 0.5},0`} fill={colors.navyRaised} />
      <Line x1={vx - roadHalf * 0.94} y1={H} x2={vx} y2={0} stroke={colors.onDark} strokeOpacity={0.3} strokeWidth={1.5} />
      <Line x1={vx + roadHalf * 0.94} y1={H} x2={vx} y2={0} stroke={colors.onDark} strokeOpacity={0.3} strokeWidth={1.5} />
      {dashes.map((p, i) => <Polygon key={i} points={p} fill={colors.gold} />)}

      {lamps.map((l, i) => (
        <React.Fragment key={i}>
          <Line x1={l.x} y1={l.base} x2={l.x} y2={l.top} stroke={colors.onDarkMuted} strokeOpacity={0.6} strokeWidth={Math.max(0.6, 2.5 * l.s)} />
          <Line x1={l.x} y1={l.top} x2={l.x - l.side * l.arm} y2={l.top} stroke={colors.onDarkMuted} strokeOpacity={0.6} strokeWidth={Math.max(0.6, 2 * l.s)} />
          <Circle cx={l.x - l.side * l.arm} cy={l.top + 2 * l.s} r={Math.max(1, 4 * l.s)} fill={colors.gold} />
        </React.Fragment>
      ))}

      {TRAFFIC.map((c, i) => {
        const base = y(c.d);
        return (
          <Car
            key={i}
            cx={vx + c.lane * half(base) * 0.5}
            base={base}
            w={half(base) * 0.55}
            kind={c.kind}
            paint={c.paint}
            away={c.lane === -1}
          />
        );
      })}

      <Rect x={0} y={0} width={W} height={H} fill="url(#haze)" />
      <Rect x={0} y={0} width={W} height={H} fill="url(#floor)" />
      <Line x1={0} y1={0.5} x2={W} y2={0.5} stroke={colors.onDark} strokeOpacity={0.08} strokeWidth={1} />
    </Svg>
  );
}

// ---------- Screen ----------

// One entrance on load: a short fade and rise, staggered.
function useEntrance(count: number) {
  const values = useRef(Array.from({ length: count }, () => new Animated.Value(0))).current;
  useEffect(() => {
    Animated.stagger(
      DURATION.stagger,
      values.map((v) => Animated.timing(v, { toValue: 1, duration: DURATION.enter, easing: EASE, useNativeDriver: true })),
    ).start();
  }, []);
  return values.map((v) => ({
    opacity: v,
    transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }],
  }));
}

export default function SplashScreen() {
  const { startBooking, setPrivacyOpen } = useBooking();
  const insets = useSafeAreaInsets();
  const [road, setRoad] = useState({ width: 0, height: 0 });
  const [brandIn, textIn, roadIn, actionsIn] = useEntrance(4);
  const focused = useIsFocused();

  return (
    <View style={styles.root}>
      {focused ? <StatusBar style="light" /> : null}
      <View style={[styles.column, { paddingTop: insets.top + space.lg }]}>
        <Animated.View style={[styles.brand, brandIn]} accessible accessibilityRole="header" accessibilityLabel="Thandra Self Drive Cars">
          <Text style={styles.wordmark}>THANDRA</Text>
          <Text style={styles.wordmarkSub}>Self drive cars</Text>
        </Animated.View>

        <Animated.View style={[{ marginTop: space.xxxl }, textIn]}>
          <Text style={type.hero}>Drive your way</Text>
          <Text style={[type.hero, { color: colors.onDarkSecondary }]}>Explore Hyderabad</Text>
        </Animated.View>
      </View>

      <Animated.View
        style={[styles.road, roadIn]}
        onLayout={(e) => setRoad({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}
      >
        {road.height > 80 ? <NightRoad width={road.width} height={road.height} /> : null}
      </Animated.View>

      <Animated.View style={[styles.column, styles.actions, { paddingBottom: insets.bottom + space.sm }, actionsIn]}>
        <Button title="Book a car" variant="onDark" icon="arrow-right" onPress={startBooking} accessibilityHint="Choose a branch and fill in your booking" />
        <Button
          title="Privacy policy and data rights"
          variant="link"
          textColor={colors.onDarkMuted}
          onPress={() => setPrivacyOpen(true)}
          style={{ marginTop: space.xs }}
        />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.navy },
  column: { width: '100%', maxWidth: MAX_CONTENT_WIDTH, alignSelf: 'center', paddingHorizontal: space.xl },

  brand: { flexDirection: 'row', alignItems: 'baseline', gap: space.sm },
  wordmark: { fontFamily: font.semibold, color: colors.onDark, fontSize: 18, lineHeight: 24, letterSpacing: 3 },
  wordmarkSub: { fontFamily: font.regular, color: colors.onDarkMuted, fontSize: 13, lineHeight: 20 },


  road: { flex: 1, minHeight: 96, marginTop: space.xl },
  actions: { paddingTop: space.lg, backgroundColor: colors.navy },
});
