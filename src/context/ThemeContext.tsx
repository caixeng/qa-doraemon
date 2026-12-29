import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';

/* ═══════════════════════════════════════════════════════
   TYPES
   ═══════════════════════════════════════════════════════ */

export type Theme = 'light' | 'dark';
export type Density = 'compact' | 'standard' | 'spacious';
export type PrimaryColor =
  | 'blue'
  | 'teal'
  | 'red'
  | 'emerald'
  | 'amber'
  | 'rose'
  | 'violet'
  | 'cyan'
  | 'indigo';

export const DENSITY_OPTIONS: { id: Density; label: string; desc: string }[] = [
  { id: 'compact',  label: 'Gọn',        desc: 'Tối ưu bảng nhiều cột' },
  { id: 'standard', label: 'Tiêu chuẩn', desc: 'Cân bằng đọc & thao tác' },
  { id: 'spacious', label: 'Thoáng',     desc: 'Chữ lớn, dễ quan sát' },
];

/* ═══════════════════════════════════════════════════════
   PRIMARY COLORS — bảng 9 màu chủ đạo (mặc định Xanh Doraemon)
   ═══════════════════════════════════════════════════════ */

export const PRIMARY_COLORS: { id: PrimaryColor; name: string; hex: string }[] = [
  { id: 'blue',    name: 'Xanh Doraemon',  hex: '#0ea5e9' },
  { id: 'teal',    name: 'Xanh Ngọc',      hex: '#00668c' },
  { id: 'emerald', name: 'Ngọc Lục Bảo',    hex: '#059669' },
  { id: 'amber',   name: 'Chuông Vàng',     hex: '#d97706' },
  { id: 'cyan',    name: 'Đại Dương',       hex: '#0891b2' },
  { id: 'indigo',  name: 'Chàm Tím',        hex: '#4f46e5' },
  { id: 'violet',  name: 'Thạch Anh Tím',   hex: '#7c3aed' },
  { id: 'rose',    name: 'Hồng Ngọc',       hex: '#e11d48' },
  { id: 'red',     name: 'Đỏ Đậm',          hex: '#ae1e23' },
];

/* ═══════════════════════════════════════════════════════
   THEME TOKENS — semantic variables cho Light / Dark
   ═══════════════════════════════════════════════════════ */

const THEME_TOKENS: Record<Theme, Record<string, string>> = {
  light: {
    '--color-background':                '#f1f5f9',
    '--color-on-background':             '#0f172a',
    '--color-surface':                   '#ffffff',
    '--color-on-surface':                '#0f172a',
    '--color-surface-variant':           '#f8fafc',
    '--color-on-surface-variant':        '#334155',
    '--color-surface-container-lowest':  '#ffffff',
    '--color-surface-container-low':     '#f8fafc',
    '--color-surface-container':         '#ffffff',
    '--color-surface-container-high':    '#f1f5f9',
    '--color-surface-container-highest': '#e2e8f0',
    '--color-outline':                   '#cbd5e1',
    '--color-outline-variant':           '#e2e8f0',
    '--color-secondary':                 '#f59e0b',
    '--color-on-secondary':              '#0f172a',
    '--color-secondary-container':       '#fef3c7',
    '--color-on-secondary-container':    '#92400e',

    '--bg-app':           '#f1f5f9',
    '--bg-surface':       '#ffffff',
    '--bg-subtle':        '#f8fafc',
    '--bg-muted':         '#f1f5f9',
    '--bg-elevated':      '#ffffff',
    '--border-default':   '#e2e8f0',
    '--border-subtle':    '#f1f5f9',
    '--text-primary':     '#0f172a',
    '--text-secondary':   '#334155',
    '--text-muted':       '#64748b',
    '--text-placeholder': '#6b7280',
    '--bg-hover-row':     '#f1f5f9',
    '--bg-stripe':        '#f8fafc',
    '--shadow-card':      '0 1px 2px 0 rgb(15 23 42 / 0.04), 0 1px 3px 0 rgb(15 23 42 / 0.06)',
    '--shadow-card-hover':'0 8px 20px -4px rgb(15 23 42 / 0.10), 0 4px 8px -4px rgb(15 23 42 / 0.06)',
    '--shadow-dropdown':  '0 10px 15px -3px rgb(15 23 42 / 0.10), 0 4px 6px -4px rgb(15 23 42 / 0.06)',
    '--scrollbar-thumb':       '#cbd5e1',
    '--scrollbar-thumb-hover': '#94a3b8',
    '--input-bg':         '#ffffff',
    '--input-border':     '#e2e8f0',
    '--ring-focus':       'var(--color-primary)',
  },
  dark: {
    '--color-background':                '#0f1117',
    '--color-on-background':             '#f8fafc',
    '--color-surface':                   '#1f2332',
    '--color-on-surface':                '#f8fafc',
    '--color-surface-variant':           '#1a1e2e',
    '--color-on-surface-variant':        '#94a3b8',
    '--color-surface-container-lowest':  '#1f2332',
    '--color-surface-container-low':     '#151924',
    '--color-surface-container':         '#1a1e2e',
    '--color-surface-container-high':    '#252a3b',
    '--color-surface-container-highest': '#2d3448',
    '--color-outline':                   '#2d3448',
    '--color-outline-variant':           '#222533',
    '--color-secondary':                 '#f59e0b',
    '--color-on-secondary':              '#0f172a',
    '--color-secondary-container':       '#78350f',
    '--color-on-secondary-container':    '#fef3c7',

    '--bg-app':           '#0f1117',
    '--bg-surface':       '#1f2332',
    '--bg-subtle':        '#1a1e2e',
    '--bg-muted':         '#252a3b',
    '--bg-elevated':      '#252a3b',
    '--border-default':   '#222533',
    '--border-subtle':    '#191b26',
    '--text-primary':     '#f8fafc',
    '--text-secondary':   '#e2e8f0',
    '--text-muted':       '#94a3b8',
    '--text-placeholder': '#7c8aa0',
    '--bg-hover-row':     '#252a3b',
    '--bg-stripe':        '#1c2030',
    '--shadow-card':      '0 1px 3px 0 rgb(0 0 0 / 0.35), 0 0 0 1px rgb(255 255 255 / 0.03)',
    '--shadow-card-hover':'0 10px 15px -3px rgb(0 0 0 / 0.45), 0 0 0 1px rgb(255 255 255 / 0.04)',
    '--shadow-dropdown':  '0 10px 15px -3px rgb(0 0 0 / 0.45), 0 0 0 1px rgb(255 255 255 / 0.04)',
    '--scrollbar-thumb':       '#2e3548',
    '--scrollbar-thumb-hover': '#3d4560',
    '--input-bg':         '#1a1e2e',
    '--input-border':     '#222533',
    '--ring-focus':       'var(--color-primary)',
  },
};

