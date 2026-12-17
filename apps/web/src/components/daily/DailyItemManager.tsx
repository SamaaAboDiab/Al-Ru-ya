'use client';

import { Check, ListPlus, Pencil, RotateCcw, Trash2, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { DAILY_CATEGORIES, type DailyCategory, type DailyChecklistItemDTO, type DailyItem, type Locale } from '@ruya/shared';
import { Dialog } from '@/components/Dialog';
import { Field } from '@/components/Field';
import { FormAlert } from '@/components/FormAlert';
import { SelectField } from '@/components/SelectField';
import { apiRequest } from '@/lib/client';
import { dictionaries } from '@/lib/i18n';

type Props = {
  locale: Locale;
  childId: string;
  items: DailyChecklistItemDTO[];
  onChange: (items: DailyChecklistItemDTO[]) => void;
};

function labelOf(item: DailyChecklistItemDTO, locale: Locale) {
  const labels = dictionaries[locale].dailyItems as Record<string, string>;
  return item.label ?? labels[item.item] ?? item.item;
}

export function DailyItemManager({ locale, childId, items, onChange }: Props) {
  const t = dictionaries[locale];
  return (
    <Dialog
      title={t.day.manageItemsTitle}
      description={t.day.manageItemsDesc}
      icon={<ListPlus size={22} aria-hidden />}
      closeLabel={t.close}
      trigger={(open) => (
        <button type="button" className="btn btn-secondary btn-sm daily-item-manager-trigger" onClick={open} aria-label={t.day.manageItems}>
          <Pencil size={16} aria-hidden />
          <span className="daily-item-manager-label-full">{t.day.manageItems}</span>
          <span className="daily-item-manager-label-short">{t.day.manageItemsShort}</span>
        </button>
      )}
    >
      {() => <DailyItemManagerForm locale={locale} childId={childId} items={items} onChange={onChange} />}
    </Dialog>
  );
}

function DailyItemManagerForm({ locale, childId, items, onChange }: Props) {
  const t = dictionaries[locale];
  const d = t.day;
  const router = useRouter();
  const [label, setLabel] = useState('');
  const [category, setCategory] = useState<DailyCategory>('skills');
  const [editingItem, setEditingItem] = useState<DailyItem | null>(null);
  const [editingLabel, setEditingLabel] = useState('');
  const [pending, setPending] = useState(false);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const categoryKeys = Object.keys(DAILY_CATEGORIES) as DailyCategory[];

  async function change(input: { action: 'add'; category: DailyCategory; label: string } |
    { action: 'edit'; item: DailyItem; label: string } |
    { action: 'remove' | 'restore'; item: DailyItem }) {
    setPending(true);
    setErrorCode(null);
    const result = await apiRequest<DailyChecklistItemDTO[]>(
      'POST',
      `/api/children/${childId}/daily-logs/items`,
      input,
    );
    setPending(false);
    if (!result.ok) {
      setErrorCode(result.fields?.label ?? result.code);
      return false;
    }
    onChange(result.data);
    router.refresh();
    return true;
  }

  async function addItem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!label.trim()) return;
    const added = await change({ action: 'add', category, label: label.trim() });
    if (added) setLabel('');
  }

  async function saveEdit(item: DailyChecklistItemDTO) {
    const saved = await change({ action: 'edit', item: item.item, label: editingLabel.trim() });
    if (saved) {
      setEditingItem(null);
      setEditingLabel('');
    }
  }

  const error = errorCode === 'ITEM_LIMIT'
    ? d.itemLimit
    : errorCode
      ? t.errors[errorCode as keyof typeof t.errors] ?? t.errors.INTERNAL
      : null;

  return (
    <div className="daily-item-manager">
      {error && <FormAlert>{error}</FormAlert>}

      <form className="daily-item-add-form" onSubmit={addItem}>
        <Field
          label={d.itemName}
          name="label"
          value={label}
          onChange={(event) => setLabel(event.target.value)}
          maxLength={80}
          required
        />
        <SelectField
          label={d.itemCategory}
          placeholder={t.dailyCategories.skills}
          options={categoryKeys.map((key) => ({ value: key, label: t.dailyCategories[key] }))}
          defaultValue={category}
          onChange={(value) => setCategory(value as DailyCategory)}
        />
        <button type="submit" className="btn btn-primary" disabled={pending || !label.trim()}>
          <ListPlus size={16} aria-hidden />
          {d.addItem}
        </button>
      </form>

      {categoryKeys.map((key) => (
        <section key={key} className="daily-item-manager-group">
          <h3>{t.dailyCategories[key]}</h3>
          <ul>
            {items.filter((item) => item.category === key).map((item) => (
              <li key={item.item} className="daily-item-manager-row">
                {editingItem === item.item ? (
                  <>
                    <Field
                      label={d.itemName}
                      value={editingLabel}
                      onChange={(event) => setEditingLabel(event.target.value)}
                      maxLength={80}
                      required
                    />
                    <div className="daily-item-manager-actions">
                      <button
                        type="button"
                        className="icon-btn"
                        aria-label={d.saveItem}
                        onClick={() => void saveEdit(item)}
                        disabled={pending || !editingLabel.trim()}
                      >
                        <Check size={17} aria-hidden />
                      </button>
                      <button
                        type="button"
                        className="icon-btn"
                        aria-label={d.cancelEdit}
                        onClick={() => setEditingItem(null)}
                        disabled={pending}
                      >
                        <X size={17} aria-hidden />
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <span className={item.active ? '' : 'daily-item-manager-hidden'}>
                      {labelOf(item, locale)}
                    </span>
                    <div className="daily-item-manager-actions">
                      <button
                        type="button"
                        className="icon-btn"
                        aria-label={`${d.editItem}: ${labelOf(item, locale)}`}
                        title={d.editItem}
                        onClick={() => {
                          setEditingItem(item.item);
                          setEditingLabel(labelOf(item, locale));
                        }}
                        disabled={pending}
                      >
                        <Pencil size={16} aria-hidden />
                      </button>
                      {item.active ? (
                        <button
                          type="button"
                          className="icon-btn"
                          aria-label={`${d.removeItem}: ${labelOf(item, locale)}`}
                          title={d.removeItem}
                          onClick={() => void change({ action: 'remove', item: item.item })}
                          disabled={pending}
                        >
                          <Trash2 size={16} aria-hidden />
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="icon-btn"
                          aria-label={`${d.restoreItem}: ${labelOf(item, locale)}`}
                          title={d.restoreItem}
                          onClick={() => void change({ action: 'restore', item: item.item })}
                          disabled={pending}
                        >
                          <RotateCcw size={16} aria-hidden />
                        </button>
                      )}
                    </div>
                  </>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
