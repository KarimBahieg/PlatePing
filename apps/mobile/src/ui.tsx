import React from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { c, gradient } from './theme';

export const Screen = ({ children, scroll = true }: { children: React.ReactNode; scroll?: boolean }) => scroll
  ? <ScrollView style={{ flex: 1, backgroundColor: c.cloud }} contentContainerStyle={{ padding: 20, gap: 16 }} keyboardShouldPersistTaps="handled">{children}</ScrollView>
  : <View style={{ flex: 1, backgroundColor: c.cloud, padding: 20, gap: 16 }}>{children}</View>;
export const H1 = ({ children }: { children: React.ReactNode }) => <Text accessibilityRole="header" style={s.h1}>{children}</Text>;
export const P = ({ children, muted, style }: { children: React.ReactNode; muted?: boolean; style?: object }) => <Text style={[s.p, muted && { color: c.slate600 }, style]}>{children}</Text>;

export function Button({ title, onPress, variant = 'primary', busy, disabled }: { title: string; onPress: () => void; variant?: 'primary' | 'secondary' | 'danger' | 'signal'; busy?: boolean; disabled?: boolean }) {
  const bg = variant === 'danger' ? c.danger : variant === 'signal' ? c.signal : c.white;
  const fg = variant === 'secondary' ? c.midnight : variant === 'signal' ? c.midnight : c.white;
  const inner = busy ? <ActivityIndicator color={fg} /> : <Text style={{ color: fg, fontWeight: '700', fontSize: 16 }}>{title}</Text>;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={title} accessibilityState={{ disabled: !!(disabled || busy), busy }} disabled={disabled || busy} onPress={onPress}
      style={({ pressed }) => [{ opacity: disabled ? 0.5 : pressed ? 0.85 : 1, borderRadius: 12, overflow: 'hidden' }, variant === 'secondary' && { borderWidth: 1, borderColor: c.slate300 }]}>
      {variant === 'primary'
        ? <LinearGradient colors={gradient.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={s.btn}>{inner}</LinearGradient>
        : <Pressable disabled style={[s.btn, { backgroundColor: bg }]}>{inner}</Pressable>}
    </Pressable>
  );
}
export function Field({ label, error, ...p }: TextInputProps & { label: string; error?: string | null }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={s.label}>{label}</Text>
      <TextInput accessibilityLabel={label} placeholderTextColor={c.slate500} style={[s.input, error ? { borderColor: c.danger } : null, p.multiline && { minHeight: 90, textAlignVertical: 'top' }]} {...p} />
      {error ? <Text accessibilityRole="alert" style={{ color: c.danger, fontSize: 13 }}>{error}</Text> : null}
    </View>
  );
}
export const Badge = ({ text, tone = 'info' }: { text: string; tone?: 'info' | 'success' | 'warn' | 'danger' }) => (
  <View style={{ alignSelf: 'flex-start', borderRadius: 99, paddingHorizontal: 10, paddingVertical: 3, backgroundColor: tone === 'success' ? c.successBg : tone === 'warn' ? c.warnBg : tone === 'danger' ? c.dangerBg : c.infoBg }}><Text style={{ fontSize: 13, fontWeight: '600', color: c.midnight }}>{text}</Text></View>
);
export function PlateBadge({ plate, code }: { plate: string; code?: string }) {
  return (
    <View style={{ flexDirection: 'row', alignSelf: 'flex-start', borderWidth: 2, borderColor: c.midnight, borderRadius: 10, overflow: 'hidden', backgroundColor: c.white }}>
      <View style={{ backgroundColor: c.electric, paddingHorizontal: 8, justifyContent: 'center' }}><Text style={{ color: c.white, fontSize: 11, fontWeight: '800' }}>{code ?? 'PP'}</Text></View>
      <Text style={{ paddingHorizontal: 12, paddingVertical: 8, fontSize: 20, fontWeight: '800', letterSpacing: 2, color: c.midnight, fontFamily: 'Courier' }}>{plate}</Text>
    </View>
  );
}
export const Notice = ({ text, tone = 'info' }: { text: string; tone?: 'info' | 'danger' | 'warn' }) => (
  <View accessibilityRole={tone === 'danger' ? 'alert' : undefined} style={{ padding: 12, borderRadius: 10, backgroundColor: tone === 'danger' ? c.dangerBg : tone === 'warn' ? c.warnBg : c.infoBg }}><Text style={{ color: c.midnight, fontSize: 14, lineHeight: 20 }}>{text}</Text></View>
);
export const Spinner = () => <ActivityIndicator style={{ margin: 24 }} color={c.electric} />;
const s = StyleSheet.create({
  h1: { fontSize: 28, fontWeight: '800', color: c.midnight, lineHeight: 34 }, p: { fontSize: 16, lineHeight: 23, color: c.slate800 }, label: { fontSize: 14, fontWeight: '600', color: c.slate800 },
  input: { minHeight: 48, borderRadius: 10, borderWidth: 1, borderColor: c.slate300, backgroundColor: c.white, paddingHorizontal: 14, fontSize: 16, color: c.midnight },
  btn: { minHeight: 50, borderRadius: 12, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18 },
});

