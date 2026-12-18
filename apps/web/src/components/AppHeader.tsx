import { Bell, Phone, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import { ROLES, type Locale, type UserDTO } from '@ruya/shared';
import { dictionaries, formatNumber } from '@/lib/i18n';
import { getChild, getNotifications } from '@/lib/server';
import { Avatar } from './Avatar';
import { ChildNav } from './ChildNav';
import { LanguageSwitcher } from './LanguageSwitcher';
import { LogoMark } from './Logo';
import { ThemeSwitcher } from './ThemeSwitcher';

export function BrandLink({ locale }: { locale: Locale }) {
  const t = dictionaries[locale];
  return (
    <Link href="/" prefetch={true} className="brand">
      <LogoMark size={44} />
      <span className="brand-text">
        <span className="brand-name">{t.appName}</span>
        <span className="brand-sub">{t.appSubtitle}</span>
      </span>
    </Link>
  );
}

/** Header for signed-in pages, with the notification bell (US-12). */
export async function AppHeader({ locale, user }: { locale: Locale; user: UserDTO }) {
  const t = dictionaries[locale];
  const isChild = user.role === ROLES.CHILD;
  const [notificationList, child] = await Promise.all([
    getNotifications(),
    isChild && user.childId ? getChild(user.childId) : Promise.resolve(null),
  ]);
  const unread = notificationList?.unread ?? 0;
  const bellLabel = unread > 0 ? `${t.notifications.open}: ${t.notifications.unread(unread)}` : t.notifications.open;

  const roleLabel = isChild ? t.parent.childLabel(child?.gender) : t.nav.parent;

  return (
    <>
      <header className="app-header">
        <div className="app-header-inner">
          <BrandLink locale={locale} />
          {isChild && <ChildNav locale={locale} variant="inline" />}
          <ThemeSwitcher locale={locale} />
          <LanguageSwitcher locale={locale} />
          <Link
            href="/calls"
            prefetch={true}
            className="icon-btn call-shortcut"
            aria-label={t.visits.videoCallsTitle}
            title={t.visits.videoCallsTitle}
          >
            <Phone size={20} aria-hidden />
          </Link>
          {user.isAdmin && (
            <Link
              href="/admin"
              prefetch={true}
              className="icon-btn admin-shortcut"
              aria-label={t.nav.admin}
              title={t.nav.admin}
            >
              <ShieldCheck size={20} aria-hidden />
            </Link>
          )}
          <Link href="/notifications" prefetch={true} className="icon-btn bell" aria-label={bellLabel} title={bellLabel}>
            <Bell size={20} aria-hidden />
            {unread > 0 && (
              <span className="bell-badge" aria-hidden>
                {unread > 9 ? '+9' : formatNumber(unread, locale)}
              </span>
            )}
          </Link>
          <Link href="/account" prefetch={true} className="user-chip" aria-label={t.account.open} title={t.account.open}>
            <Avatar name={user.name} id={user.id} photo={user.photoUrl} />
            <span className="user-chip-name">
              <bdi>{user.name}</bdi>
              <small>{roleLabel}</small>
            </span>
          </Link>
        </div>
      </header>
      {isChild && <ChildNav locale={locale} variant="bar" />}
    </>
  );
}
