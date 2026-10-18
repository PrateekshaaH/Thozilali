export const theme = {
  colors: {
    background: '#FFFCEF', // Ivory
    card: '#FFFFFF',
    cardBorder: '#EFE8D8',
    surface: '#FAF6EB',
    inputBg: '#F7F3E7',
    border: '#E5DEC9',

    primary: '#7A1F3D', // Burgundy
    primaryDark: '#5A152C',
    primaryLight: '#9E3256',
    primaryMuted: 'rgba(122, 31, 61, 0.08)',
    primaryMutedBorder: 'rgba(122, 31, 61, 0.2)',

    textPrimary: '#2B2523',
    textSecondary: '#665E59',
    textMuted: '#9E958E',
    textLight: '#FFFCEF',

    success: '#2E7D32',
    successBg: '#E8F5E9',
    warning: '#ED6C02',
    warningBg: '#FFF3E0',
    error: '#D32F2F',
    errorBg: '#FFEBEE',
    info: '#0288D1',
    infoBg: '#E0F7FA',

    star: '#F59E0B',
  },

  fonts: {
    heading: 'PlayfairDisplay_700Bold',
    headingSemiBold: 'PlayfairDisplay_600SemiBold',
    headingRegular: 'PlayfairDisplay_400Regular',
    body: undefined, // System sans-serif
  },

  fontSize: {
    xs: 12,
    sm: 14,
    md: 16,
    lg: 18,
    xl: 22,
    xxl: 28,
    title: 34,
  },

  spacing: {
    xs: 4,
    sm: 8,
    md: 16,
    lg: 24,
    xl: 32,
    xxl: 48,
  },

  radius: {
    xs: 4,
    sm: 8,
    md: 12,
    lg: 16,
    xl: 24,
    pill: 9999,
  },

  shadows: {
    sm: {
      shadowColor: '#7A1F3D',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.05,
      shadowRadius: 4,
      elevation: 2,
    },
    md: {
      shadowColor: '#7A1F3D',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.08,
      shadowRadius: 8,
      elevation: 4,
    },
    lg: {
      shadowColor: '#2B2523',
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.12,
      shadowRadius: 16,
      elevation: 8,
    },
  },
};

export type Theme = typeof theme;
