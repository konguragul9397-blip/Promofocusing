import {
  AmbientSoundId,
  StudyThemeId,
  ThemeAtmosphereEffect,
  ThemeCustomization,
} from '../types/study';

export interface StudyThemeDefinition {
  id: StudyThemeId;
  name: string;
  subtitle: string;
  description: string;
  atmosphereLabel: string;
  imagePath: string;
  effectType: ThemeAtmosphereEffect;
  hasWindowRain: boolean;
  lampPosition: { x: string; y: string };
  lampColor: string;
  secondaryGlowPosition: { x: string; y: string };
  secondaryGlowColor: string;
  recommendedSound: AmbientSoundId;
}

export const DEFAULT_THEME_CUSTOMIZATION: ThemeCustomization = {
  themeId: 'anime-girl',
  customImageDataUrl: null,
  brightness: 0.95,
  blurPx: 0,
  darknessOverlay: 0.62,
  animationIntensity: 0.8,
  performanceMode: false,
};

export const STUDY_THEMES: StudyThemeDefinition[] = [
  {
    id: 'anime-boy',
    name: '3D Anime Boy Studying',
    subtitle: 'Cozy Night Study Room',
    description:
      'Focused late-night desk with headphones, glowing laptop, warm desk lamp, and drifting dust motes in soft volumetric light.',
    atmosphereLabel: 'Warm lamp · Dust motes',
    imagePath: '/src/assets/images/anime_boy_study_1796875350517.jpg',
    effectType: 'dust',
    hasWindowRain: false,
    lampPosition: { x: '46%', y: '44%' },
    lampColor: 'rgba(251, 146, 60, 0.30)',
    secondaryGlowPosition: { x: '52%', y: '18%' },
    secondaryGlowColor: 'rgba(99, 102, 241, 0.22)',
    recommendedSound: 'brown',
  },
  {
    id: 'anime-girl',
    name: '3D Anime Girl Studying',
    subtitle: 'Books & Warm Desk Lamp',
    description:
      'Quiet wooden desk illuminated by a warm amber banker lamp beside a tall midnight window with gentle falling rain outside.',
    atmosphereLabel: 'Amber lamp · Night rain',
    imagePath: '/src/assets/images/study_sanctuary_backdrop_1796874926919.jpg',
    effectType: 'rain',
    hasWindowRain: true,
    lampPosition: { x: '51%', y: '42%' },
    lampColor: 'rgba(245, 158, 11, 0.28)',
    secondaryGlowPosition: { x: '28%', y: '34%' },
    secondaryGlowColor: 'rgba(56, 189, 248, 0.16)',
    recommendedSound: 'rain',
  },
  {
    id: 'anime-couple',
    name: '3D Anime Couple Studying',
    subtitle: 'Shared Desk & Starry Sky',
    description:
      'Warm companionable study table with dual lamps, stacked textbooks, steaming mugs, and gentle ambient dust beneath a crescent moon.',
    atmosphereLabel: 'Dual lamps · Starry arch',
    imagePath: '/src/assets/images/anime_couple_study_1796875352507.jpg',
    effectType: 'dust',
    hasWindowRain: false,
    lampPosition: { x: '22%', y: '48%' },
    lampColor: 'rgba(251, 191, 36, 0.26)',
    secondaryGlowPosition: { x: '82%', y: '48%' },
    secondaryGlowColor: 'rgba(245, 158, 11, 0.24)',
    recommendedSound: 'library',
  },
  {
    id: 'night-city',
    name: '3D Anime Night Study Room',
    subtitle: 'Panoramic City Skyline',
    description:
      'Floor-to-ceiling glass overlooking a shimmering indigo metropolis with drifting twilight bokeh lights and calm workspace depth.',
    atmosphereLabel: 'City bokeh · Midnight skyline',
    imagePath: '/src/assets/images/anime_night_city_room_1796875352448.jpg',
    effectType: 'bokeh',
    hasWindowRain: false,
    lampPosition: { x: '45%', y: '56%' },
    lampColor: 'rgba(251, 146, 60, 0.24)',
    secondaryGlowPosition: { x: '35%', y: '42%' },
    secondaryGlowColor: 'rgba(129, 140, 248, 0.26)',
    recommendedSound: 'brown',
  },
  {
    id: 'rainy-study',
    name: '3D Rainy Study Room',
    subtitle: 'Streaking Window Raindrops',
    description:
      'Cozy study nook next to rain-drenched glass with animated rain streaks, soft city reflections, and warm lamp light.',
    atmosphereLabel: 'Active rainfall · City reflections',
    imagePath: '/src/assets/images/anime_rainy_study_1796875354719.jpg',
    effectType: 'rain',
    hasWindowRain: true,
    lampPosition: { x: '50%', y: '48%' },
    lampColor: 'rgba(74, 222, 128, 0.16)',
    secondaryGlowPosition: { x: '18%', y: '40%' },
    secondaryGlowColor: 'rgba(56, 189, 248, 0.24)',
    recommendedSound: 'rain',
  },
  {
    id: 'fantasy-library',
    name: '3D Fantasy Anime Library',
    subtitle: 'Moonlit Archways & Bookshelves',
    description:
      'Grand multi-tiered library bathed in indigo moonlight and lantern warmth with floating golden embers drifting through tall arches.',
    atmosphereLabel: 'Golden motes · Grand library',
    imagePath: '/src/assets/images/anime_fantasy_library_1796875354515.jpg',
    effectType: 'fireflies',
    hasWindowRain: false,
    lampPosition: { x: '33%', y: '68%' },
    lampColor: 'rgba(245, 158, 11, 0.28)',
    secondaryGlowPosition: { x: '64%', y: '38%' },
    secondaryGlowColor: 'rgba(99, 102, 241, 0.28)',
    recommendedSound: 'library',
  },
  {
    id: 'minimal-academic',
    name: '3D Minimal Dark Academic Room',
    subtitle: 'Architectural Charcoal Study',
    description:
      'Sleek obsidian desk, leather volumes, and focused brass lamp illumination with subtle suspended light particles.',
    atmosphereLabel: 'Brass lamp · Minimal dark',
    imagePath: '/src/assets/images/minimal_dark_academic_1796875354684.jpg',
    effectType: 'dust',
    hasWindowRain: false,
    lampPosition: { x: '62%', y: '42%' },
    lampColor: 'rgba(251, 191, 36, 0.26)',
    secondaryGlowPosition: { x: '22%', y: '38%' },
    secondaryGlowColor: 'rgba(148, 163, 184, 0.14)',
    recommendedSound: 'nature',
  },
];

export const CUSTOM_THEME_FALLBACK: StudyThemeDefinition = {
  id: 'custom',
  name: 'Custom Study Backdrop',
  subtitle: 'Uploaded Personal Scene',
  description:
    'Your uploaded image rendered inside the 3D parallax and ambient lighting stage.',
  atmosphereLabel: 'Custom upload · Soft dust',
  imagePath: '/src/assets/images/minimal_dark_academic_1796875354684.jpg',
  effectType: 'dust',
  hasWindowRain: false,
  lampPosition: { x: '50%', y: '42%' },
  lampColor: 'rgba(99, 102, 241, 0.20)',
  secondaryGlowPosition: { x: '25%', y: '30%' },
  secondaryGlowColor: 'rgba(56, 189, 248, 0.14)',
  recommendedSound: 'library',
};

export function getThemeById(id: StudyThemeId): StudyThemeDefinition {
  if (id === 'custom') return CUSTOM_THEME_FALLBACK;
  return STUDY_THEMES.find((t) => t.id === id) ?? STUDY_THEMES[1];
}
