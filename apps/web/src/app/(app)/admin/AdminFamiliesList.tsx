'use client';

import Link from 'next/link';
import { ArrowUpLeft, Users } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { AdminFamilySummaryDTO, Locale } from '@ruya/shared';
import { toLatinDigits } from '@ruya/shared';
import { Field } from '@/components/Field';
import { apiPost } from '@/lib/client';
import { dictionaries, formatDate, formatNumber } from '@/lib/i18n';

type Props = { families: AdminFamilySummaryDTO[]; locale: Locale };
type NationalIdSearch = { query: string; status: 'loading' | 'done' | 'error'; familyIds: string[] };

export function AdminFamiliesList({ families, locale }: Props) {
  const t = dictionaries[locale];
  const [query, setQuery] = useState('');
  const digits = toLatinDigits(query).replace(/[\s-]/g, '');
  const searchingById = query.trim() !== '' && /^[\d٠-٩۰-۹\s-]+$/.test(query.trim());
  const [nationalIdSearch, setNationalIdSearch] = useState<NationalIdSearch | null>(null);

  useEffect(() => {
    if (!searchingById || digits.length !== 14) return;

    let active = true;
    const timer = setTimeout(() => {
      setNationalIdSearch({ query: digits, status: 'loading', familyIds: [] });
      void apiPost<{ familyIds: string[] }>('/api/admin/families/search-by-national-id', { nationalId: digits })
        .then((result) => {
          if (!active) return;
          setNationalIdSearch({
            query: digits,
            status: result.ok ? 'done' : 'error',
            familyIds: result.ok ? result.data.familyIds : [],
          });
        });
    }, 250);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [digits, searchingById]);

  const visibleFamilies = useMemo(() => {
    if (!query.trim()) return families;
    if (searchingById) {
      if (digits.length !== 14 || nationalIdSearch?.query !== digits || nationalIdSearch.status !== 'done') return [];
      const familyIds = new Set(nationalIdSearch.familyIds);
      return families.filter((family) => familyIds.has(family.id));
    }

    const term = query.trim().toLocaleLowerCase(locale);
    return families.filter((family) =>
      [...family.parents.map((parent) => parent.name), ...family.children.map((child) => child.name)]
        .some((name) => name.toLocaleLowerCase(locale).includes(term)),
    );
  }, [digits, families, locale, nationalIdSearch, query, searchingById]);

  const currentIdSearch = nationalIdSearch?.query === digits ? nationalIdSearch : null;

  return (
    <>
      <div className="admin-family-search">
        <Field
          label={t.admin.searchLabel}
          name="familySearch"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t.admin.searchPlaceholder}
          autoComplete="off"
        />
        {searchingById && digits.length !== 14 && (
          <p className="field-hint">{t.admin.searchNationalIdHint}</p>
        )}
      </div>
      {searchingById && currentIdSearch?.status === 'loading' && (
        <p className="admin-search-status" role="status">{t.admin.searchLoading}</p>
      )}
      {searchingById && currentIdSearch?.status === 'error' && (
        <p className="admin-data-error" role="alert">{t.admin.searchError}</p>
      )}
      {visibleFamilies.length === 0 ? (
        query.trim() ? (
          !searchingById || (digits.length === 14 && currentIdSearch?.status === 'done') ? (
            <section className="card admin-empty" role="status">{t.admin.searchNoResults}</section>
          ) : null
        ) : (
          <section className="card admin-empty">{t.admin.noFamilies}</section>
        )
      ) : (
        <ul className="admin-family-grid">
          {visibleFamilies.map((family) => (
            <li className="card admin-family-card" key={family.id}>
              <div className="admin-family-card-head">
                <div>
                  <h3>{family.parents.map((parent) => parent.name).join(locale === 'ar' ? ' و' : ' & ') || t.admin.fileTitle}</h3>
                  <p>{t.admin.memberAccounts(formatNumber(family.registeredAccounts, locale), formatNumber(family.totalMembers, locale))}</p>
                </div>
                <span className="admin-family-icon"><Users size={20} aria-hidden /></span>
              </div>
              <div className="admin-family-meta">
                <span>{t.admin.childrenLabel}: {family.children.map((child) => child.name).join(locale === 'ar' ? '، ' : ', ')}</span>
                <span>{t.visits.open}: {formatNumber(family.visits, locale)}</span>
                <span>{t.admin.metrics.calls}: {formatNumber(family.calls, locale)}</span>
                {family.pendingInvitations > 0 && (
                  <span className="chip chip-warning">
                    {t.admin.pendingInvitations(formatNumber(family.pendingInvitations, locale))}
                  </span>
                )}
                {family.latestVisitAt && (
                  <span>{t.admin.latestVisit}: {formatDate(family.latestVisitAt.slice(0, 10), locale)}</span>
                )}
              </div>
              <Link href={`/admin/families/${encodeURIComponent(family.id)}`} className="btn btn-secondary admin-family-link">
                {t.admin.openFile}
                <ArrowUpLeft size={17} aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
