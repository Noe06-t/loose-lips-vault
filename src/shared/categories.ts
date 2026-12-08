import type { Category } from './types.ts';

export type OfficialCategoryId = 'unpopular-opinion' | 'confession' | 'no-judgment-zone';

export const OFFICIAL_CATEGORIES: Record<
  OfficialCategoryId,
  Omit<Category, 'type' | 'status' | 'lastUsedAt'>
> = {
  'unpopular-opinion': {
    id: 'unpopular-opinion',
    name: 'Unpopular Opinion',
    dayTitle: 'UNPOPULAR OPINION OF THE DAY',
    icon: 'MessageSquareWarning',
    reactions: ['Agree', 'Disagree', 'Controversial'],
  },
  confession: {
    id: 'confession',
    name: 'Confession',
    dayTitle: "TODAY'S CONFESSION",
    icon: 'Lock',
    reactions: ['I get it', 'No way', 'Same'],
  },
  'no-judgment-zone': {
    id: 'no-judgment-zone',
    name: "We Listen and We Don't Judge",
    dayTitle: "WE LISTEN, WE DON'T JUDGE OF THE DAY",
    icon: 'Ear',
    reactions: ['Same', 'Respect', 'Tell me more'],
  },
};

export const isOfficialCategoryId = (id: string): id is OfficialCategoryId =>
  id in OFFICIAL_CATEGORIES;

/** Generic reactions used by every player-created category. */
export const PLAYER_CATEGORY_REACTIONS: readonly [string, string, string] = [
  'Love it',
  'Disagree',
  'Same',
];

/** The 12 Lucide icons a player may pick from when creating a category. */
export const PLAYER_CATEGORY_ICONS = [
  'Flame',
  'Heart',
  'Siren',
  'ThumbsDown',
  'Sparkles',
  'CloudRain',
  'Skull',
  'PartyPopper',
  'Drama',
  'Ghost',
  'Zap',
  'Coffee',
] as const;

export type PlayerCategoryIcon = (typeof PLAYER_CATEGORY_ICONS)[number];

export const isPlayerCategoryIcon = (icon: string): icon is PlayerCategoryIcon =>
  (PLAYER_CATEGORY_ICONS as readonly string[]).includes(icon);

/** A player-created category is no longer offered once unused for 30 days (roadmap SS6.2). */
export const CATEGORY_STALE_AFTER_MS = 30 * 24 * 60 * 60 * 1000;
