export const colors = {
  background: '#FAFAFA',
  cardBackground: '#FFFFFF',
  primary: '#1A1A1A',
  secondary: '#6B6B6B',
  border: '#E8E8E8',
  accent: '#E85A4F',
  voice: '#4ECDC4',
  star: '#F7B731',
  danger: '#E85A4F',
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
};

export const typography = {
  title: {
    fontSize: 18,
    fontWeight: '600' as const,
  },
  body: {
    fontSize: 15,
    fontWeight: '400' as const,
  },
  caption: {
    fontSize: 12,
    fontWeight: '400' as const,
  },
};

export const modeThemes = {
  all: {
    background: '#FAFAFA',
    cardBackground: '#FFFFFF',
    primary: '#1A1A1A',
    secondary: '#6B6B6B',
    border: '#E8E8E8',
    accent: '#E85A4F',
    tabActiveBg: '#E85A4F',
    tabActiveText: '#FFFFFF',
    tabInactiveBg: '#FFFFFF',
    tabInactiveText: '#6B6B6B',
  },
  memory: {
    background: '#F5F0EB',
    cardBackground: '#EDE7E0',
    primary: '#4A4238',
    secondary: '#8B7E74',
    border: '#DDD6CE',
    accent: '#8B7E74',
    tabActiveBg: '#8B7E74',
    tabActiveText: '#FFFFFF',
    tabInactiveBg: '#E8E0D6',
    tabInactiveText: '#8B7E74',
    stageColors: ['#B5C4B1', '#A3B5A6', '#91A69B', '#7F9790', '#6D8885', '#5B797A', '#C4A882'],
  },
  dream: {
    background: '#0a0a1a',
    cardBackground: 'rgba(255,255,255,0.05)',
    primary: 'rgba(240,245,250,0.92)',
    secondary: 'rgba(180,190,200,0.5)',
    border: 'rgba(255,255,255,0.08)',
    accent: 'rgba(180,160,255,0.6)',
    tabActiveBg: 'rgba(180,160,255,0.4)',
    tabActiveText: '#FFFFFF',
    tabInactiveBg: 'rgba(255,255,255,0.1)',
    tabInactiveText: 'rgba(255,255,255,0.5)',
  },
  regular: {
    background: '#F0F4F3',
    cardBackground: '#FFFFFF',
    primary: '#2C3E2D',
    secondary: '#7A8B7B',
    border: '#DCE5DD',
    accent: '#5B8C5A',
    tabActiveBg: '#5B8C5A',
    tabActiveText: '#FFFFFF',
    tabInactiveBg: '#E0EBE3',
    tabInactiveText: '#5B8C5A',
  },
  dao: {
    background: '#111614',
    cardBackground: '#F7F1DF',
    primary: '#EDE2BF',
    secondary: '#9CA78F',
    border: 'rgba(237, 226, 191, 0.16)',
    accent: '#C7A45B',
    tabActiveBg: '#C7A45B',
    tabActiveText: '#111614',
    tabInactiveBg: 'rgba(237, 226, 191, 0.08)',
    tabInactiveText: '#9CA78F',
  },
};
