'use client';

import {
  Activity,
  Apple,
  BedDouble,
  BookHeart,
  BookOpen,
  BookOpenCheck,
  Check,
  ChevronDown,
  ClipboardCheck,
  Clock3,
  Code,
  CookingPot,
  Croissant,
  Droplet,
  Dumbbell,
  GraduationCap,
  HeartHandshake,
  HeartPulse,
  Languages,
  MessageSquare,
  MonitorPlay,
  MoonStar,
  Music,
  NotebookPen,
  Palette,
  Pill,
  Presentation,
  School,
  Sandwich,
  Soup,
  Sparkles,
  Stethoscope,
  Trophy,
  Users,
  UtensilsCrossed,
  type LucideIcon,
} from 'lucide-react';
import { useState } from 'react';
import {
  DAILY_CATEGORIES,
  LEGACY_WORSHIP_ITEMS,
  type DailyCategory,
  type DailyChecklistItemDTO,
  type DailyItem,
  type DailyLogDTO,
  type Locale,
} from '@ruya/shared';
import { FormAlert } from '@/components/FormAlert';
import { apiRequest } from '@/lib/client';
import { dictionaries, formatClock } from '@/lib/i18n';

const ITEM_ICONS: Record<DailyItem, LucideIcon> = {
  breakfast: Croissant,
  lunch: Sandwich,
  dinner: Soup,
  snack: Apple,
  medicine: Pill,
  doctor: Stethoscope,
  therapy: Activity,
  water: Droplet,
  sleep: BedDouble,
  prayer: Clock3,
  quran: BookHeart,
  adhkar: HeartHandshake,
  fajr: Clock3,
  fajr_quran: BookHeart,
  fajr_adhkar: HeartHandshake,
  dhuhr: Clock3,
  dhuhr_quran: BookHeart,
  dhuhr_adhkar: HeartHandshake,
  asr: Clock3,
  asr_quran: BookHeart,
  asr_adhkar: HeartHandshake,
  maghrib: Clock3,
  maghrib_quran: BookHeart,
  maghrib_adhkar: HeartHandshake,
  isha: Clock3,
  isha_quran: BookHeart,
  isha_adhkar: HeartHandshake,
  school: School,
  lesson: Presentation,
  online_class: MonitorPlay,
  homework: NotebookPen,
  study: BookOpenCheck,
  exam_prep: ClipboardCheck,
  reading: BookOpen,
  language: Languages,
  coding: Code,
  art: Palette,
  music: Music,
  training: Dumbbell,
  club: Users,
  course: GraduationCap,
};

const CATEGORY_ICONS: Record<DailyCategory, LucideIcon> = {
  meals: CookingPot,
  health: HeartPulse,
  worship: MoonStar,
  education: GraduationCap,
  skills: Sparkles,
  club: Trophy,
};

const PRAYER_GROUPS: readonly (readonly DailyItem[])[] = [
  ['fajr', 'fajr_quran', 'fajr_adhkar'],
  ['dhuhr', 'dhuhr_quran', 'dhuhr_adhkar'],
  ['asr', 'asr_quran', 'asr_adhkar'],
  ['maghrib', 'maghrib_quran', 'maghrib_adhkar'],
  ['isha', 'isha_quran', 'isha_adhkar'],
];

type Props = {
  locale: Locale;
  childId: string;
  log: DailyLogDTO;
  itemDefinitions?: DailyChecklistItemDTO[];
  onItemDefinitionsChange?: (items: DailyChecklistItemDTO[]) => void;
};

