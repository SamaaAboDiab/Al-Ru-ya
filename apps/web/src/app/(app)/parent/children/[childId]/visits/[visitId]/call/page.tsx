import { notFound, redirect } from 'next/navigation';
import { ROLES } from '@ruya/shared';
import { Forbidden } from '@/components/Forbidden';
import { VideoCallSession } from '@/components/visits/VideoCallSession';
import { homeFor } from '@/lib/routes';
import { getChild, getCurrentUser, getLocale, getVideoCallRoom, getVisit } from '@/lib/server';

type Props = { params: Promise<{ childId: string; visitId: string }> };

export default async function ParentVideoCallPage({ params, searchParams }: Props & { searchParams: Promise<{ type?: string }> }) {
  const [{ childId, visitId }, query] = await Promise.all([params, searchParams]);
  const [user, locale] = await Promise.all([getCurrentUser(), getLocale()]);
  if (!user) redirect('/login');
  if (user.role === ROLES.CHILD) return <Forbidden locale={locale} homeHref={homeFor(user.role)} />;

  const [child, visit] = await Promise.all([getChild(childId), getVisit(childId, visitId)]);
  if (!child || !visit) notFound();
  if (visit.parent.id !== user.id) return <Forbidden locale={locale} homeHref={homeFor(user.role)} />;
  if (visit.mode !== 'video' || visit.status === 'cancelled') {
    redirect(`/parent/children/${childId}/visits/${visit.id}`);
  }
  const callRoom = await getVideoCallRoom(childId, visit.id);
  if (!callRoom) notFound();

  return (
    <VideoCallSession
      locale={locale}
      visit={visit}
      childId={childId}
      roomName={callRoom.roomName}
      displayName={user.name}
      backHref={`/parent/children/${childId}/visits/${visit.id}`}
      callType={query.type === 'audio' ? 'audio' : 'video'}
    />
  );
}
