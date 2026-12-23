export interface DayPalette {
  headerGradient: string;
  softBg: string;
  border: string;
  line: string;
  accentText: string;
  badgeBg: string;
  nodeBg: string;
}

const DAY_PALETTES: DayPalette[] = [
  {
    headerGradient: 'from-sky-600 to-blue-700',
    softBg: 'bg-sky-50/70',
    border: 'border-sky-200/80',
    line: 'bg-sky-200',
    accentText: 'text-sky-700',
    badgeBg: 'bg-sky-100 text-sky-800',
    nodeBg: 'bg-sky-600 text-white',
  },
  {
    headerGradient: 'from-emerald-600 to-teal-700',
    softBg: 'bg-emerald-50/70',
    border: 'border-emerald-200/80',
    line: 'bg-emerald-200',
    accentText: 'text-emerald-700',
    badgeBg: 'bg-emerald-100 text-emerald-800',
    nodeBg: 'bg-emerald-600 text-white',
  },
  {
    headerGradient: 'from-amber-500 to-orange-600',
    softBg: 'bg-amber-50/70',
    border: 'border-amber-200/80',
    line: 'bg-amber-200',
    accentText: 'text-amber-800',
    badgeBg: 'bg-amber-100 text-amber-900',
    nodeBg: 'bg-amber-500 text-white',
  },
  {
    headerGradient: 'from-rose-500 to-pink-600',
    softBg: 'bg-rose-50/70',
    border: 'border-rose-200/80',
    line: 'bg-rose-200',
    accentText: 'text-rose-700',
    badgeBg: 'bg-rose-100 text-rose-800',
    nodeBg: 'bg-rose-500 text-white',
  },
  {
    headerGradient: 'from-indigo-600 to-blue-700',
    softBg: 'bg-indigo-50/70',
    border: 'border-indigo-200/80',
    line: 'bg-indigo-200',
    accentText: 'text-indigo-700',
    badgeBg: 'bg-indigo-100 text-indigo-800',
    nodeBg: 'bg-indigo-600 text-white',
  },
  {
    headerGradient: 'from-teal-600 to-cyan-700',
    softBg: 'bg-teal-50/70',
    border: 'border-teal-200/80',
    line: 'bg-teal-200',
    accentText: 'text-teal-700',
    badgeBg: 'bg-teal-100 text-teal-800',
    nodeBg: 'bg-teal-600 text-white',
  },
];

export function getDayPalette(dayNumber: number): DayPalette {
  const index = Math.max(0, dayNumber - 1) % DAY_PALETTES.length;
  return DAY_PALETTES[index];
}

export type StopCategoryKey = 'drive' | 'charging' | 'food' | 'stay' | 'landmark';

export interface StopStyle {
  key: StopCategoryKey;
  iconBg: string;
  labelText: string;
  costText: string;
}

export function getStopStyle(category: string): StopStyle {
  const value = category.toLowerCase();
  if (value.includes('charg') || value.includes('fuel') || value.includes('ev') || value.includes('gas')) {
    return {
      key: 'charging',
      iconBg: 'bg-emerald-600 text-white',
      labelText: 'text-emerald-700',
      costText: 'text-emerald-800',
    };
  }
  if (value.includes('food') || value.includes('meal') || value.includes('cafe') || value.includes('lunch') || value.includes('dinner') || value.includes('breakfast')) {
    return {
      key: 'food',
      iconBg: 'bg-amber-500 text-white',
      labelText: 'text-amber-700',
      costText: 'text-amber-800',
    };
  }
  if (value.includes('stay') || value.includes('hotel') || value.includes('check-in') || value.includes('camp') || value.includes('resort')) {
    return {
      key: 'stay',
      iconBg: 'bg-indigo-600 text-white',
      labelText: 'text-indigo-700',
      costText: 'text-indigo-800',
    };
  }
  if (value.includes('drive') || value.includes('transit') || value.includes('route') || value.includes('depart') || value.includes('flight')) {
    return {
      key: 'drive',
      iconBg: 'bg-sky-600 text-white',
      labelText: 'text-sky-700',
      costText: 'text-sky-800',
    };
  }
  return {
    key: 'landmark',
    iconBg: 'bg-rose-500 text-white',
    labelText: 'text-rose-700',
    costText: 'text-rose-800',
  };
}

export function getChecklistCategoryTextColor(category: string): string {
  const value = category.toLowerCase();
  if (value.includes('doc')) return 'text-sky-700';
  if (value.includes('veh')) return 'text-emerald-700';
  return 'text-amber-700';
}
