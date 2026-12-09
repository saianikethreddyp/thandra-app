import React, { forwardRef, useState } from 'react';
import {
  ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, ScrollViewInstance, StyleProp,
  StyleSheet, Text, TextInput, TextInputInstance, TextInputProps, View, ViewStyle,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useHeaderHeight } from '@react-navigation/elements';
import { colors, font, MAX_CONTENT_WIDTH, radius, shadow, space, type } from './theme';

export type IconName = keyof typeof Feather.glyphMap;
export const ICON_SIZE = 18;

const pressed = { transform: [{ scale: 0.98 }] };

// ---------- Button ----------

type ButtonVariant = 'primary' | 'onDark' | 'secondary' | 'danger' | 'link';

type ButtonProps = {
  title: string;
  onPress: () => void;
  variant?: ButtonVariant;
  icon?: IconName;
  iconPosition?: 'left' | 'right';
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityHint?: string;
  textColor?: string;
};

const buttonColors: Record<ButtonVariant, { bg: string; fg: string; border?: string }> = {
  primary: { bg: colors.ink, fg: colors.surface },
  onDark: { bg: colors.onDark, fg: colors.navy }, // primary action on the night screens
  secondary: { bg: colors.surface, fg: colors.text, border: colors.control },
  danger: { bg: colors.surface, fg: colors.danger, border: colors.control },
  link: { bg: 'transparent', fg: colors.textSecondary },
};

export function Button({
  title, onPress, variant = 'primary', icon, iconPosition = 'right', loading, disabled, style, accessibilityHint, textColor,
}: ButtonProps) {
  const c = { ...buttonColors[variant], ...(textColor ? { fg: textColor } : null) };
  const inactive = disabled || loading;
  const iconEl = icon && !loading ? <Feather name={icon} size={ICON_SIZE} color={c.fg} /> : null;
  const isLink = variant === 'link';
  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      style={({ pressed: p }) => [
        isLink ? styles.linkBtn : styles.btn,
        { backgroundColor: c.bg },
        c.border ? { borderWidth: 1, borderColor: c.border } : null,
        p && (isLink ? { opacity: 0.6 } : pressed),
        disabled && !loading && { opacity: 0.4 },
        style,
      ]}
    >
      {loading ? <ActivityIndicator color={c.fg} style={{ marginRight: space.sm }} /> : null}
      {iconPosition === 'left' && iconEl}
      <Text
        style={[
          isLink ? { fontFamily: font.medium, fontSize: 15, lineHeight: 20 } : type.button,
          { color: c.fg },
          iconEl ? (iconPosition === 'left' ? { marginLeft: space.sm } : { marginRight: space.sm }) : null,
        ]}
      >
        {title}
      </Text>
      {iconPosition === 'right' && iconEl}
    </Pressable>
  );
}

// ---------- Text field ----------

type FieldProps = TextInputProps & {
  label: string;
  error?: string;
  hint?: string;
  prefix?: string;
  right?: React.ReactNode;
  containerStyle?: StyleProp<ViewStyle>;
  mono?: boolean; // ID numbers
};

export const TextField = forwardRef<TextInputInstance, FieldProps>(function TextField(
  { label, error, hint, prefix, right, containerStyle, multiline, mono, onFocus, onBlur, ...rest },
  ref,
) {
  const [focused, setFocused] = useState(false);
  const borderColor = error ? colors.danger : focused ? colors.navy : colors.control;
  return (
    <View style={[styles.field, containerStyle]}>
      <Text style={[type.label, styles.fieldLabel]}>{label}</Text>
      <View style={[styles.fieldBox, { borderColor }, multiline && styles.fieldBoxMultiline]}>
        {prefix ? <Text style={[type.body, styles.prefix]}>{prefix}</Text> : null}
        <TextInput
          ref={ref}
          {...rest}
          multiline={multiline}
          accessibilityLabel={label}
          accessibilityHint={error || hint}
          placeholderTextColor={colors.placeholder}
          selectionColor={colors.navy}
          onFocus={(e) => { setFocused(true); onFocus?.(e); }}
          onBlur={(e) => { setFocused(false); onBlur?.(e); }}
          style={[styles.input, multiline && styles.inputMultiline, mono && { fontFamily: font.mono, letterSpacing: 0.5 }]}
        />
        {right}
      </View>
      {error ? (
        <Text style={styles.errorText} accessibilityLiveRegion="polite">{error}</Text>
      ) : hint ? (
        <Text style={[type.caption, { marginTop: space.xs }]}>{hint}</Text>
      ) : null}
    </View>
  );
});

