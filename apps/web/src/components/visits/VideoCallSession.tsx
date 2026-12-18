import type { CallRoomDTO, Locale, VisitDTO } from '@ruya/shared';
import { BackButton } from '@/components/BackButton';
import { dictionaries, formatDayLong, formatTime } from '@/lib/i18n';
import { JitsiRoom } from './JitsiRoom';

export function VideoCallSession({
  locale,
  visit,
  childId,
  room,
  displayName,
  backHref,
  callType,
}: {
  locale: Locale;
  visit: VisitDTO;
  childId: string;
  room: CallRoomDTO;
  displayName: string;
  backHref: string;
  callType: 'audio' | 'video';
}) {
  const t = dictionaries[locale];
  return (
    <main id="main" className="page video-call-page">
      <div className="page-head">
        <BackButton href={backHref} label={t.visits.details} />
        <div>
          <h1 className="page-title">{callType === 'audio' ? t.visits.audioCall : t.visits.videoCallTitle}</h1>
          <p className="page-subtitle">
            {formatDayLong(visit.date, locale)} Â· {formatTime(visit.startTime, locale)}
          </p>
        </div>
      </div>
      <p className="video-call-notice">{callType === 'audio' ? t.visits.audioCallNotice : t.visits.videoCallNotice}</p>
      <JitsiRoom
        locale={locale}
        room={room}
        displayName={displayName}
        callType={callType}
        childId={childId}
        visitId={visit.id}
      />
    </main>
  );
}
