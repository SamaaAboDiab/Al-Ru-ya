'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { Locale } from '@ruya/shared';
import { apiRequest, apiPost } from '@/lib/client';
import { Field } from '@/components/Field';
import { FormAlert } from '@/components/FormAlert';
import { dictionaries } from '@/lib/i18n';

const text = {
  ar: {
    title: 'Ø§Ù„Ø£Ù…Ø§Ù† ÙˆØ§Ù„Ø®ØµÙˆØµÙŠØ©',
    signOutAll: 'ØªØ³Ø¬ÙŠÙ„ Ø§Ù„Ø®Ø±ÙˆØ¬ Ù…Ù† ÙƒÙ„ Ø§Ù„Ø£Ø¬Ù‡Ø²Ø©',
    signOutAllHint: 'Ù„Ùˆ Ø´ÙƒÙƒØª Ø¥Ù† Ø­Ø¯ Ø¯Ø®Ù„ Ø¹Ù„Ù‰ Ø­Ø³Ø§Ø¨ÙƒØŒ Ø¯Ù‡ Ø¨ÙŠÙ‚ÙÙ„ ÙƒÙ„ Ø§Ù„Ø¬Ù„Ø³Ø§Øª Ø§Ù„Ù…ÙØªÙˆØ­Ø©.',
    deleteTitle: 'Ø­Ø°Ù Ø§Ù„Ø­Ø³Ø§Ø¨',
    deleteHint:
      'Ù‡ÙŠØªÙ‚ÙÙ„ Ø­Ø³Ø§Ø¨Ùƒ ÙÙˆØ±Ù‹Ø§ ÙˆØªØªÙ…Ø³Ø­ Ø¨ÙŠØ§Ù†Ø§ØªÙƒ Ø§Ù„Ø´Ø®ØµÙŠØ©. Ø³Ø¬Ù„ Ø§Ù„Ø²ÙŠØ§Ø±Ø§Øª Ø¨ÙŠÙØ¶Ù„ Ù…ØªØ§Ø­ Ù„Ù„Ø·Ø±Ù Ø§Ù„ØªØ§Ù†ÙŠ Ø¨Ø§Ø³Ù… Â«Ø­Ø³Ø§Ø¨ Ù…Ø­Ø°ÙˆÙÂ». Ù„Ùˆ Ø¯Ù‡ ÙƒØ§Ù† Ø¢Ø®Ø± ÙˆÙ„ÙŠ Ø£Ù…Ø± Ù„Ù„Ø·ÙÙ„ØŒ Ø¨ÙŠØ§Ù†Ø§Øª Ø§Ù„Ø·ÙÙ„ ÙƒÙ„Ù‡Ø§ Ø¨ØªØªÙ…Ø³Ø­. Ù…ÙÙŠØ´ Ø±Ø¬Ø¹Ø©.',
    deleteButton: 'Ø§Ø­Ø°Ù Ø­Ø³Ø§Ø¨ÙŠ',
    password: 'Ø§ÙƒØªØ¨ ÙƒÙ„Ù…Ø© Ø§Ù„Ù…Ø±ÙˆØ± Ù„Ù„ØªØ£ÙƒÙŠØ¯',
    email: 'Ø§ÙƒØªØ¨ Ø¨Ø±ÙŠØ¯Ùƒ Ø§Ù„Ø¥Ù„ÙƒØªØ±ÙˆÙ†ÙŠ Ù„Ù„ØªØ£ÙƒÙŠØ¯',
    confirm: 'ØªØ£ÙƒÙŠØ¯ Ø§Ù„Ø­Ø°Ù',
    cancel: 'Ø¥Ù„ØºØ§Ø¡',
  },
  en: {
    title: 'Security and privacy',
    signOutAll: 'Sign out on all devices',
    signOutAllHint: 'If you think someone else got into your account, this closes every open session.',
    deleteTitle: 'Delete account',
    deleteHint:
      'Your account closes right away and your personal details are erased. The visit log stays available to the other parent under the name "Deleted account". If you are the last parent of a child, that childâ€™s data is erased too. This cannot be undone.',
    deleteButton: 'Delete my account',
    password: 'Enter your password to confirm',
    email: 'Enter your email to confirm',
    confirm: 'Confirm deletion',
    cancel: 'Cancel',
  },
} as const;

/** Sign out everywhere, and close the account. Parents only: a child's login is managed by their parents. */
export function AccountSecurity({ locale, hasPassword, canDelete }: { locale: Locale; hasPassword: boolean; canDelete: boolean }) {
  const router = useRouter();
  const t = text[locale];
  const errors = dictionaries[locale].errors as Record<string, string>;
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();

  async function signOutAll() {
    setPending(true);
    await apiPost('/api/auth/logout-all');
    router.replace('/login');
    router.refresh();
  }

  async function deleteAccount() {
    setPending(true);
    setError(undefined);
    const result = await apiRequest('DELETE', '/api/account', hasPassword ? { password: value } : { confirmEmail: value });
    if (!result.ok) {
      setPending(false);
      setError(errors[result.code] ?? errors.INTERNAL);
      return;
    }
    router.replace('/login');
    router.refresh();
  }

  return (
    <section className="card">
      <h2 className="section-title">{t.title}</h2>
      <p className="field-hint">{t.signOutAllHint}</p>
      <button type="button" className="btn btn-secondary" onClick={signOutAll} disabled={pending}>
        {t.signOutAll}
      </button>

      {canDelete && (
        <div className="stack" style={{ marginTop: '1.5rem' }}>
          <h3 className="section-title">{t.deleteTitle}</h3>
          <p className="field-hint">{t.deleteHint}</p>
          {!open ? (
            <button type="button" className="btn btn-danger" onClick={() => setOpen(true)}>
              {t.deleteButton}
            </button>
          ) : (
            <form
              className="stack"
              onSubmit={(event) => {
                event.preventDefault();
                void deleteAccount();
              }}
            >
              <Field
                label={hasPassword ? t.password : t.email}
                className="ltr"
                type={hasPassword ? 'password' : 'email'}
                autoComplete={hasPassword ? 'current-password' : 'email'}
                value={value}
                onChange={(event) => setValue(event.target.value)}
                required
              />
              {error && <FormAlert>{error}</FormAlert>}
              <div className="dialog-actions">
                <button type="submit" className="btn btn-danger" disabled={pending || !value}>
                  {t.confirm}
                </button>
                <button type="button" className="btn btn-secondary" onClick={() => setOpen(false)} disabled={pending}>
                  {t.cancel}
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </section>
  );
}
