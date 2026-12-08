import { redis } from '@devvit/web/server';
import {
  OFFICIAL_CATEGORIES,
  PLAYER_CATEGORY_REACTIONS,
  CATEGORY_STALE_AFTER_MS,
  isOfficialCategoryId,
  isPlayerCategoryIcon,
} from '../shared/categories.ts';
import { validateCategoryName } from '../shared/rules.ts';
import type { Category } from '../shared/types.ts';

const categoryKey = (id: string): string => `category:${id}`;
const PENDING_CATEGORIES_KEY = 'categories:pending';
const APPROVED_CATEGORIES_KEY = 'categories:approved';
const NEXT_ID_KEY = 'category:nextId';

const serializeCategory = (category: Category): Record<string, string> => ({
  name: category.name,
  icon: category.icon,
  reactions: JSON.stringify(category.reactions),
  type: category.type,
  status: category.status,
  lastUsedAt: category.lastUsedAt === null ? '' : String(category.lastUsedAt),
});

const CATEGORY_STATUSES: readonly Category['status'][] = ['pending', 'approved', 'rejected'];
const isCategoryStatus = (value: string): value is Category['status'] =>
  (CATEGORY_STATUSES as readonly string[]).includes(value);

const deserializeCategory = (id: string, fields: Record<string, string>): Category => {
  const reactionsRaw = JSON.parse(fields.reactions ?? '[]') as string[];
  const reactions: [string, string, string] = [
    reactionsRaw[0] ?? PLAYER_CATEGORY_REACTIONS[0],
    reactionsRaw[1] ?? PLAYER_CATEGORY_REACTIONS[1],
    reactionsRaw[2] ?? PLAYER_CATEGORY_REACTIONS[2],
  ];
  return {
    id,
    name: fields.name ?? '',
    dayTitle: `TODAY'S ${(fields.name ?? '').toUpperCase()}`,
    icon: fields.icon ?? 'Sparkles',
    reactions,
    type: 'player',
    status: fields.status && isCategoryStatus(fields.status) ? fields.status : 'pending',
    lastUsedAt: fields.lastUsedAt ? Number(fields.lastUsedAt) : null,
  };
};

/** Reads a player-created category by id. Returns null for official categories or unknown ids. */
export const getPlayerCategory = async (id: string): Promise<Category | null> => {
  const fields = await redis.hGetAll(categoryKey(id));
  if (Object.keys(fields).length === 0) return null;
  return deserializeCategory(id, fields);
};

export type CreateCategoryOutcome =
  | { status: 'ok'; category: Category }
  | { status: 'invalid-name' }
  | { status: 'invalid-icon' };

/** Creates a new player-proposed category, pending moderator approval (roadmap SS6.2). */
export const createPendingCategory = async (
  name: string,
  icon: string
): Promise<CreateCategoryOutcome> => {
  const trimmedName = name.trim();
  if (!validateCategoryName(trimmedName).valid) {
    return { status: 'invalid-name' };
  }
  if (!isPlayerCategoryIcon(icon)) {
    return { status: 'invalid-icon' };
  }

  const nextIdRaw = await redis.incrBy(NEXT_ID_KEY, 1);
  const id = `cat${nextIdRaw}`;
  const category: Category = {
    id,
    name: trimmedName.toUpperCase(),
    dayTitle: `TODAY'S ${trimmedName.toUpperCase()}`,
    icon,
    reactions: PLAYER_CATEGORY_REACTIONS,
    type: 'player',
    status: 'pending',
    lastUsedAt: null,
  };

  await redis.hSet(categoryKey(id), serializeCategory(category));
  await redis.zAdd(PENDING_CATEGORIES_KEY, { member: id, score: Date.now() });

  return { status: 'ok', category };
};

/** Approves a pending player category, starting its 30-day staleness clock. */
export const approvePlayerCategory = async (id: string): Promise<void> => {
  const now = Date.now();
  await redis.hSet(categoryKey(id), { status: 'approved', lastUsedAt: String(now) });
  await redis.zRem(PENDING_CATEGORIES_KEY, [id]);
  await redis.zAdd(APPROVED_CATEGORIES_KEY, { member: id, score: now });
};

export const rejectPlayerCategory = async (id: string): Promise<void> => {
  await redis.hSet(categoryKey(id), { status: 'rejected' });
  await redis.zRem(PENDING_CATEGORIES_KEY, [id]);
};

/** Marks a category as used today, resetting its 30-day staleness clock. */
export const touchCategoryUsage = async (id: string): Promise<void> => {
  if (isOfficialCategoryId(id)) return;
  const now = Date.now();
  await redis.hSet(categoryKey(id), { lastUsedAt: String(now) });
  await redis.zAdd(APPROVED_CATEGORIES_KEY, { member: id, score: now });
};

export type CategoryOption = {
  id: string;
  name: string;
  dayTitle: string;
  icon: string;
  reactions: readonly [string, string, string];
};

/** Lists the categories offered on the "Fill a Vault" screen: official + non-stale approved player ones. */
export const getAvailableCategories = async (): Promise<CategoryOption[]> => {
  const official: CategoryOption[] = Object.values(OFFICIAL_CATEGORIES).map((category) => ({
    id: category.id,
    name: category.name,
    dayTitle: category.dayTitle,
    icon: category.icon,
    reactions: category.reactions,
  }));

  const cutoff = Date.now() - CATEGORY_STALE_AFTER_MS;
  const approvedIds = await redis.zRange(APPROVED_CATEGORIES_KEY, cutoff, '+inf', { by: 'score' });
  const categories = await Promise.all(approvedIds.map((entry) => getPlayerCategory(entry.member)));

  const player: CategoryOption[] = categories
    .filter((category): category is Category => category !== null && category.status === 'approved')
    .map((category) => ({
      id: category.id,
      name: category.name,
      dayTitle: category.dayTitle,
      icon: category.icon,
      reactions: category.reactions,
    }));

  return [...official, ...player];
};

/** Validates that a categoryId is either official or an approved, non-stale player category. */
export const isUsableCategoryId = async (id: string): Promise<boolean> => {
  if (isOfficialCategoryId(id)) return true;
  const category = await getPlayerCategory(id);
  if (!category || category.status !== 'approved' || category.lastUsedAt === null) return false;
  return Date.now() - category.lastUsedAt <= CATEGORY_STALE_AFTER_MS;
};

export const getPendingCategories = async (): Promise<Category[]> => {
  const entries = await redis.zRange(PENDING_CATEGORIES_KEY, 0, -1, { by: 'rank' });
  const categories = await Promise.all(entries.map((entry) => getPlayerCategory(entry.member)));
  return categories.filter((category): category is Category => category !== null);
};

/** Resolves a category's day title, trying official categories first, then player ones. */
export const getDayTitleForCategory = async (id: string): Promise<string> => {
  if (isOfficialCategoryId(id)) return OFFICIAL_CATEGORIES[id].dayTitle;
  const category = await getPlayerCategory(id);
  return category?.dayTitle ?? `TODAY'S ${id.toUpperCase()}`;
};

/** Resolves the 3 reaction labels for a category, official or player-created. */
export const getReactionLabelsForCategory = async (
  id: string
): Promise<readonly [string, string, string]> => {
  if (isOfficialCategoryId(id)) return OFFICIAL_CATEGORIES[id].reactions;
  const category = await getPlayerCategory(id);
  return category?.reactions ?? PLAYER_CATEGORY_REACTIONS;
};
