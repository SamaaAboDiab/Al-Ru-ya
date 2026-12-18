'use client';

import type { Locale } from '@ruya/shared';
import { THEMES, THEME_STORAGE_KEY, dictionaries, type ThemeName } from '@/lib/i18n';

/** Three colour dots (default, sky blue, rose pink); the choice is remembered on this device. */
export function ThemeSwitcher({ locale }: { locale: Locale; variant?: 'on-dark' }) {
  const t = dictionaries[locale];

  function pick(theme: ThemeName) {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Private mode: the colour still changes for this visit.
    }
  }

  // The selected dot is styled from <html data-theme> in CSS, so server and client markup agree.
  return (
    <div className="theme-picker" role="group" aria-label={t.switchThemeLabel}>
      {THEMES.map((theme) => (
        <button
          key={theme}
          type="button"
          className="theme-dot"
          data-theme-option={theme}
          onClick={() => pick(theme)}
          aria-label={t.themeNames[theme]}
          title={t.themeNames[theme]}
        />
      ))}
    </div>
  );
}