/* ═══════════════════════════════════════════════════════
   PRIMARY COLOR TOKENS — đầy đủ container cho Light & Dark
   ═══════════════════════════════════════════════════════ */

interface PrimaryColorPalette {
  base: Record<string, string>;
  lightContainer: string;
  lightOnContainer: string;
  darkContainer: string;
  darkOnContainer: string;
}

const PRIMARY_COLOR_PALETTES: Record<PrimaryColor, PrimaryColorPalette> = {
  blue: {
    base: {
      '--color-primary': '#0ea5e9',
      '--color-on-primary': '#ffffff',
      '--color-primary-50':  '240 249 255',
      '--color-primary-100': '224 242 254',
      '--color-primary-200': '186 230 253',
      '--color-primary-300': '125 211 252',
      '--color-primary-400': '56 189 248',
      '--color-primary-500': '14 165 233',
      '--color-primary-600': '2 132 199',
      '--color-primary-700': '3 105 161',
      '--color-primary-800': '7 89 133',
      '--color-primary-900': '12 74 110',
    },
    lightContainer: '#e0f2fe',
    lightOnContainer: '#0369a1',
    darkContainer: '#0c4a6e',
    darkOnContainer: '#bae6fd',
  },
  teal: {
    base: {
      '--color-primary': '#00668c',
      '--color-on-primary': '#ffffff',
      '--color-primary-50':  '242 248 252',
      '--color-primary-100': '212 234 247',
      '--color-primary-200': '182 204 216',
      '--color-primary-300': '113 196 239',
      '--color-primary-400': '57 149 184',
      '--color-primary-500': '0 102 140',
      '--color-primary-600': '0 82 115',
      '--color-primary-700': '0 65 90',
      '--color-primary-800': '0 48 71',
      '--color-primary-900': '0 31 48',
    },
    lightContainer: '#d4eaf7',
    lightOnContainer: '#00415a',
    darkContainer: '#003047',
    darkOnContainer: '#bae6fd',
  },
  red: {
    base: {
      '--color-primary': '#ae1e23',
      '--color-on-primary': '#ffffff',
      '--color-primary-50':  '254 242 242',
      '--color-primary-100': '254 226 226',
      '--color-primary-200': '252 165 165',
      '--color-primary-300': '248 113 113',
      '--color-primary-400': '239 68 68',
      '--color-primary-500': '174 30 35',
      '--color-primary-600': '153 27 27',
      '--color-primary-700': '139 24 28',
      '--color-primary-800': '127 29 29',
      '--color-primary-900': '69 10 10',
    },
    lightContainer: '#fee2e2',
    lightOnContainer: '#991b1b',
    darkContainer: '#7f1d1d',
    darkOnContainer: '#fecaca',
  },
  emerald: {
    base: {
      '--color-primary': '#059669',
      '--color-on-primary': '#ffffff',
      '--color-primary-50':  '236 253 245',
      '--color-primary-100': '209 250 229',
      '--color-primary-200': '167 243 208',
      '--color-primary-300': '110 231 183',
      '--color-primary-400': '52 211 153',
      '--color-primary-500': '5 150 105',
      '--color-primary-600': '4 120 87',
      '--color-primary-700': '6 95 70',
      '--color-primary-800': '6 78 59',
      '--color-primary-900': '2 44 34',
    },
    lightContainer: '#d1fae5',
    lightOnContainer: '#065f46',
    darkContainer: '#064e3b',
    darkOnContainer: '#a7f3d0',
  },
  amber: {
    base: {
      '--color-primary': '#d97706',
      '--color-on-primary': '#ffffff',
      '--color-primary-50':  '255 251 235',
      '--color-primary-100': '254 243 199',
      '--color-primary-200': '253 230 138',
      '--color-primary-300': '252 211 77',
      '--color-primary-400': '251 191 36',
      '--color-primary-500': '217 119 6',
      '--color-primary-600': '180 83 9',
      '--color-primary-700': '146 64 14',
      '--color-primary-800': '120 53 15',
      '--color-primary-900': '69 26 3',
    },
    lightContainer: '#fef3c7',
    lightOnContainer: '#92400e',
    darkContainer: '#78350f',
    darkOnContainer: '#fde68a',
  },
  rose: {
    base: {
      '--color-primary': '#e11d48',
      '--color-on-primary': '#ffffff',
      '--color-primary-50':  '255 241 242',
      '--color-primary-100': '255 228 230',
      '--color-primary-200': '254 205 211',
      '--color-primary-300': '253 164 175',
      '--color-primary-400': '251 113 133',
      '--color-primary-500': '225 29 72',
      '--color-primary-600': '190 18 60',
      '--color-primary-700': '159 18 57',
      '--color-primary-800': '136 19 55',
      '--color-primary-900': '76 5 25',
    },
    lightContainer: '#ffe4e6',
    lightOnContainer: '#9f1239',
    darkContainer: '#881337',
    darkOnContainer: '#fecdd3',
  },
  violet: {
    base: {
      '--color-primary': '#7c3aed',
      '--color-on-primary': '#ffffff',
      '--color-primary-50':  '245 243 255',
      '--color-primary-100': '237 233 254',
      '--color-primary-200': '221 214 254',
      '--color-primary-300': '196 181 253',
      '--color-primary-400': '167 139 250',
      '--color-primary-500': '124 58 237',
      '--color-primary-600': '109 40 217',
      '--color-primary-700': '91 33 182',
      '--color-primary-800': '76 29 149',
      '--color-primary-900': '46 16 101',
    },
    lightContainer: '#ede9fe',
    lightOnContainer: '#5b21b6',
    darkContainer: '#4c1d95',
    darkOnContainer: '#ddd6fe',
  },
  cyan: {
    base: {
      '--color-primary': '#0891b2',
      '--color-on-primary': '#ffffff',
      '--color-primary-50':  '236 254 255',
      '--color-primary-100': '207 250 254',
      '--color-primary-200': '165 243 252',
      '--color-primary-300': '103 232 249',
      '--color-primary-400': '34 211 238',
      '--color-primary-500': '8 145 178',
      '--color-primary-600': '14 116 144',
      '--color-primary-700': '21 94 117',
      '--color-primary-800': '22 78 99',
      '--color-primary-900': '8 51 68',
    },
    lightContainer: '#cffafe',
    lightOnContainer: '#155e75',
    darkContainer: '#164e63',
    darkOnContainer: '#a5f3fc',
  },
  indigo: {
    base: {
      '--color-primary': '#4f46e5',
      '--color-on-primary': '#ffffff',
      '--color-primary-50':  '238 242 255',
      '--color-primary-100': '224 231 255',
      '--color-primary-200': '199 210 254',
      '--color-primary-300': '165 180 252',
      '--color-primary-400': '129 140 248',
      '--color-primary-500': '79 70 229',
      '--color-primary-600': '67 56 202',
      '--color-primary-700': '55 48 163',
      '--color-primary-800': '49 46 129',
      '--color-primary-900': '30 27 75',
    },
    lightContainer: '#e0e7ff',
    lightOnContainer: '#3730a3',
    darkContainer: '#312e81',
    darkOnContainer: '#c7d2fe',
  },
};

