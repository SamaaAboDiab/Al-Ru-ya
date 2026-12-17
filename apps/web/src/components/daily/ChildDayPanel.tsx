'use client';

import { Lock } from 'lucide-react';
import { useState } from 'react';
import { type DailyLogDTO, type Locale } from '@ruya/shared';
import { FormAlert } from '@/components/FormAlert';
import { dictionaries } from '@/lib/i18n';
import { DailyChecklist } from './DailyChecklist';
import { DailyItemManager } from './DailyItemManager';
import { DayNav } from './DayNav';

type Props = {
  locale: Locale;
  childId: string;
  date: string;
  today: string;
  log: DailyLogDTO;
};

export function ChildDayPanel({ locale, childId, date, today, log }: Props) {
  const [items, setItems] = useState(log.items);

  return (
    <>
      <section className="day-overview card">
        <div className="day-overview-controls">
          <DayNav locale={locale} basePath="/child/day" date={date} today={today} />
          {log.editable && (
            <DailyItemManager locale={locale} childId={childId} items={items} onChange={setItems} />
          )}
        </div>
      </section>

      <section className="day-checklist-card card">
        {!log.editable && (
          <FormAlert tone="warning">
            <span className="inline-icon">
              <Lock size={14} aria-hidden /> {dictionaries[locale].day.locked}
            </span>
          </FormAlert>
        )}
        <DailyChecklist
          key={date}
          locale={locale}
          childId={childId}
          log={log}
          itemDefinitions={items}
          onItemDefinitionsChange={setItems}
        />
      </section>
    </>
  );
}