export function Hero({ eyebrow, title, sub, children }: { eyebrow?: string; title: string; sub?: string; children?: React.ReactNode }) {
  return (
    <LinearGradient colors={gradient.ground} start={{ x: 0, y: 1 }} end={{ x: 1, y: 0 }} style={{ borderRadius: 24, padding: 22, gap: 8 }}>
      {eyebrow ? <Text style={{ color: '#C4B5FD', fontWeight: '600', fontSize: 13 }}>{eyebrow}</Text> : null}
      <Text accessibilityRole="header" style={{ color: '#fff', fontSize: 28, fontWeight: '800', lineHeight: 34 }}>{title}</Text>
      {sub ? <Text style={{ color: '#CBD5E1', fontSize: 15, lineHeight: 21 }}>{sub}</Text> : null}
      {children ? <View style={{ marginTop: 10, gap: 10 }}>{children}</View> : null}
    </LinearGradient>
  );
}
export function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <View style={{ flex: 1, backgroundColor: c.white, borderRadius: 16, padding: 14, borderWidth: 1, borderColor: c.slate200 }}>
      <Text style={{ fontSize: 12, color: c.slate600, fontWeight: '600' }}>{label}</Text>
      <Text style={{ fontSize: 26, fontWeight: '800', color: c.midnight, marginTop: 6 }}>{value}</Text>
    </View>
  );
}
export const Card = ({ children, onPress, label }: { children: React.ReactNode; onPress?: () => void; label?: string }) => {
  const body = <View style={{ backgroundColor: c.white, borderRadius: 18, padding: 16, borderWidth: 1, borderColor: c.slate200, gap: 10 }}>{children}</View>;
  return onPress ? <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}>{body}</Pressable> : body;
};
/** Segmented progress bar, e.g. verification (3 steps) or alert status (5 steps). */
export function Steps({ total, done, labels, doneColor }: { total: number; done: number; labels?: string[]; doneColor?: string }) {
  return (
    <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: total, now: Math.min(done, total) }}>
      <View style={{ flexDirection: 'row', gap: 4 }}>{Array.from({ length: total }, (_, i) => <View key={i} style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: i < done ? (i === total - 1 && doneColor ? doneColor : c.cobalt) : c.slate200 }} />)}</View>
      {labels ? <Text style={{ marginTop: 6, fontSize: 12, color: c.slate600 }}>{labels[Math.max(0, Math.min(done, total) - 1)] ?? ''}</Text> : null}
    </View>
  );
}
export function Chip({ title, onPress }: { title: string; onPress: () => void }) {
  return <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ paddingHorizontal: 14, minHeight: 40, justifyContent: 'center', borderRadius: 20, borderWidth: 1, borderColor: c.slate300, backgroundColor: pressed ? c.electric50 : c.white })}><Text style={{ color: c.midnight, fontWeight: '600' }}>{title}</Text></Pressable>;
}