/* ═══════════════════════════════════════════════════════
   APPLY FUNCTIONS — inject CSS variables vào :root
   ═══════════════════════════════════════════════════════ */

function applyThemeAndPrimary(theme: Theme, color: PrimaryColor) {
  const root = document.documentElement;

  root.classList.add('theme-switching');
  root.classList.toggle('dark', theme === 'dark');

  Object.entries(THEME_TOKENS[theme]).forEach(([key, value]) => {
    root.style.setProperty(key, value);
  });

  const palette = PRIMARY_COLOR_PALETTES[color];
  Object.entries(palette.base).forEach(([key, value]) => {
    root.style.setProperty(key, value);
  });
  root.style.setProperty(
    '--color-primary-container',
    theme === 'dark' ? palette.darkContainer : palette.lightContainer
  );
  root.style.setProperty(
    '--color-on-primary-container',
    theme === 'dark' ? palette.darkOnContainer : palette.lightOnContainer
  );

  requestAnimationFrame(() => {
    requestAnimationFrame(() => root.classList.remove('theme-switching'));
  });
}

function applyDensity(density: Density) {
  document.documentElement.dataset.density = density;
}

function densityToLegacyZoom(density: Density): number {
  if (density === 'compact') return 90;
  if (density === 'spacious') return 110;
  return 100;
}

