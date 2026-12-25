import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { colors } from '@/theme';

const ALPHA_GLYPH =
  'M16.5 8.5C15.2 13.4 13.4 16.5 10.3 16.5C7.9 16.5 6.6 14.7 6.6 12.4C6.6 9.7 8.4 7.6 10.8 7.6C13.6 7.6 14.6 11 16 13.9C16.8 15.6 17.6 16.5 18.6 16.5';

type MarkProps = {
  size?: number;
};

export function AlphaIcon({ size = 14 }: MarkProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Circle cx={12} cy={12} r={11} fill={colors.alpha} stroke={colors.background} strokeWidth={1.2} />
      <Path d={ALPHA_GLYPH} fill="none" stroke={colors.onAccent} strokeWidth={2.4} strokeLinecap="round" />
    </Svg>
  );
}

const CLOUD_PARTS = [
  { cx: 7.2, cy: 14.2, r: 4.6 },
  { cx: 12.4, cy: 9.2, r: 6 },
  { cx: 17.2, cy: 13.6, r: 4.8 },
] as const;

export function GigantamaxIcon({ size = 14 }: MarkProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {CLOUD_PARTS.map((part) => (
        <Circle key={part.cx} cx={part.cx} cy={part.cy} r={part.r + 1.3} fill={colors.background} />
      ))}
      <Rect x={1.3} y={13} width={21.5} height={9.6} rx={4.8} fill={colors.background} />
      {CLOUD_PARTS.map((part) => (
        <Circle key={part.cx} cx={part.cx} cy={part.cy} r={part.r} fill={colors.gigantamax} />
      ))}
      <Rect x={2.6} y={14.2} width={18.9} height={7.1} rx={3.55} fill={colors.gigantamax} />
      <Path
        d="M9.4 10.2A3.2 3.2 0 0 1 13.2 7.4"
        fill="none"
        stroke={colors.onAccent}
        strokeWidth={1.6}
        strokeLinecap="round"
        opacity={0.8}
      />
    </Svg>
  );
}
