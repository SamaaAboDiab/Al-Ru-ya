import { notFound, redirect } from 'next/navigation';
import { ROLES } from '@ruya/shared';
import { Forbidden } from '@/components/Forbidden';
import { VideoCallSession } from '@/components/visits/VideoCallSession';
import { homeFor } from '@/lib/routes';
import { getCurrentUser, getLocale, getVideoCallRoom, getVisit } from '@/lib/server';

export default async function ChildVideoCallPage({
  params,
  searchParams,
}: {
  params: Promise<{ visitId: string }>;
  searchParams: Promise<{ type?: string }>;
}) {
  const [{ visitId }, query] = await Promise.all([params, searchParams]);
  const [user, locale] = await Promise.all([getCurrentUser(), getLocale()]);
  if (!user) redirect('/login');
  if (user.role !== ROLES.CHILD || !user.childId) return <Forbidden locale={locale} homeHref={homeFor(user.role)} />;

  const visit = await getVisit(user.childId, visitId);
  if (!visit) notFound();
  if (visit.mode !== 'video' || visit.status === 'cancelled') redirect(`/child/visits/${visit.id}`);
  const callRoom = await getVideoCallRoom(user.childId, visit.id);
  if (!callRoom) notFound();

  return (
    <VideoCallSession
      locale={locale}
      visit={visit}
      childId={user.childId}
      roomName={callRoom.roomName}
      displayName={user.name}
      backHref={`/child/visits/${visit.id}`}
      callType={query.type === 'audio' ? 'audio' : 'video'}
    />
  );
}