function legacyZoomToDensity(zoom: number): Density {
  if (zoom <= 90) return 'compact';
  if (zoom >= 110) return 'spacious';
  return 'standard';
}

/* ═══════════════════════════════════════════════════════
   CONTEXT
   ═══════════════════════════════════════════════════════ */

interface ThemeContextValue {
  theme: Theme;
  setTheme: (t: Theme) => void;
  primaryColor: PrimaryColor;
  setPrimaryColor: (c: PrimaryColor) => void;
  density: Density;
  setDensity: (d: Density) => void;
  /** @deprecated Dùng `density` / `setDensity` thay cho zoom transform */
  zoom: number;
  /** @deprecated Dùng `setDensity` thay cho zoom transform */
  setZoom: (z: number) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: 'light',
  setTheme: () => {},
  primaryColor: 'blue',
  setPrimaryColor: () => {},
  density: 'standard',
  setDensity: () => {},
  zoom: 100,
  setZoom: () => {},
});

/* ═══════════════════════════════════════════════════════
   PROVIDER
   ═══════════════════════════════════════════════════════ */

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>(() => {
    const saved = localStorage.getItem('doraemon-theme');
    return saved === 'dark' || saved === 'light' ? saved : 'light';
  });

  const [primaryColor, setPrimaryColorState] = useState<PrimaryColor>(() => {
    const saved = localStorage.getItem('doraemon-primaryColor');
    return PRIMARY_COLORS.some((c) => c.id === saved) ? (saved as PrimaryColor) : 'blue';
  });

  const [density, setDensityState] = useState<Density>(() => {
    const saved = localStorage.getItem('doraemon-density');
    if (saved === 'compact' || saved === 'standard' || saved === 'spacious') {
      return saved;
    }
    const legacyZoom = Number(localStorage.getItem('doraemon-zoom'));
    if (legacyZoom >= 80 && legacyZoom <= 120) {
      return legacyZoomToDensity(legacyZoom);
    }
    return 'standard';
  });

  useEffect(() => {
    applyThemeAndPrimary(theme, primaryColor);
  }, [theme, primaryColor]);

  useEffect(() => {
    applyDensity(density);
  }, [density]);

  const setTheme = useCallback((t: Theme) => {
    setThemeState(t);
    localStorage.setItem('doraemon-theme', t);
  }, []);

  const setPrimaryColor = useCallback((c: PrimaryColor) => {
    setPrimaryColorState(c);
    localStorage.setItem('doraemon-primaryColor', c);
  }, []);

  const setDensity = useCallback((d: Density) => {
    setDensityState(d);
    localStorage.setItem('doraemon-density', d);
  }, []);

  const setZoom = useCallback(
    (z: number) => {
      setDensity(legacyZoomToDensity(z));
    },
    [setDensity]
  );

  return (
    <ThemeContext.Provider
      value={{
        theme,
        setTheme,
        primaryColor,
        setPrimaryColor,
        density,
        setDensity,
        zoom: densityToLegacyZoom(density),
        setZoom,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

/* ═══════════════════════════════════════════════════════
   HOOK
   ═══════════════════════════════════════════════════════ */

export function useTheme() {
  return useContext(ThemeContext);
}
