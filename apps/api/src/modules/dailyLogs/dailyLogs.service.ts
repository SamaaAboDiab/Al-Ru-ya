import { randomUUID } from 'node:crypto';
import {
  DAILY_ITEMS,
  ERROR_CODES,
  LEGACY_WORSHIP_ITEMS,
  MAX_DAILY_ITEMS,
  ROLES,
  DAILY_CATEGORIES,
  isIsoDate,
  todayIn,
  type DailyCategory,
  type DailyChecklistItemDTO,
  type DailyItem,
  type DailyLogDTO,
  type DailyItemChangeInput,
} from '@ruya/shared';
import { DailyLogModel } from '../../models/DailyLog';
import { ChildModel, type Child } from '../../models/Child';
import type { AuthUser } from '../../middlewares/auth';
import { AppError } from '../../utils/AppError';
import { findAccessibleChild, withAccessibleChild } from '../children/children.service';

type StoredEntry = { item: string; doneAt: Date; label?: string | null };
type StoredNote = { item: string; note: string };
const DAILY_ITEM_CATEGORIES = Object.entries(DAILY_CATEGORIES) as [DailyCategory, readonly string[]][];

function categoryForItem(item: string): DailyCategory | undefined {
  return DAILY_ITEM_CATEGORIES.find(([, items]) => items.includes(item))?.[0];
}

function checklistItems(child: Pick<Child, 'dailyItemPreferences'>): DailyChecklistItemDTO[] {
  const preferences = child.dailyItemPreferences ?? [];
  const byItem = new Map(preferences.map((preference) => [preference.item, preference]));
  const builtIn = DAILY_ITEMS.map((item) => {
    const preference = byItem.get(item);
    return {
      item,
      category: (preference?.category as DailyCategory | undefined) ?? categoryForItem(item)!,
      active: preference?.active ?? true,
      custom: false,
      ...(preference?.label ? { label: preference.label } : {}),
    };
  });
  const custom = preferences
    .filter((preference) => preference.custom)
    .map((preference) => ({
      item: preference.item as DailyItem,
      category: preference.category as DailyCategory,
      active: preference.active ?? true,
      custom: true,
      ...(preference.label ? { label: preference.label } : {}),
    }));
  return [...builtIn, ...custom];
}

function invalidDailyItem(): never {
  throw new AppError(400, ERROR_CODES.VALIDATION_FAILED, 'Daily item is not available', { item: 'ITEM_INVALID' });
}

function assertDate(date: string) {
  if (!isIsoDate(date)) throw new AppError(400, ERROR_CODES.VALIDATION_FAILED, 'Invalid date', { date: 'DATE_INVALID' });
}

function toDTO(
  user: AuthUser,
  date: string,
  log: { entries: StoredEntry[]; notes?: StoredNote[]; updatedAt: Date } | null,
  now: Date,
  child: Pick<Child, 'dailyItemPreferences'>,
): DailyLogDTO {
  const today = todayIn(undefined, now);
  const items = checklistItems(child);
  const order = new Map(items.map((entry, index) => [entry.item, index]));
  return {
    date,
    today,
    items,
    entries: (log?.entries ?? [])
      .slice()
      .sort((a, b) => (order.get(a.item as DailyItem) ?? MAX_DAILY_ITEMS) - (order.get(b.item as DailyItem) ?? MAX_DAILY_ITEMS))
      .map((e) => ({ item: e.item as DailyItem, doneAt: e.doneAt.toISOString(), ...(e.label ? { label: e.label } : {}) })),
    notes: (log?.notes ?? []).map((entry) => ({ item: entry.item as DailyItem, note: entry.note })),
    updatedAt: log?.updatedAt.toISOString() ?? null,
    editable: user.role === ROLES.CHILD && date === today,
  };
}

/** US-08: linked parents (and the child) read any day's log. */
export async function getDailyLog(user: AuthUser, childId: string, date: string, now = new Date()) {
  assertDate(date);
  const { child, result: log } = await withAccessibleChild(user, childId, () =>
    DailyLogModel.findOne({ child: childId, date }).lean(),
  );
  return toDTO(user, date, log, now, child);
}

