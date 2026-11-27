import { Text, View } from "react-native";
import Svg, { Circle, Line, Path } from "react-native-svg";
import { fonts, palette, radius, useTheme } from "../../theme/brand";
import { headingLabel } from "../../map/heading";
import { useHeading } from "../../map/useHeading";

const SIZE = 56;
const LOW_ACCURACY = 1; // Android sensor accuracy 0–1 means "needs calibration"

/** Live compass: the dial turns so N always points to real north. */
export function Compass({ heading, accuracy }: { heading: number | null; accuracy: number | null }) {
  const t = useTheme();
  const calibrate = heading !== null && accuracy !== null && accuracy <= LOW_ACCURACY;
  const c = SIZE / 2;
  const letter = (ch: string, x: number, y: number, color: string) => (
    <Text
      style={{
        position: "absolute",
        left: x - 6,
        top: y - 7,
        width: 12,
        textAlign: "center",
        fontFamily: fonts.bold,
        fontSize: 9,
        color,
      }}
    >
      {ch}
    </Text>
  );

  return (
    <View style={{ alignItems: "center", gap: 4 }}>
      <View
        style={{
          width: SIZE,
          height: SIZE,
          borderRadius: radius.dot,
          backgroundColor: t.surface + "EB",
          borderWidth: 1,
          borderColor: t.border,
        }}
      >
        <View
          style={{
            width: SIZE,
            height: SIZE,
            transform: [{ rotate: `${-(heading ?? 0)}deg` }],
            opacity: heading === null ? 0.4 : 1,
          }}
        >
          <Svg width={SIZE} height={SIZE}>
            <Circle cx={c} cy={c} r={c - 6} stroke={t.hairline} strokeWidth={1} fill="none" />
            {[90, 180, 270].map((a) => (
              <Line
                key={a}
                x1={c}
                y1={7}
                x2={c}
                y2={11}
                stroke={t.textTertiary}
                strokeWidth={1.5}
                transform={`rotate(${a} ${c} ${c})`}
              />
            ))}
            <Path d={`M${c} 5 L${c + 4} 13 L${c - 4} 13 Z`} fill={palette.carmine} />
          </Svg>
          {letter("N", c, 19, palette.carmine)}
          {letter("E", SIZE - 17, c, t.textSecondary)}
          {letter("S", c, SIZE - 17, t.textSecondary)}
          {letter("W", 17, c, t.textSecondary)}
        </View>
        {/* fixed index at the top: the direction the phone is facing */}
        <View
          style={{
            position: "absolute",
            top: -1,
            left: c - 1,
            width: 2,
            height: 6,
            backgroundColor: t.text,
            borderRadius: 1,
          }}
        />
      </View>
      <Text style={{ fontFamily: fonts.semibold, fontSize: 11, color: t.text }}>
        {calibrate ? "Calibrate" : headingLabel(heading)}
      </Text>
    </View>
  );
}

/** Compass fed by the shared heading reading (only this re-renders on heading changes). */
export function LiveCompass() {
  const { heading, accuracy } = useHeading(true);
  return <Compass heading={heading} accuracy={accuracy} />;
}
