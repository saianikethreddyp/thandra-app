import React from 'react';
import Svg, { Circle, Polygon } from 'react-native-svg';

// Side profiles, facing right, in a 100 × 40 box with the ground at y = 34.
type Profile = { body: number[][]; glass: number[][]; wheels: [number, number]; r: number };

const PROFILES: Record<string, Profile> = {
  Hatchback: {
    body: [[10, 33], [9, 20], [16, 11], [52, 10], [65, 20], [88, 23], [91, 29], [91, 33]],
    glass: [[13, 20], [18, 13], [50, 12.5], [60, 20]],
    wheels: [24, 76], r: 6.5,
  },
  Sedan: {
    body: [[3, 33], [3, 24], [20, 22], [32, 12], [60, 11], [73, 21], [95, 24], [98, 29], [98, 33]],
    glass: [[23, 22], [33, 14], [58, 13.5], [68, 21]],
    wheels: [20, 79], r: 6.5,
  },
  'Compact SUV': {
    body: [[5, 32], [5, 15], [10, 8], [60, 7], [72, 18], [93, 21], [96, 28], [96, 32]],
    glass: [[9, 18], [13, 10], [58, 9.5], [67, 18]],
    wheels: [21, 78], r: 7.5,
  },
  SUV: {
    body: [[3, 31], [3, 11], [7, 4], [64, 4], [75, 15], [96, 18], [98, 27], [98, 31]],
    glass: [[7, 15], [10, 6.5], [62, 6.5], [70, 15]],
    wheels: [20, 80], r: 8.5,
  },
  '7-seater': {
    body: [[2, 32], [2, 13], [8, 6], [70, 6], [81, 18], [97, 21], [98, 29], [98, 32]],
    glass: [[6, 16], [10, 8.5], [68, 8.5], [76, 18]],
    wheels: [19, 81], r: 7,
  },
};

const pts = (p: number[][]) => p.map(([x, y]) => `${x},${y}`).join(' ');

export default function CarProfile({ type, width, color, glass, tyre }: {
  type: string; width: number; color: string; glass: string; tyre: string;
}) {
  const height = width * 0.4;
  if (type === 'No preference') {
    // Any car: the sedan as an outline
    const p = PROFILES.Sedan;
    return (
      <Svg width={width} height={height} viewBox="0 0 100 40">
        <Polygon points={pts(p.body)} fill="none" stroke={color} strokeWidth={1.2} strokeDasharray="3 2.5" strokeLinejoin="round" />
        {p.wheels.map((x) => <Circle key={x} cx={x} cy={33} r={p.r} fill="none" stroke={color} strokeWidth={1.2} strokeDasharray="3 2.5" />)}
      </Svg>
    );
  }
  const p = PROFILES[type];
  if (!p) return null;
  return (
    <Svg width={width} height={height} viewBox="0 0 100 40">
      <Polygon points={pts(p.body)} fill={color} strokeLinejoin="round" stroke={color} strokeWidth={1.5} />
      <Polygon points={pts(p.glass)} fill={glass} />
      {p.wheels.map((x) => (
        <React.Fragment key={x}>
          <Circle cx={x} cy={33} r={p.r + 1.2} fill={color} />
          <Circle cx={x} cy={33} r={p.r} fill={tyre} />
          <Circle cx={x} cy={33} r={p.r * 0.42} fill={glass} />
        </React.Fragment>
      ))}
    </Svg>
  );
}
