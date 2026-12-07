import Svg, { Circle, Defs, LinearGradient, Mask, Path, Rect, Stop } from 'react-native-svg';

const P_BODY = 'M14 6H35A20 20 0 0 1 35 46H26V54A4 4 0 0 1 22 58H14A4 4 0 0 1 10 54V10A4 4 0 0 1 14 6Z';
const ARROW = 'M27.5 19.5H37.5V14.8L48.2 26L37.5 37.2V32.5H27.5Z';
/** "The Intelligent P" — same geometry as branding/logo/plateping-mark*.svg. */
export function Mark({ size = 48, dark = true }: { size?: number; dark?: boolean }) {
  const [a, b, c] = dark ? ['#3B5BDB', '#6D83F2', '#B79CFF'] : ['#14224F', '#2F4FD8', '#7C3AED'];
  const [d1, d2] = dark ? ['#FFFFFF', '#C4B5FD'] : ['#A78BFA', '#7C3AED'];
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" accessibilityLabel="PlatePing">
      <Defs>
        <LinearGradient id="g" x1="10" y1="58" x2="56" y2="6" gradientUnits="userSpaceOnUse"><Stop offset="0" stopColor={a} /><Stop offset="0.5" stopColor={b} /><Stop offset="1" stopColor={c} /></LinearGradient>
        <LinearGradient id="d" x1="37" y1="48" x2="46" y2="57" gradientUnits="userSpaceOnUse"><Stop offset="0" stopColor={d1} /><Stop offset="1" stopColor={d2} /></LinearGradient>
        <Mask id="m"><Rect width="64" height="64" fill="#fff" /><Path d={ARROW} fill="#000" stroke="#000" strokeWidth={1.6} strokeLinejoin="round" /></Mask>
      </Defs>
      <Path d={P_BODY} fill="url(#g)" mask="url(#m)" />
      <Circle cx={41} cy={52} r={4.6} fill="url(#d)" />
    </Svg>
  );
}
