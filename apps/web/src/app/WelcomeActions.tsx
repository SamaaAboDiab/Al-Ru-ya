'use client';

import Link from 'next/link';
import type { Locale } from '@ruya/shared';
import { dictionaries } from '@/lib/i18n';

export function WelcomeActions({ locale }: { locale: Locale }) {
  const t = dictionaries[locale].welcome;

  return (
    <div className="welcome-actions welcome-actions-in">
      <Link href="/register" prefetch={true} className="btn btn-on-dark">
        {t.createAccount}
      </Link>
      <Link href="/login" prefetch={true} className="btn btn-outline-dark">
        {t.signIn}
      </Link>
    </div>
  );
}
