import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import type { ComponentProps, ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { avatarTone, initials, tabular, theme, type, type IconName } from './theme';

export { theme, type };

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

type MaterialName = ComponentProps<typeof MaterialIcons>['name'];

/** Material icon. A few names come from the community set (e.g. shield-lock-outline). */
export function Icon({
  name,
  size = 20,
  color = theme.ink,
}: {
  name: MaterialName | 'shield-lock-outline';
  size?: number;
  color?: string;
}) {
  if (name === 'shield-lock-outline') return <MaterialCommunityIcons name={name} size={size} color={color} />;
  return <MaterialIcons name={name} size={size} color={color} />;
}

/** White card with a hairline border. */
export function Card({
  children,
  style,
  tone = 'plain',
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  tone?: 'plain' | 'accent';
}) {
  return (
    <View style={[styles.card, tone === 'accent' && { backgroundColor: theme.accentSoft }, style]}>{children}</View>
  );
}

/** A pill that can be on or off: used to pick the payer, split type, currency and so on. */
export function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={({ pressed }) => [styles.chip, selected && styles.chipSelected, pressed && styles.pressed]}
    >
      <Text style={[type.labelMd, { color: selected ? theme.accentDark : theme.ink }]}>{label}</Text>
    </Pressable>
  );
}

/** Rounded button with a leading icon, used for quick actions. */
export function IconChip({ icon, label, onPress }: { icon: MaterialName; label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.iconChip, pressed && styles.pressed]}
    >
      <Icon name={icon} size={18} color={theme.accentDark} />
      <Text style={[type.labelMd, { color: theme.ink }]}>{label}</Text>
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
  /** solid: tangerine. dark: ink. soft: tangerine-soft. outline: bordered. */
  variant?: 'solid' | 'dark' | 'soft' | 'outline';
  style?: StyleProp<ViewStyle>;
}) {
  const bg = { solid: theme.accent, dark: theme.ink, soft: theme.accentSoft, outline: theme.card }[variant];
  const fg = { solid: theme.ink, dark: theme.card, soft: theme.accentDark, outline: theme.accentDark }[variant];
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: bg },
        variant === 'outline' && { borderWidth: 1, borderColor: theme.line },
        pressed && styles.pressed,
        disabled && { opacity: 0.4 },
        style,
      ]}
    >
      <Text style={[type.labelLg, { color: fg }]}>{label}</Text>
    </Pressable>
  );
}

export function Section({ title, children, right }: { title: string; children: ReactNode; right?: ReactNode }) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHead}>
        <Text style={[type.titleLg, { color: theme.ink }]}>{title}</Text>
        {right}
      </View>
      {children}
    </View>
  );
}

/** Initials in a soft circle. `dark` is the ink version used for "me". */
export function Avatar({
  name,
  size = 36,
  ring,
  dark,
  dot,
}: {
  name: string;
  size?: number;
  ring?: boolean;
  dark?: boolean;
  dot?: boolean;
}) {
  const [bg, fg] = dark ? [theme.ink, theme.card] : avatarTone(name);
  return (
    <View
      style={[
        styles.avatar,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: bg },
        ring && { borderWidth: 2, borderColor: theme.card },
      ]}
    >
      <Text style={[type.labelSm, { color: fg, fontSize: Math.max(11, size * 0.32) }]}>{initials(name)}</Text>
      {dot && <View style={styles.avatarDot} />}
    </View>
  );
}

export function AvatarStack({ names, size = 28, max = 2 }: { names: string[]; size?: number; max?: number }) {
  const shown = names.length > max + 1 ? names.slice(0, max) : names;
  const extra = names.length - shown.length;
  return (
    <View style={{ flexDirection: 'row' }}>
      {shown.map((n, i) => (
        <View key={`${n}-${i}`} style={{ marginLeft: i === 0 ? 0 : -6 }}>
          <Avatar name={n} size={size} ring />
        </View>
      ))}
      {extra > 0 && (
        <View style={[styles.more, { width: size, height: size, borderRadius: size / 2, marginLeft: -6 }]}>
          <Text style={[type.labelSm, { color: theme.ink }]}>+{extra}</Text>
        </View>
      )}
    </View>
  );
}

/** Rounded square with a Material icon: the "photo" of a group or expense. */
export function IconTile({
  icon,
  size = 48,
  tinted,
}: {
  icon: IconName | MaterialName;
  size?: number;
  tinted?: boolean;
}) {
  return (
    <View
      style={[
        styles.tile,
        { width: size, height: size, borderRadius: size >= 56 ? theme.radius.lg : theme.radius.md },
        { backgroundColor: tinted ? theme.accentSoft : theme.surface },
      ]}
    >
      <Icon name={icon} size={size / 2} color={tinted ? theme.accentDark : theme.ink} />
    </View>
  );
}

export type Tone = 'green' | 'red' | 'grey' | 'amber' | 'accent';
const TONES: Record<Tone, [string, string | null]> = {
  green: [theme.greenSoft, theme.green],
  red: [theme.redSoft, theme.red],
  grey: [theme.surfaceHigh, null],
  amber: [theme.amberSoft, theme.amber],
  accent: [theme.accentSoft, theme.accent],
};

/** Status badge: soft background, dark text, coloured dot. */
export function Pill({ label, tone = 'grey', dot = tone !== 'grey' }: { label: string; tone?: Tone; dot?: boolean }) {
  const [bg, dotColor] = TONES[tone];
  return (
    <View style={[styles.pill, { backgroundColor: bg }]} accessibilityRole="text">
      {dot && dotColor && <View style={[styles.pillDot, { backgroundColor: dotColor }]} />}
      <Text style={[type.labelSm, tabular, { color: theme.ink }]}>{label}</Text>
    </View>
  );
}