/** US-07/08: the day's checklist, one card per area. Tappable for the child today, read-only otherwise. */
export function DailyChecklist({
  locale,
  childId,
  log: initial,
  itemDefinitions: sharedItemDefinitions,
  onItemDefinitionsChange,
}: Props) {
  const t = dictionaries[locale];
  const dailyItemLabels = t.dailyItems as Record<string, string>;
  const [log, setLog] = useState(initial);
  const [localItemDefinitions, setLocalItemDefinitions] = useState(initial.items);
  const itemDefinitions = sharedItemDefinitions ?? localItemDefinitions;
  const [openCategory, setOpenCategory] = useState<DailyCategory | null>('worship');
  const [busyItem, setBusyItem] = useState<string | null>(null);
  const [busyNote, setBusyNote] = useState(false);
  const [editingNote, setEditingNote] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [error, setError] = useState<string | null>(null);

  const doneAt = new Map(log.entries.map((e) => [e.item, e.doneAt]));
  const notes = new Map(log.notes.map((entry) => [entry.item, entry.note]));
  const activeItems = itemDefinitions.filter((item) => item.active);
  const done = activeItems.filter((item) => doneAt.has(item.item)).length;
  const total = activeItems.length;
  const hiddenItems = itemDefinitions.filter((item) => !item.active && (doneAt.has(item.item) || notes.has(item.item)));
  const legacyItems = LEGACY_WORSHIP_ITEMS.filter((item) => doneAt.has(item) || notes.has(item));
  const categories = Object.keys(DAILY_CATEGORIES) as DailyCategory[];
  const rightCategories = openCategory ? [openCategory] : categories.slice(0, 3);
  const leftCategories = openCategory
    ? categories.filter((category) => category !== openCategory)
    : categories.slice(3);

  async function toggle(item: DailyItem) {
    if (!log.editable || busyItem || busyNote) return;
    const items = doneAt.has(item)
      ? log.entries.map((e) => e.item).filter((i) => i !== item)
      : [...log.entries.map((e) => e.item), item];
    setBusyItem(item);
    setError(null);
    const result = await apiRequest<DailyLogDTO>('PUT', `/api/children/${childId}/daily-logs/${log.date}`, { items, notes: log.notes });
    setBusyItem(null);
    if (result.ok) {
      setLog(result.data);
      setLocalItemDefinitions(result.data.items);
      onItemDefinitionsChange?.(result.data.items);
    }
    else setError(t.errors[result.code as keyof typeof t.errors] ?? t.errors.INTERNAL);
  }

  function openNote(item: DailyItem) {
    setEditingNote(item);
    setNoteDraft(notes.get(item) ?? '');
  }

  async function saveNote(item: DailyItem) {
    if (busyItem || busyNote) return;
    const value = noteDraft.trim();
    const nextNotes = log.notes.filter((entry) => entry.item !== item);
    if (value) nextNotes.push({ item, note: value });
    setBusyNote(true);
    setError(null);
    const result = await apiRequest<DailyLogDTO>('PUT', `/api/children/${childId}/daily-logs/${log.date}`, {
      items: log.entries.map((entry) => entry.item),
      notes: nextNotes,
    });
    setBusyNote(false);
    if (result.ok) {
      setLog(result.data);
      setLocalItemDefinitions(result.data.items);
      onItemDefinitionsChange?.(result.data.items);
      setEditingNote(null);
      setNoteDraft('');
    } else {
      setError(t.errors[result.code as keyof typeof t.errors] ?? t.errors.INTERNAL);
    }
  }

  function renderItem(item: DailyChecklistItemDTO, readOnly = false) {
    const Icon = ITEM_ICONS[item.item] ?? CATEGORY_ICONS[item.category];
    const at = doneAt.get(item.item);
    const label = log.date === log.today
      ? item.label ?? dailyItemLabels[item.item] ?? item.item
      : (log.entries.find((entry) => entry.item === item.item)?.label ??
        item.label ??
        dailyItemLabels[item.item] ??
        item.item);
    const editable = log.editable && item.active && !readOnly;
    const content = (
      <>
        <span className="day-item-icon">
          <Icon size={18} aria-hidden />
        </span>
        <span className="day-item-text">
          <span className="day-item-label">{label}</span>
          <span className="day-item-meta">
            {at ? t.day.doneAt(formatClock(at, locale)) : log.editable ? t.day.notYet : t.day.notDone}
          </span>
        </span>
        <span className="check-mark" aria-hidden>
          {busyItem === item.item ? <span className="spinner" /> : at && <Check size={14} strokeWidth={3} />}
        </span>
      </>
    );

    return (
      <li key={item.item}>
        <div className="day-item-row">
          {editable ? (
            <button
              type="button"
              className="day-item"
              data-done={at ? true : undefined}
              aria-pressed={Boolean(at)}
              onClick={() => toggle(item.item)}
              disabled={busyItem !== null || busyNote}
            >
              {content}
            </button>
          ) : (
            <div className="day-item" data-done={at ? true : undefined} data-readonly>
              {content}
            </div>
          )}
          {editable && (
            <button
              type="button"
              className="day-note-button"
              data-has-note={notes.has(item.item) || undefined}
              onClick={() => openNote(item.item)}
              disabled={busyItem !== null || busyNote}
              aria-label={notes.has(item.item) ? t.day.editNote : t.day.addNote}
              title={notes.has(item.item) ? t.day.editNote : t.day.addNote}
            >
              <MessageSquare size={18} aria-hidden />
            </button>
          )}
        </div>
        {notes.has(item.item) && <p className="day-note-preview">{notes.get(item.item)}</p>}
        {editable && editingNote === item.item && (
          <div className="day-note-editor">
            <label className="visually-hidden" htmlFor={`day-note-${item.item}`}>{t.day.noteLabel}</label>
            <textarea
              id={`day-note-${item.item}`}
              value={noteDraft}
              onChange={(event) => setNoteDraft(event.target.value)}
              maxLength={300}
              rows={2}
              placeholder={t.day.notePlaceholder}
            />
            <div className="day-note-actions">
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setEditingNote(null)} disabled={busyNote}>{t.day.cancelNote}</button>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => saveNote(item.item)} disabled={busyNote || busyItem !== null}>
                {busyNote ? <span className="spinner" aria-label={t.day.savingNote} /> : t.day.saveNote}
              </button>
            </div>
          </div>
        )}
      </li>
    );
  }

  function renderArea(category: DailyCategory) {
    const items = itemDefinitions.filter((item) => item.category === category && item.active);
    const CategoryIcon = CATEGORY_ICONS[category];
    const areaDone = items.filter((item) => doneAt.has(item.item)).length;
    const categoryItems = new Map(items.map((item) => [item.item, item]));
    const categoryHiddenItems = hiddenItems.filter((item) => item.category === category);
    const isOpen = openCategory === category;
    const contentId = `day-area-content-${category}`;

    return (
      <section key={category} className="day-area" data-area={category} data-complete={items.length > 0 && areaDone === items.length || undefined}>
        <button
          type="button"
          className="day-area-head"
          aria-expanded={isOpen}
          aria-controls={contentId}
          onClick={() => setOpenCategory((current) => (current === category ? null : category))}
        >
          <span className="day-area-icon">
            <CategoryIcon size={20} aria-hidden />
          </span>
          <h3>{t.dailyCategories[category]}</h3>
          <span className="day-area-count">{t.day.categoryCount(areaDone, items.length)}</span>
          <ChevronDown size={20} aria-hidden className="day-area-chevron" />
        </button>

        <div id={contentId} hidden={!isOpen}>
          <ul className="day-items">
            {category === 'worship' ? (
              <>
                {PRAYER_GROUPS.map((group) => {
                  const groupItems = group.flatMap((item) => {
                    const definition = categoryItems.get(item);
                    return definition ? [definition] : [];
                  });
                  if (groupItems.length === 0) return null;
                  return (
                    <li key={group[0]} className="day-prayer-group">
                      <h4 className="day-prayer-title">{dailyItemLabels[group[0]]}</h4>
                      <ul className="day-items day-prayer-items">{groupItems.map((item) => renderItem(item))}</ul>
                    </li>
                  );
                })}
                {items.some((item) => item.custom) && (
                  <li className="day-prayer-group">
                    <h4 className="day-prayer-title">{t.day.customItems}</h4>
                    <ul className="day-items day-prayer-items">
                      {items.filter((item) => item.custom).map((item) => renderItem(item))}
                    </ul>
                  </li>
                )}
                {legacyItems.length > 0 && (
                  <li className="day-prayer-group">
                    <h4 className="day-prayer-title">{t.dailyCategories.legacyWorship}</h4>
                    <ul className="day-items day-prayer-items">
                      {legacyItems.map((item) => renderItem({
                        item,
                        category: 'worship',
                        active: false,
                        custom: false,
                      }, true))}
                    </ul>
                  </li>
                )}
                {categoryHiddenItems.length > 0 && (
                  <li className="day-prayer-group">
                    <h4 className="day-prayer-title">{t.day.hiddenItems}</h4>
                    <ul className="day-items day-prayer-items">
                      {categoryHiddenItems.map((item) => renderItem(item, true))}
                    </ul>
                  </li>
                )}
              </>
            ) : (
              <>
                {items.map((item) => renderItem(item))}
                {categoryHiddenItems.length > 0 && (
                  <li className="day-prayer-group">
                    <h4 className="day-prayer-title">{t.day.hiddenItems}</h4>
                    <ul className="day-items day-prayer-items">
                      {categoryHiddenItems.map((item) => renderItem(item, true))}
                    </ul>
                  </li>
                )}
              </>
            )}
          </ul>
        </div>
      </section>
    );
  }

  return (
    <div className="stack">
      <div className="day-progress" aria-live="polite">
        <div className="day-progress-bar" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done}>
          <span style={{ inlineSize: `${(done / total) * 100}%` }} />
        </div>
        <strong>{t.day.progress(done, total)}</strong>
      </div>

      {error && <FormAlert>{error}</FormAlert>}
      {log.editable ? (
        <p className="muted day-hint">{t.day.tapHint}</p>
      ) : (
        done === 0 && <p className="muted day-hint">{t.day.emptyDay}</p>
      )}

      <div className="day-areas">
        <div className="day-area-column">{rightCategories.map(renderArea)}</div>
        <div className="day-area-column">{leftCategories.map(renderArea)}</div>
      </div>
    </div>
  );
}
