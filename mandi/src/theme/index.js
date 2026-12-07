// Colour theme sampled from the Leaf & Bloom logo.
export const colors = {
  // greens (leaf + wordmark)
  forest950: '#072F00',
  forest900: '#0A3D02',
  forest800: '#0C4C00', // wordmark green
  forest700: '#14600A',
  green600: '#2F7A0F',
  green500: '#3A8212', // leaf mid-tone
  green400: '#5C9E1F',
  lime: '#8DB81E', // leaf highlight
  mint: '#DDEFCB',
  mintSoft: '#EEF6E4',
  mintOnDark: '#9BE08A',

  // hibiscus pink + stamen orange
  pink: '#F0577B',
  pinkDeep: '#D63C63',
  pinkSoft: '#FDE4EB',
  pinkOnDark: '#FF8FA9',
  orange: '#F08A2C',
  orangeDeep: '#DC7414',
  orangeSoft: '#FDEBD3',

  // neutrals (logo background cream)
  cream: '#FEFAEE',
  page: '#F7F3E3',
  card: '#FFFFFF',
  line: '#E9E3CB',
  ink: '#12301A',
  muted: '#6C7A63',
  faint: '#98A38F',
};

export const font = {
  family: 'Inter, "Noto Sans Devanagari", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
};

// Serif display face for headlines (loaded in public/index.html, falls back to Georgia).
export const fontDisplay = {
  family: '"Fraunces", Georgia, "Noto Serif Devanagari", "Times New Roman", serif',
};

export const radius = { sm: 10, md: 14, lg: 20, xl: 26, pill: 999 };

export const shadow = {
  card: '0 1px 2px rgba(12,76,0,0.05), 0 8px 24px rgba(12,76,0,0.06)',
  lift: '0 2px 4px rgba(12,76,0,0.08), 0 16px 34px rgba(12,76,0,0.14)',
  search: '0 12px 36px rgba(0,0,0,0.28)',
  nav: '0 1px 0 rgba(255,255,255,0.06) inset, 0 10px 30px rgba(4,30,0,0.28)',
  pop: '0 4px 8px rgba(7,47,0,0.08), 0 22px 48px rgba(7,47,0,0.24)',
  dock: '0 -6px 24px rgba(7,47,0,0.16)',
};

// Height reserved for the mobile bottom tab bar.
export const DOCK_H = 64;

export const MAX_W = 1180;
