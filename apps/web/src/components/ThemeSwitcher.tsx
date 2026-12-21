'use client';

import { Palette } from 'lucide-react';
import { useState } from 'react';
import type { Locale } from '@ruya/shared';
import { THEMES, THEME_STORAGE_KEY, dictionaries, type ThemeName } from '@/lib/i18n';

/** Opens the available accent colours from one compact palette button. */
export function ThemeSwitcher({ locale }: { locale: Locale; variant?: 'on-dark' }) {
  const t = dictionaries[locale];
  const [open, setOpen] = useState(false);

  function pick(theme: ThemeName) {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // The colour still changes for this visit when storage is unavailable.
    }
    setOpen(false);
  }

  return (
    <div className="theme-picker">
      <button
        type="button"
        className="icon-btn language-switcher theme-switcher"
        onClick={() => setOpen((value) => !value)}
        aria-label={t.switchThemeLabel}
        aria-haspopup="true"
        aria-expanded={open}
        title={t.switchThemeLabel}
      >
        <Palette size={19} strokeWidth={1.7} aria-hidden />
      </button>
      {open && (
        <div className="theme-picker-menu" role="group" aria-label={t.switchThemeLabel}>
          {THEMES.map((theme) => (
            <button
              key={theme}
              type="button"
              className="theme-picker-option"
              data-theme-option={theme}
              onClick={() => pick(theme)}
              aria-label={t.themeNames[theme]}
              aria-pressed={(document.documentElement.dataset.theme || 'navy') === theme}
              title={t.themeNames[theme]}
            />
          ))}
        </div>
      )}
    </div>
  );
}
