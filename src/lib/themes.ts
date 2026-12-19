import { ThemeAccent } from '../types';

export interface ThemeMeta {
  id: ThemeAccent;
  name: string;
  description: string;
  swatch: string;
  proOnly: boolean;
}

export const THEME_OPTIONS: ThemeMeta[] = [
  {
    id: 'emerald',
    name: 'Emerald',
    description: 'Signature monochrome zinc with emerald signal',
    swatch: '#10b981',
    proOnly: false,
  },
  {
    id: 'cobalt',
    name: 'Ocean Cobalt',
    description: 'Crisp slate-blue precision accent for deep work',
    swatch: '#3b82f6',
    proOnly: true,
  },
  {
    id: 'amber',
    name: 'Amber Gold',
    description: 'Warm tungsten highlight against neutral zinc',
    swatch: '#f59e0b',
    proOnly: true,
  },
  {
    id: 'violet',
    name: 'Violet Dusk',
    description: 'Subdued studio violet with balanced night contrast',
    swatch: '#8b5cf6',
    proOnly: true,
  },
  {
    id: 'rose',
    name: 'Rose Quartz',
    description: 'Editorial crimson-rose for bold daily cadence',
    swatch: '#f43f5e',
    proOnly: true,
  },
];
