/**
 * Custom Chat Themes, Bubble Accent Colors & Wallpapers
 * Independent of system Light / Dark mode.
 */

export const BUBBLE_ACCENTS = [
  {
    id: 'emerald_green',
    label: 'Emerald Green',
    swatch: '#00a884',
    lightBg: '#d9fdd3',
    lightText: '#111b21',
    darkBg: '#005c4b',
    darkText: '#e9edef',
    accentHex: '#00a884',
    tickColor: '#53bdeb',
  },
  {
    id: 'instagram_gradient',
    label: 'Instagram Gradient',
    swatch: 'linear-gradient(135deg, #405DE6 0%, #833AB4 45%, #E1306C 80%, #F77737 100%)',
    lightBg: 'linear-gradient(135deg, #405DE6 0%, #833AB4 45%, #E1306C 80%, #F77737 100%)',
    lightText: '#FFFFFF',
    darkBg: 'linear-gradient(135deg, #405DE6 0%, #833AB4 45%, #E1306C 80%, #F77737 100%)',
    darkText: '#FFFFFF',
    accentHex: '#E1306C',
    tickColor: '#53BDEB',
  },
  {
    id: 'nexo_blue',
    label: 'Nexo Blue',
    swatch: '#0055ff',
    lightBg: '#0055ff',
    lightText: '#ffffff',
    darkBg: '#0044cc',
    darkText: '#ffffff',
    accentHex: '#0055ff',
    tickColor: '#e0f2fe',
  },
  {
    id: 'royal_purple',
    label: 'Royal Purple',
    swatch: '#7b2cbf',
    lightBg: 'linear-gradient(135deg, #6d28d9, #9333ea)',
    lightText: '#ffffff',
    darkBg: 'linear-gradient(135deg, #5b21b6, #7e22ce)',
    darkText: '#ffffff',
    accentHex: '#7b2cbf',
    tickColor: '#e0f2fe',
  },
  {
    id: 'monochrome_minimal',
    label: 'Monochrome Minimal',
    swatch: '#334155',
    lightBg: '#1e293b',
    lightText: '#ffffff',
    darkBg: '#334155',
    darkText: '#f8fafc',
    accentHex: '#475569',
    tickColor: '#53bdeb',
  },
];

export const CHAT_WALLPAPERS = [
  { id: 'whatsapp_doodle', label: 'WhatsApp Doodle', desc: 'Warm sand & subtle line-art pattern (Default)' },
  { id: 'solid_clean', label: 'Solid Clean', desc: 'Distraction-free plain solid canvas' },
  { id: 'tech_grid', label: 'Tech Grid', desc: 'Engineering blueprint grid' },
];

export function applyThemePreferences(accentId = 'emerald_green', wallpaperId = 'whatsapp_doodle') {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const isDark = root.classList.contains('dark');

  const accent = BUBBLE_ACCENTS.find((a) => a.id === accentId) || BUBBLE_ACCENTS[0];
  root.style.setProperty('--outgoing-bubble-bg', isDark ? accent.darkBg : accent.lightBg);
  root.style.setProperty('--outgoing-bubble-text', isDark ? accent.darkText : accent.lightText);
  root.style.setProperty('--outgoing-tick-color', accent.tickColor || '#53bdeb');
  root.style.setProperty('--nexo-accent', accent.accentHex);

  try {
    localStorage.setItem('nexo_bubble_theme', accent.id);
    localStorage.setItem('nexo_chat_wallpaper', wallpaperId);
  } catch {}
}

export function getWallpaperClass(wallpaperId) {
  switch (wallpaperId) {
    case 'solid_clean':
      return 'bg-[#ffffff] dark:bg-[#0b141a]';
    case 'tech_grid':
      return 'nexo-tech-grid-light dark:nexo-tech-grid-dark';
    case 'whatsapp_doodle':
    case 'doodle':
    case 'default':
    default:
      return 'whatsapp-doodle-light dark:whatsapp-doodle-dark';
  }
}
