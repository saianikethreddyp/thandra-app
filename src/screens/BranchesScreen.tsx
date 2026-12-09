import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import Svg, { Circle, Ellipse, G, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { BRANCHES, RootStackParamList, useBooking } from '../booking';
import { ICON_SIZE, ScreenBody } from '../ui';
import { colors, font, radius, space, type } from '../theme';

// ---------- The moment: where the branches are ----------
// Approximate coordinates; the map is a guide, not a street map.
const BRANCH_COORDS: Record<string, { lat: number; lon: number; labelSide: 1 | -1 }> = {
  JNTU: { lat: 17.4933, lon: 78.3915, labelSide: 1 },
  Madhapur: { lat: 17.4483, lon: 78.3915, labelSide: 1 },
  Dilshuknagar: { lat: 17.3687, lon: 78.5247, labelSide: -1 },
  'B.N reddy nagar': { lat: 17.3354, lon: 78.565, labelSide: -1 },
};
const BOUNDS = { west: 78.355, east: 78.605, north: 17.52, south: 17.31 };
const MUSI: [number, number][] = [
  [17.392, 78.355], [17.383, 78.41], [17.377, 78.45], [17.371, 78.485], [17.366, 78.515], [17.359, 78.55], [17.352, 78.605],
];
const HUSSAIN_SAGAR = { lat: 17.4239, lon: 78.4738 };

function BranchMap({ width, selected, onPick }: { width: number; selected: string; onPick: (b: string) => void }) {
  const height = Math.round(width * 0.64);
  const x = (lon: number) => ((lon - BOUNDS.west) / (BOUNDS.east - BOUNDS.west)) * width;
  const y = (lat: number) => ((BOUNDS.north - lat) / (BOUNDS.north - BOUNDS.south)) * height;
  const label = { fontFamily: font.medium, fontSize: 12 };

  return (
    <Svg width={width} height={height} accessible={false}>
      <Rect x={0} y={0} width={width} height={height} fill={colors.land} />
      <Polyline
        points={MUSI.map(([la, lo]) => `${x(lo)},${y(la)}`).join(' ')}
        fill="none" stroke={colors.water} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round"
      />
      <SvgText x={x(78.37)} y={y(17.388) + 18} fill={colors.textMuted} {...label} fontFamily={font.regular}>Musi</SvgText>
      <Ellipse cx={x(HUSSAIN_SAGAR.lon)} cy={y(HUSSAIN_SAGAR.lat)} rx={width * 0.045} ry={width * 0.06} fill={colors.water} />
      <SvgText x={x(HUSSAIN_SAGAR.lon) + width * 0.06} y={y(HUSSAIN_SAGAR.lat) + 4} fill={colors.textMuted} {...label} fontFamily={font.regular}>
        Hussain Sagar
      </SvgText>

      {BRANCHES.map((b) => {
        const c = BRANCH_COORDS[b];
        if (!c) return null;
        const px = x(c.lon);
        const py = y(c.lat);
        const on = b === selected;
        return (
          <G key={b} onPress={() => onPick(b)}>
            <Circle cx={px} cy={py} r={22} fill="transparent" />
            {on ? <Circle cx={px} cy={py} r={13} fill={colors.gold} fillOpacity={0.25} /> : null}
            <Circle cx={px} cy={py} r={on ? 7 : 6} fill={on ? colors.gold : colors.surface} stroke={on ? colors.goldInk : colors.ink} strokeWidth={2} />
            <SvgText
              x={px + c.labelSide * 14}
              y={py + 4}
              textAnchor={c.labelSide === 1 ? 'start' : 'end'}
              fill={colors.text}
              {...label}
            >
              {b}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

// ---------- Screen ----------

export default function BranchesScreen({ navigation }: NativeStackScreenProps<RootStackParamList, 'Branches'>) {
  const { branch: selected, setBranch } = useBooking();
  const [mapWidth, setMapWidth] = useState(0);
  const pick = (b: string) => { setBranch(b); navigation.navigate('Details'); };

  return (
    <ScreenBody>
      <Text style={type.title} accessibilityRole="header">Where will you pick up?</Text>
      <Text style={[type.secondary, { marginTop: space.sm, marginBottom: space.xl }]}>Four branches across Hyderabad</Text>

      <View style={styles.map} onLayout={(e) => setMapWidth(e.nativeEvent.layout.width)}>
        {mapWidth > 0 ? <BranchMap width={mapWidth} selected={selected} onPick={pick} /> : null}
      </View>

      <View style={styles.list}>
        {BRANCHES.map((b, i) => {
          const on = b === selected;
          return (
            <Pressable
              key={b}
              onPress={() => pick(b)}
              accessibilityRole="button"
              accessibilityLabel={`${b} branch`}
              accessibilityState={{ selected: on }}
              style={({ pressed }) => [styles.row, i > 0 && styles.rowDivider, pressed && { backgroundColor: colors.raised }]}
            >
              <View style={[styles.dot, on && { backgroundColor: colors.gold, borderColor: colors.goldInk }]} />
              <Text style={[type.heading, { flex: 1 }]}>{b}</Text>
              <Feather name="chevron-right" size={ICON_SIZE} color={colors.textMuted} />
            </Pressable>
          );
        })}
      </View>
    </ScreenBody>
  );
}

const styles = StyleSheet.create({
  map: { borderRadius: radius.card, overflow: 'hidden', borderWidth: 1, borderColor: colors.hairline },
  list: { marginTop: space.lg, backgroundColor: colors.surface, borderRadius: radius.card, borderWidth: 1, borderColor: colors.hairline, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 56, paddingHorizontal: space.lg },
  rowDivider: { borderTopWidth: 1, borderTopColor: colors.hairline },
  dot: { width: 10, height: 10, borderRadius: 5, borderWidth: 2, borderColor: colors.ink, backgroundColor: colors.surface, marginRight: space.md },
});
