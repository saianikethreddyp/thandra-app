import { Easing, TextStyle } from 'react-native';

// Direction: Hyderabad streets and the rental counter. Area names, the branch map, the cars,
// Telangana number plates. Screens stay neutral; colour lives in the map, the cars and the plate.
export const colors = {
  // Night ramp: splash and the key tag
  navy: '#0C121B',
  navyRaised: '#151C27',
  onDark: '#EEF0F5',
  onDarkSecondary: '#A3A9B8',
  onDarkMuted: '#7A8296',
  hairlineOnDark: 'rgba(238,240,245,0.08)',

  // Light graphite ramp: every content screen
  bg: '#FAFAFA',
  surface: '#FFFFFF',
  raised: '#F4F4F5',
  text: '#171717',
  textSecondary: '#525252',
  textMuted: '#737373',
  placeholder: '#A3A3A3',
  hairline: 'rgba(23,23,23,0.08)',
  control: '#D4D4D4',
  ink: '#171717', // primary buttons on light screens

  // Accent from the logo's gold: selection, map pins, lane dashes. Never a button fill.
  gold: '#C9A24B',
  goldInk: '#8A6A1F', // gold as text or border on white, 5:1
  goldTint: '#FBF7EC',

  // Map
  land: '#F1F1EE',
  water: '#D6E2EA',
  road: '#E2E2DE',

  // Materials
  steel: '#B9BDC5',
  plate: '#FFFFFF',
  plateInk: '#111111',

  success: '#15803D',
  danger: '#DC2626',
  overlay: 'rgba(12,18,27,0.6)',
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48 };
export const radius = { sm: 6, control: 12, card: 16, sheet: 20, pill: 999 };
export const MAX_CONTENT_WIDTH = 560;

export const EASE = Easing.bezier(0.22, 1, 0.36, 1);
export const DURATION = { press: 150, enter: 400, stagger: 50 };

// Custom fonts need one family per weight (fontWeight alone doesn't pick a file on Android).
export const font = {
  regular: 'DMSans_400Regular',
  medium: 'DMSans_500Medium',
  semibold: 'DMSans_600SemiBold',
  mono: 'JetBrainsMono_500Medium',
};

export const type: Record<string, TextStyle> = {
  hero: { fontFamily: font.medium, fontSize: 34, lineHeight: 40, letterSpacing: -0.6, color: colors.onDark },
  title: { fontFamily: font.medium, fontSize: 28, lineHeight: 34, letterSpacing: -0.3, color: colors.text },
  heading: { fontFamily: font.medium, fontSize: 17, lineHeight: 24, color: colors.text },
  section: { fontFamily: font.semibold, fontSize: 15, lineHeight: 20, color: colors.text },
  body: { fontFamily: font.regular, fontSize: 16, lineHeight: 24, color: colors.text },
  secondary: { fontFamily: font.regular, fontSize: 15, lineHeight: 22, color: colors.textSecondary },
  label: { fontFamily: font.medium, fontSize: 14, lineHeight: 20, color: colors.text },
  caption: { fontFamily: font.regular, fontSize: 13, lineHeight: 20, color: colors.textMuted },
  button: { fontFamily: font.semibold, fontSize: 16, lineHeight: 20 },
  mono: { fontFamily: font.mono, fontSize: 15, lineHeight: 20, color: colors.text },
};

export const tabular: TextStyle = { fontVariant: ['tabular-nums'] };

export const shadow = {
  card: { shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 2, shadowOffset: { width: 0, height: 1 }, elevation: 1 },
  float: { shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 24, shadowOffset: { width: 0, height: 12 }, elevation: 8 },
};