/** A one-line notice with an action on the right. */
export function Banner({
  icon,
  title,
  text,
  action,
  onPress,
}: {
  icon: MaterialName | 'shield-lock-outline';
  title: string;
  text: string;
  action: string;
  onPress: () => void;
}) {
  return (
    <View style={styles.banner} accessibilityLabel={title}>
      <View style={{ flexDirection: 'row', gap: theme.space.md, flex: 1, minWidth: 0 }}>
        <View style={{ marginTop: 2 }}>
          <Icon name={icon} size={20} color={theme.accentDark} />
        </View>
        <View style={{ flex: 1, gap: theme.space.xs }}>
          <Text style={[type.labelMd, { color: theme.ink }]}>{title}</Text>
          <Text style={[type.bodySm, { color: theme.sub }]}>{text}</Text>
        </View>
      </View>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        style={({ pressed }) => [styles.bannerButton, pressed && styles.pressed]}
      >
        <Text style={[type.labelMd, { color: theme.accentDark }]}>{action}</Text>
      </Pressable>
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
        <Pressable
          key={t.key}
          onPress={() => onChange(t.key)}
          style={styles.tab}
          accessibilityRole="tab"
          accessibilityState={{ selected: value === t.key }}
        >
          <Text style={[type.labelLg, { color: value === t.key ? theme.ink : theme.faint }]}>{t.label}</Text>
          <View style={[styles.tabBar, value === t.key && styles.tabBarOn]} />
        </Pressable>
      ))}
    </View>
  );
}

/**
 * The sticky bar at the bottom of a screen: a summary on the left and the action on the right,
 * on one tangerine button. Put it after the ScrollView, outside it.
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
    <View style={[styles.stickyWrap, { paddingBottom: Math.max(insets.bottom, theme.space.lg) }]}>
      <Pressable
        onPress={onPress}
        disabled={disabled}
        accessibilityRole="button"
        style={({ pressed }) => [styles.sticky, pressed && styles.pressed, disabled && { opacity: 0.45 }]}
      >
        {title ? (
          <View style={{ flexShrink: 1 }}>
            <Text style={[type.labelMd, tabular, { color: theme.ink }]} numberOfLines={1}>
              {title}
            </Text>
            {subtitle ? (
              <Text style={[type.labelSm, { color: 'rgba(27,30,40,0.7)' }]} numberOfLines={1}>
                {subtitle}
              </Text>
            ) : null}
          </View>
        ) : null}
        <Text style={[type.labelLg, { color: theme.ink }, !title && { flex: 1, textAlign: 'center' }]}>{action}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.9, transform: [{ scale: 0.98 }] },
  card: {
    backgroundColor: theme.card,
    borderWidth: 1,
    borderColor: theme.line,
    borderRadius: theme.radius.xl,
    padding: theme.space.lg,
    gap: theme.space.md,
  },
  chip: {
    minHeight: 40,
    justifyContent: 'center',
    paddingHorizontal: theme.space.lg,
    borderRadius: theme.radius.base,
    borderWidth: 1,
    borderColor: theme.line,
    backgroundColor: theme.card,
  },
  chipSelected: { backgroundColor: theme.accentSoft, borderColor: theme.accent },
  iconChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space.sm,
    minHeight: 44,
    paddingHorizontal: theme.space.lg,
    borderRadius: theme.radius.base,
    borderWidth: 1,
    borderColor: theme.line,
    backgroundColor: theme.card,
  },
  button: {
    borderRadius: theme.radius.base,
    minHeight: 44,
    paddingHorizontal: theme.space.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  section: { gap: theme.space.md, marginTop: theme.space.xl },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  avatar: { alignItems: 'center', justifyContent: 'center' },
  avatarDot: {
    position: 'absolute',
    top: -2,
    right: -2,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: theme.accent,
    borderWidth: 2,
    borderColor: theme.bg,
  },
  more: {
    backgroundColor: theme.surfaceHigh,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: theme.card,
  },
  tile: { alignItems: 'center', justifyContent: 'center' },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space.xs,
    paddingHorizontal: theme.space.sm,
    paddingVertical: theme.space.xs,
    borderRadius: theme.radius.full,
    alignSelf: 'flex-start',
  },
  pillDot: { width: 8, height: 8, borderRadius: 4 },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space.md,
    backgroundColor: theme.card,
    borderWidth: 1,
    borderColor: theme.line,
    borderRadius: theme.radius.md,
    padding: theme.space.md,
  },
  bannerButton: {
    minHeight: 44,
    paddingHorizontal: theme.space.md,
    borderRadius: theme.radius.base,
    backgroundColor: theme.accentSoft,
    justifyContent: 'center',
  },
  tabs: { flexDirection: 'row', gap: 22, borderBottomWidth: 1, borderBottomColor: theme.line },
  tab: { paddingTop: 6, gap: 8 },
  tabBar: { height: 3, borderRadius: 3, backgroundColor: 'transparent' },
  tabBarOn: { backgroundColor: theme.accent },
  stickyWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: theme.space.page,
    paddingTop: theme.space.sm,
    backgroundColor: theme.bg,
    borderTopWidth: 1,
    borderTopColor: theme.line,
  },
  sticky: {
    minHeight: 52,
    backgroundColor: theme.accent,
    borderRadius: theme.radius.md,
    paddingHorizontal: theme.space.lg,
    paddingVertical: theme.space.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.space.md,
  },
});
