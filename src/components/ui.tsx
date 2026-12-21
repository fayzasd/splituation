import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colorFor, theme } from './theme';

export { theme };

/** Older screens use these names. */
export const colors = {
  text: theme.ink,
  muted: theme.sub,
  border: theme.line,
  card: theme.surface,
  primary: theme.accent,
  owes: theme.red,
  owed: theme.green,
  error: theme.red,
};

/** A pill that can be on or off: used to pick the payer, split type, currency and so on. */
export function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={[styles.chip, selected && styles.chipSelected]}
    >
      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{label}</Text>
    </Pressable>
  );
}

export function Button({
  label,
  onPress,
  disabled,
  variant = 'solid',
  style,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  variant?: 'solid' | 'soft' | 'outline';
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        styles.button,
        variant === 'soft' && styles.buttonSoft,
        variant === 'outline' && styles.buttonOutline,
        (pressed || disabled) && { opacity: disabled ? 0.4 : 0.85 },
        style,
      ]}
    >
      <Text style={[styles.buttonText, variant !== 'solid' && { color: theme.accent }]}>{label}</Text>
    </Pressable>
  );
}

export function Section({ title, children, right }: { title: string; children: ReactNode; right?: ReactNode }) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHead}>
        <Text style={styles.sectionTitle}>{title}</Text>
        {right}
      </View>
      {children}
    </View>
  );
}

export function Avatar({ name, size = 36, ring }: { name: string; size?: number; ring?: boolean }) {
  return (
    <View
      style={[
        styles.avatar,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: colorFor(name) },
        ring && { borderWidth: 2, borderColor: '#fff' },
      ]}
    >
      <Text style={[styles.avatarText, { fontSize: size * 0.42 }]}>{name.trim().charAt(0).toUpperCase() || '?'}</Text>
    </View>
  );
}

export function AvatarStack({ names, size = 26, max = 4 }: { names: string[]; size?: number; max?: number }) {
  const shown = names.slice(0, max);
  return (
    <View style={{ flexDirection: 'row' }}>
      {shown.map((n, i) => (
        <View key={`${n}-${i}`} style={{ marginLeft: i === 0 ? 0 : -size * 0.3 }}>
          <Avatar name={n} size={size} ring />
        </View>
      ))}
      {names.length > max && (
        <View style={[styles.more, { width: size, height: size, borderRadius: size / 2, marginLeft: -size * 0.3 }]}>
          <Text style={styles.moreText}>+{names.length - max}</Text>
        </View>
      )}
    </View>
  );
}

/** A square tile with a big emoji, like a dish photo. */
export function EmojiTile({ emoji, size = 48, tint = theme.surface }: { emoji: string; size?: number; tint?: string }) {
  return (
    <View style={[styles.tile, { width: size, height: size, borderRadius: size * 0.3, backgroundColor: tint }]}>
      <Text style={{ fontSize: size * 0.5 }}>{emoji}</Text>
    </View>
  );
}

export type Tone = 'green' | 'red' | 'grey' | 'amber' | 'accent';
const TONES: Record<Tone, [string, string]> = {
  green: [theme.greenSoft, theme.green],
  red: [theme.redSoft, theme.red],
  grey: [theme.surface, theme.sub],
  amber: [theme.amberSoft, theme.amber],
  accent: [theme.accentSoft, theme.accentDark],
};

export function Pill({ label, tone = 'grey' }: { label: string; tone?: Tone }) {
  const [bg, fg] = TONES[tone];
  return (
    <View style={[styles.pill, { backgroundColor: bg }]}>
      <Text style={[styles.pillText, { color: fg }]}>{label}</Text>
    </View>
  );
}

/** Segmented tabs, as bold text with an underline. */
export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
}: {
  tabs: { key: T; label: string }[];
  value: T;
  onChange: (t: T) => void;
}) {
  return (
    <View style={styles.tabs}>
      {tabs.map((t) => (
        <Pressable key={t.key} onPress={() => onChange(t.key)} style={styles.tab} accessibilityRole="tab">
          <Text style={[styles.tabText, value === t.key && styles.tabTextOn]}>{t.label}</Text>
          <View style={[styles.tabBar, value === t.key && styles.tabBarOn]} />
        </Pressable>
      ))}
    </View>
  );
}

/**
 * The sticky bar at the bottom of a screen, like a basket bar: a summary on the left and
 * one big action on the right. Put it after the ScrollView, outside it.
 */
export function StickyBar({
  title,
  subtitle,
  action,
  onPress,
  disabled,
}: {
  title?: string;
  subtitle?: string;
  action: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.stickyWrap, { paddingBottom: Math.max(insets.bottom, 12) }]}>
      <Pressable
        onPress={onPress}
        disabled={disabled}
        accessibilityRole="button"
        style={({ pressed }) => [styles.sticky, (pressed || disabled) && { opacity: disabled ? 0.45 : 0.9 }]}
      >
        {title ? (
          <View style={{ flexShrink: 1 }}>
            <Text style={styles.stickyTitle} numberOfLines={1}>
              {title}
            </Text>
            {subtitle ? (
              <Text style={styles.stickySub} numberOfLines={1}>
                {subtitle}
              </Text>
            ) : null}
          </View>
        ) : null}
        <Text style={[styles.stickyAction, !title && { flex: 1, textAlign: 'center' }]}>{action}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: theme.line,
    backgroundColor: '#fff',
  },
  chipSelected: { backgroundColor: theme.accentSoft, borderColor: theme.accent },
  chipText: { color: theme.ink, fontWeight: '600' },
  chipTextSelected: { color: theme.accentDark },
  button: { backgroundColor: theme.accent, borderRadius: 14, paddingVertical: 15, alignItems: 'center' },
  buttonSoft: { backgroundColor: theme.accentSoft },
  buttonOutline: { backgroundColor: '#fff', borderWidth: 1.5, borderColor: theme.accent },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '800' },
  section: { gap: 10, marginTop: 22 },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sectionTitle: { fontSize: 13, fontWeight: '800', color: theme.sub, textTransform: 'uppercase', letterSpacing: 1.2 },
  avatar: { alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#fff', fontWeight: '800' },
  more: {
    backgroundColor: theme.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#fff',
  },
  moreText: { fontSize: 10, fontWeight: '800', color: theme.sub },
  tile: { alignItems: 'center', justifyContent: 'center' },
  pill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, alignSelf: 'flex-start' },
  pillText: { fontSize: 12, fontWeight: '800' },
  tabs: { flexDirection: 'row', gap: 22, borderBottomWidth: 1, borderBottomColor: theme.line },
  tab: { paddingTop: 6, gap: 8 },
  tabText: { fontSize: 15, fontWeight: '700', color: theme.faint },
  tabTextOn: { color: theme.ink },
  tabBar: { height: 3, borderRadius: 3, backgroundColor: 'transparent' },
  tabBarOn: { backgroundColor: theme.accent },
  stickyWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 14,
    paddingTop: 10,
    backgroundColor: 'rgba(255,255,255,0.96)',
  },
  sticky: {
    backgroundColor: theme.accent,
    borderRadius: 16,
    paddingHorizontal: 18,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  stickyTitle: { color: '#fff', fontSize: 16, fontWeight: '800' },
  stickySub: { color: 'rgba(255,255,255,0.85)', fontSize: 12, fontWeight: '600', marginTop: 1 },
  stickyAction: { color: '#fff', fontSize: 16, fontWeight: '800' },
});