// ---------- Layout ----------

// Scrollable screen body: readable width on tablets, stays above the keyboard,
// optional pinned bottom action bar.
export function ScreenBody({
  children, footer, scrollRef, contentStyle,
}: {
  children: React.ReactNode;
  footer?: React.ReactNode;
  scrollRef?: React.RefObject<ScrollViewInstance | null>;
  contentStyle?: StyleProp<ViewStyle>;
}) {
  const headerHeight = useHeaderHeight();
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.bg }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={headerHeight}
    >
      <ScrollView
        ref={scrollRef}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scrollContent, !footer && { paddingBottom: space.xxl + insets.bottom }]}
      >
        <View style={[styles.constrained, contentStyle]}>{children}</View>
      </ScrollView>
      {footer ? (
        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, space.lg) }]}>
          <View style={styles.constrained}>{footer}</View>
        </View>
      ) : null}
    </KeyboardAvoidingView>
  );
}

export function Card({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function SectionTitle({ title, action, first }: { title: string; action?: React.ReactNode; first?: boolean }) {
  return (
    <View style={[styles.sectionTitle, first && { marginTop: 0 }]}>
      <Text style={type.section} accessibilityRole="header">{title}</Text>
      {action}
    </View>
  );
}

// Signature detail: progress drawn as gold lane markings, one run of dashes per step.
const DASHES_PER_STEP = 4;
export function StepProgress({ step, total, title }: { step: number; total: number; title: string }) {
  return (
    <View
      style={{ marginBottom: space.xl }}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={`Step ${step} of ${total}: ${title}`}
      accessibilityValue={{ min: 1, max: total, now: step }}
    >
      <View style={styles.lane}>
        {Array.from({ length: total * DASHES_PER_STEP }).map((_, i) => (
          <View
            key={i}
            style={[
              styles.dash,
              { backgroundColor: i < step * DASHES_PER_STEP ? colors.gold : colors.raised },
              i % DASHES_PER_STEP === 0 && i > 0 && { marginLeft: space.md },
            ]}
          />
        ))}
      </View>
      <Text style={[type.caption, { marginTop: space.md }]}>Step {step} of {total}</Text>
      <Text style={[type.title, { marginTop: space.xs }]} accessibilityRole="header">{title}</Text>
    </View>
  );
}

export function Checkbox({
  checked, onToggle, children, error,
}: { checked: boolean; onToggle: () => void; children: React.ReactNode; error?: string }) {
  return (
    <View>
      <Pressable onPress={onToggle} accessibilityRole="checkbox" accessibilityState={{ checked }} style={styles.checkRow} hitSlop={8}>
        <View style={[styles.checkBox, checked && styles.checkBoxOn, !!error && !checked && { borderColor: colors.danger }]}>
          {checked ? <Feather name="check" size={16} color={colors.onDark} /> : null}
        </View>
        <Text style={[type.secondary, { flex: 1 }]}>{children}</Text>
      </Pressable>
      {error ? <Text style={[styles.errorText, { marginLeft: 36 }]}>{error}</Text> : null}
    </View>
  );
}

export function Chip({ label, sub, selected, onPress }: { label: string; sub?: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={sub ? `${label}, ${sub}` : label}
      style={({ pressed: p }) => [styles.chip, selected && styles.chipOn, p && pressed]}
    >
      <Text style={type.label}>{label}</Text>
      {sub ? <Text style={[type.caption, { marginTop: 2 }]}>{sub}</Text> : null}
    </Pressable>
  );
}

// A tappable box styled like a text field, for values chosen from a picker.
export function PickerField({
  label, value, icon, onPress, error, style,
}: { label: string; value: string; icon: IconName; onPress: () => void; error?: boolean; style?: StyleProp<ViewStyle> }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${label}, ${value}`}
      accessibilityHint="Opens a picker"
      style={({ pressed: p }) => [styles.pickerField, error && { borderColor: colors.danger }, p && { backgroundColor: colors.raised }, style]}
    >
      <Feather name={icon} size={ICON_SIZE} color={colors.textMuted} style={{ marginRight: space.sm }} />
      <View style={{ flex: 1 }}>
        <Text style={type.caption}>{label}</Text>
        <Text style={[type.label, { marginTop: 2 }]} numberOfLines={1}>{value}</Text>
      </View>
    </Pressable>
  );
}

// Signature detail: a Telangana-style number plate, used only for booking references.
export function Plate({ text, size = 'md' }: { text: string; size?: 'sm' | 'md' | 'lg' }) {
  const f = size === 'lg' ? 24 : size === 'md' ? 17 : 13;
  return (
    <View
      style={[styles.plate, size === 'sm' && { paddingHorizontal: space.sm - 2, paddingVertical: 1, borderWidth: 1 }]}
      accessible
      accessibilityLabel={`Reference ${text.split('').join(' ')}`}
    >
      <Text style={{ fontFamily: font.mono, fontSize: f, lineHeight: f * 1.3, letterSpacing: f * 0.12, color: colors.plateInk }}>{text}</Text>
    </View>
  );
}

export function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.summaryRow}>
      <Text style={[type.caption, { width: 96 }]}>{label}</Text>
      <Text style={[type.body, { flex: 1, fontSize: 15, lineHeight: 20 }]}>{value || '—'}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  btn: {
    minHeight: 52, borderRadius: radius.control, paddingHorizontal: space.xl,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
  },
  linkBtn: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.md },

  field: { marginBottom: space.lg },
  fieldLabel: { marginBottom: space.sm },
  fieldBox: {
    flexDirection: 'row', alignItems: 'center', minHeight: 48, borderRadius: radius.control, borderWidth: 1,
    backgroundColor: colors.surface, paddingHorizontal: space.md,
  },
  fieldBoxMultiline: { alignItems: 'flex-start' },
  prefix: { marginRight: space.sm, color: colors.textMuted },
  input: {
    flex: 1, fontFamily: font.regular, fontSize: 16, color: colors.text,
    paddingVertical: space.md, includeFontPadding: false,
  },
  inputMultiline: { minHeight: 88, textAlignVertical: 'top' },
  errorText: { fontFamily: font.regular, color: colors.danger, fontSize: 13, lineHeight: 20, marginTop: space.xs },

  scrollContent: { paddingHorizontal: space.xl, paddingTop: space.xl, paddingBottom: space.xl, flexGrow: 1 },
  constrained: { width: '100%', maxWidth: MAX_CONTENT_WIDTH, alignSelf: 'center' },
  footer: {
    backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.hairline,
    paddingHorizontal: space.xl, paddingTop: space.md,
  },

  card: { backgroundColor: colors.surface, borderRadius: radius.card, padding: space.lg + space.xs, borderWidth: 1, borderColor: colors.hairline, ...shadow.card },
  sectionTitle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44, marginTop: space.xl, marginBottom: space.sm },

  lane: { flexDirection: 'row', gap: space.xs },
  dash: { flex: 1, height: 4, borderRadius: 2 },

  checkRow: { flexDirection: 'row', alignItems: 'flex-start', paddingVertical: space.sm },
  checkBox: {
    width: 24, height: 24, borderRadius: radius.sm, borderWidth: 1.5, borderColor: colors.control,
    backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', marginRight: space.md,
  },
  checkBoxOn: { backgroundColor: colors.navy, borderColor: colors.navy },

  chip: {
    paddingVertical: space.md, paddingHorizontal: space.lg, borderRadius: radius.control, borderWidth: 1.5,
    borderColor: colors.hairline, backgroundColor: colors.surface, minWidth: '47%', flexGrow: 1,
  },
  chipOn: { borderColor: colors.goldInk, backgroundColor: colors.goldTint },

  pickerField: {
    flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderRadius: radius.control,
    borderWidth: 1, borderColor: colors.control, paddingHorizontal: space.md, minHeight: 56,
  },
  summaryRow: { flexDirection: 'row', paddingVertical: space.sm },
  plate: {
    alignSelf: 'flex-start', backgroundColor: colors.plate, borderWidth: 1.5, borderColor: colors.plateInk,
    borderRadius: 4, paddingHorizontal: space.sm, paddingVertical: 2,
  },
});
