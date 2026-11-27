import { useMemo } from "react";
import { Animated, Text, View } from "react-native";
import Svg, { Circle, Line, Path, Text as SvgText } from "react-native-svg";
import { fonts, palette, useTheme } from "../../theme/brand";
import { headingLabel } from "../../map/heading";
import { useHeading } from "../../map/useHeading";

const SIZE = 64;
const C = SIZE / 2; // every part is drawn around this one centre
const RING = C - 3;

/**
 * Live compass, outline only. The dial turns (at display rate, via the
 * animated angle) so N always points to real north; the fixed mark at the
 * top is the direction the phone's top edge faces.
 */
export function Compass({ heading, angle }: { heading: number | null; angle: Animated.Value }) {
  const t = useTheme();
  const rotate = useMemo(
    () => angle.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "-1deg"], extrapolate: "extend" }),
    [angle],
  );
  const halo = t.surface + "99"; // keeps thin lines legible over satellite imagery
  const letter = (ch: string, a: number, color: string) => {
    const r = RING - 12;
    const x = C + r * Math.sin((a * Math.PI) / 180);
    const y = C - r * Math.cos((a * Math.PI) / 180);
    const common = { x, y: y + 3.2, textAnchor: "middle" as const, fontSize: 9, fontFamily: fonts.bold }; // +3.2: optical centre of 9 px caps
    return [
      <SvgText key={ch + "-halo"} {...common} fill={halo} stroke={halo} strokeWidth={2.5}>
        {ch}
      </SvgText>,
      <SvgText key={ch} {...common} fill={color}>
        {ch}
      </SvgText>,
    ];
  };

  return (
    <View style={{ alignItems: "center", gap: 4 }}>
      <View style={{ width: SIZE, height: SIZE }}>
        <Animated.View
          testID="compass-dial"
          style={{ width: SIZE, height: SIZE, opacity: heading === null ? 0.4 : 1, transform: [{ rotate }] }}
        >
          <Svg testID="compass-svg" width={SIZE} height={SIZE}>
            <Circle cx={C} cy={C} r={RING} stroke={halo} strokeWidth={3} fill="none" />
            <Circle cx={C} cy={C} r={RING} stroke={t.text} strokeWidth={1.25} fill="none" />
            {Array.from({ length: 8 }, (_, i) => i * 45).map((a) => (
              <Line
                key={a}
                x1={C}
                y1={C - RING + 1}
                x2={C}
                y2={C - RING + (a % 90 === 0 ? 6 : 4)}
                stroke={a === 0 ? palette.carmine : t.text}
                strokeWidth={a % 90 === 0 ? 1.5 : 1}
                strokeLinecap="round"
                transform={`rotate(${a} ${C} ${C})`}
              />
            ))}
            {/* north chevron, outlined */}
            <Path
              d={`M${C - 5} ${C - 6} L${C} ${C - 15} L${C + 5} ${C - 6}`}
              stroke={palette.carmine}
              strokeWidth={1.75}
              strokeLinejoin="round"
              strokeLinecap="round"
              fill="none"
            />
            {letter("N", 0, palette.carmine)}
            {letter("E", 90, t.text)}
            {letter("S", 180, t.text)}
            {letter("W", 270, t.text)}
          </Svg>
        </Animated.View>
        {/* fixed index at the top: where the phone points */}
        <Svg width={SIZE} height={SIZE} style={{ position: "absolute" }} pointerEvents="none">
          <Path
            d={`M${C - 4} 0 L${C} 5 L${C + 4} 0`}
            stroke={t.text}
            strokeWidth={1.5}
            strokeLinejoin="round"
            fill="none"
          />
        </Svg>
      </View>
      <Text
        style={{
          fontFamily: fonts.semibold,
          fontSize: 11,
          color: t.text,
          textShadowColor: t.surface,
          textShadowRadius: 3,
        }}
      >
        {headingLabel(heading)}
      </Text>
    </View>
  );
}

/** Compass fed by the shared heading (only this re-renders on label changes). */
export function LiveCompass() {
  const { heading, angle } = useHeading(true);
  return <Compass heading={heading} angle={angle} />;
}
