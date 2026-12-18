import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AuthShell } from '@/components/AuthShell';
import { getCurrentUser, getLocale } from '@/lib/server';
import { dictionaries } from '@/lib/i18n';
import { LoginForm } from '@/app/login/LoginForm';

export default async function AdminLoginPage() {
  const [user, locale] = await Promise.all([getCurrentUser(), getLocale()]);
  if (user?.isAdmin) redirect('/admin');

  const t = dictionaries[locale];
  return (
    <AuthShell locale={locale}>
      <div>
        <h1 className="auth-title">{t.admin.loginTitle}</h1>
        <p className="auth-subtitle">{t.admin.loginSubtitle}</p>
      </div>
      <LoginForm locale={locale} adminOnly />
      <p className="auth-footer">
        <Link href="/login">{t.admin.regularLogin}</Link>
      </p>
    </AuthShell>
  );
}