/** Children personalize only their own checklist. Removed items remain archived for past logs. */
export async function changeDailyItem(user: AuthUser, childId: string, input: DailyItemChangeInput) {
  if (user.role !== ROLES.CHILD) throw AppError.forbidden();
  const child = await findAccessibleChild(user, childId);
  const preferences = (child.dailyItemPreferences ?? []).map((preference) => ({
    item: preference.item,
    category: preference.category,
    label: preference.label,
    active: preference.active,
    custom: preference.custom,
  }));

  if (input.action === 'add') {
    const activeCustomCount = preferences.filter((preference) => preference.custom && preference.active).length;
    if (DAILY_ITEMS.length + activeCustomCount >= MAX_DAILY_ITEMS) {
      throw new AppError(422, ERROR_CODES.VALIDATION_FAILED, 'Too many daily items', { label: 'ITEM_LIMIT' });
    }
    preferences.push({
      item: `custom:${randomUUID()}`,
      category: input.category,
      label: input.label,
      active: true,
      custom: true,
    });
  } else {
    const isCustomId = input.item.startsWith('custom:');
    const defaultCategory = categoryForItem(input.item);
    if (!isCustomId && !defaultCategory) invalidDailyItem();
    let preference = preferences.find((entry) => entry.item === input.item);
    if (!preference && defaultCategory) {
      preference = {
        item: input.item,
        category: defaultCategory,
        label: undefined,
        active: true,
        custom: false,
      };
      preferences.push(preference);
    }
    if (!preference || (isCustomId && !preference.custom)) invalidDailyItem();
    if (input.action === 'edit') preference.label = input.label;
    if (input.action === 'remove') preference.active = false;
    if (input.action === 'restore') preference.active = true;
  }

  await ChildModel.updateOne(
    { _id: child._id },
    { $set: { dailyItemPreferences: preferences } },
  );
  const updatedChild = await findAccessibleChild(user, childId);
  return checklistItems(updatedChild);
}

/** Dates with saved daily activity, used by the parents' monthly history calendar. */
export async function listDailyLogDates(user: AuthUser, childId: string, from: string, to: string) {
  assertDate(from);
  assertDate(to);
  if (from > to) throw new AppError(400, ERROR_CODES.VALIDATION_FAILED, 'Invalid date range');
  const { result: logs } = await withAccessibleChild(user, childId, () =>
    DailyLogModel.find({ child: childId, date: { $gte: from, $lte: to } }).select('date entries').sort({ date: 1 }).lean(),
  );
  return logs.map((log) => ({ date: log.date, count: log.entries.length }));
}

/**
 * US-07: the child saves today's checklist. Past days are locked.
 * Items that stay checked keep their original time; newly checked ones get `now`.
 */
export async function saveDailyLog(
  user: AuthUser,
  childId: string,
  date: string,
  items: string[],
  notes?: StoredNote[],
  now = new Date(),
) {
  assertDate(date);
  const child = await findAccessibleChild(user, childId);
  if (date !== todayIn(undefined, now)) {
    throw new AppError(403, ERROR_CODES.DAY_LOCKED, 'Only today can be changed');
  }

  const existing = await DailyLogModel.findOne({ child: child._id, date }).lean();
  const previous = new Map((existing?.entries ?? []).map((entry) => [entry.item, entry]));
  const definitions = checklistItems(child);
  const activeItems = new Set(definitions.filter((item) => item.active).map((item) => item.item));
  const existingItems = new Set((existing?.entries ?? []).map((entry) => entry.item));
  if (items.some((item) => !activeItems.has(item as DailyItem) && !existingItems.has(item))) invalidDailyItem();

  const retainedItems = (existing?.entries ?? [])
    .map((entry) => entry.item)
    .filter((item) => !activeItems.has(item as DailyItem) || LEGACY_WORSHIP_ITEMS.includes(item as (typeof LEGACY_WORSHIP_ITEMS)[number]));
  const finalItems = [...new Set([...items, ...retainedItems])];
  const definitionByItem = new Map(definitions.map((definition) => [definition.item, definition]));
  const entries = finalItems.map((item) => {
    const prior = previous.get(item);
    const label = prior?.label ?? definitionByItem.get(item as DailyItem)?.label;
    return {
      item,
      doneAt: prior?.doneAt ?? now,
      ...(label ? { label } : {}),
    };
  });

  const activeNotes = new Set([...activeItems, ...(existing?.notes ?? []).map((entry) => entry.item)]);
  if (notes?.some((entry) => !activeNotes.has(entry.item as DailyItem))) invalidDailyItem();

  const log = await DailyLogModel.findOneAndUpdate(
    { child: child._id, date },
    {
      $set: {
        entries,
        updatedBy: user.id,
        ...(notes ? { notes: notes.filter((entry) => entry.note.trim()).map((entry) => ({ ...entry, note: entry.note.trim() })) } : {}),
      },
    },
    { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
  ).lean();
  return toDTO(user, date, log, now, child);
}
