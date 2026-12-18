import { redirect } from 'next/navigation';
import { ROLES } from '@ruya/shared';
import { BackButton } from '@/components/BackButton';
import { LanguageChoice } from '@/components/account/LanguageChoice';
import { PwaSettings } from '@/components/account/PwaSettings';
import { PhoneSetting } from '@/components/account/PhoneSetting';
import { NationalIdSetting } from '@/components/account/NationalIdSetting';
import { ProfilePhoto } from '@/components/account/ProfilePhoto';
import { AccountSecurity } from '@/components/account/AccountSecurity';
import { dictionaries } from '@/lib/i18n';
import { getAuthMethods, getChild, getCurrentUser, getLocale } from '@/lib/server';

export default async function SettingsPage() {
  const [user, methods] = await Promise.all([getCurrentUser(), getAuthMethods()]);
  if (!user) redirect('/login');

  const locale = await getLocale();
  const t = dictionaries[locale];
  const a = t.account;
  const childProfile = user.role === ROLES.CHILD && user.childId ? await getChild(user.childId) : null;

  return (
    <>
      <main id="main" className="page page-narrow">
        <div className="page-head">
          <BackButton href="/account" label={a.title} />
          <div>
            <h1 className="page-title">{a.settings}</h1>
            <p className="page-subtitle">{a.settingsSubtitle}</p>
          </div>
        </div>

        <div className="stack">
          <ProfilePhoto locale={locale} user={user} />
          {(methods?.phone || user.phone) && <PhoneSetting locale={locale} phone={user.phone} />}
          {user.role !== ROLES.CHILD && <NationalIdSetting locale={locale} hasNationalId={user.hasNationalId} />}

          <section className="card">
            <LanguageChoice locale={locale} />
          </section>

          <PwaSettings locale={locale} />

          <AccountSecurity locale={locale} hasPassword={Boolean(user.hasPassword)} canDelete={user.role !== ROLES.CHILD} />

          <section className="card">
            <h2 className="section-title">{a.details}</h2>
            <dl className="details-list">
              <div>
                <dt>{a.name}</dt>
                <dd>
                  <bdi>{user.name}</bdi>
                </dd>
              </div>
              <div>
                <dt>{a.email}</dt>
                <dd className="ltr">{user.email}</dd>
              </div>
              <div>
                <dt>{a.role}</dt>
                <dd>{user.role === ROLES.CHILD ? t.parent.childLabel(childProfile?.gender) : t.fields[user.role as 'mother' | 'father']}</dd>
              </div>
            </dl>
          </section>
        </div>
      </main>
    </>
  );
}
