'use client';

import { Globe } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import type { Locale } from '@ruya/shared';
import { LOCALE_COOKIE, dictionaries } from '@/lib/i18n';

/** Icon button that flips between Arabic and English. */
export function LanguageSwitcher({ locale, variant }: { locale: Locale; variant?: 'on-dark' }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const next: Locale = locale === 'ar' ? 'en' : 'ar';
  const currentLanguageMark = locale === 'ar' ? 'ع' : 'EN';
  const label = dictionaries[locale].switchLanguageLabel;

  function switchLanguage() {
    document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
    startTransition(() => router.refresh());
  }

  return (
    <button
      type="button"
      className={`icon-btn language-switcher${variant === 'on-dark' ? ' language-switcher-dark' : ''}`}
      onClick={switchLanguage}
      disabled={pending}
      aria-label={label}
      title={label}
      lang={next}
    >
      <span className="language-switcher-icon" aria-hidden>
        <Globe size={18} strokeWidth={1.7} />
      </span>
      <span className="language-switcher-code" aria-hidden>{currentLanguageMark}</span>
    </button>
  );
}
