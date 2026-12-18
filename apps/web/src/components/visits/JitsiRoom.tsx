'use client';

import { useEffect, useRef, useState } from 'react';
import type { CallRoomDTO, Locale } from '@ruya/shared';
import { dictionaries } from '@/lib/i18n';
import { apiPost, apiPostKeepalive } from '@/lib/client';

type JitsiOptions = {
  roomName: string;
  jwt?: string;
  width: string;
  height: string;
  parentNode: HTMLElement;
  lang: string;
  userInfo: { displayName: string };
  configOverwrite: {
    prejoinConfig: { enabled: boolean };
    startWithAudioMuted: boolean;
    startWithVideoMuted: boolean;
    startAudioOnly: boolean;
  };
  interfaceConfigOverwrite: {
    SHOW_CHROME_EXTENSION_BANNER: boolean;
  };
  onload: () => void;
};

type JitsiApi = {
  addListener: (event: string, listener: () => void) => void;
  dispose: () => void;
};

declare global {
  interface Window {
    JitsiMeetExternalAPI?: new (domain: string, options: JitsiOptions) => JitsiApi;
  }
}

export function JitsiRoom({ locale, room, displayName, callType, childId, visitId }: {
  locale: Locale;
  room: CallRoomDTO;
  displayName: string;
  callType: 'audio' | 'video';
  childId: string;
  visitId: string;
}) {
  const t = dictionaries[locale].visits;
  const container = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [callLogError, setCallLogError] = useState(false);

  useEffect(() => {
    const node = container.current;
    if (!node) return;

    let disposed = false;
    let api: JitsiApi | null = null;
    let sessionId: string | undefined;
    let startRequest: Promise<void> | undefined;
    let endRequested = false;
    let endSent = false;
    const sessionsPath = `/api/children/${encodeURIComponent(childId)}/visits/${encodeURIComponent(visitId)}/call-sessions`;
    // With the provider's webhook the server keeps the call log; the browser must not add a second, forgeable one.
    const logInBrowser = !room.serverLogged;
    const endSession = () => {
      if (!logInBrowser) return;
      endRequested = true;
      if (!sessionId || endSent) return;
      endSent = true;
      void apiPostKeepalive(`${sessionsPath}/${encodeURIComponent(sessionId)}/end`).then((result) => {
        if (result.ok || disposed) return;
        setCallLogError(true);
      });
    };
    const startSession = () => {
      if (!logInBrowser) return;
      if (endSent) {
        sessionId = undefined;
        startRequest = undefined;
        endRequested = false;
        endSent = false;
      }
      if (startRequest) return;
      startRequest = apiPost<{ id: string }>(sessionsPath, { type: callType }).then((result) => {
        if (!result.ok) {
          startRequest = undefined;
          if (!disposed) setCallLogError(true);
          return;
        }
        sessionId = result.data.id;
        if (endRequested) endSession();
      });
    };
    const loadTimeout = window.setTimeout(() => {
      if (!disposed) setStatus('error');
    }, 15000);
    let script = Array.from(document.querySelectorAll<HTMLScriptElement>('script[data-ruya-jitsi]')).find(
      (candidate) => candidate.dataset.ruyaJitsi === room.scriptSrc,
    ) ?? null;
    const onLoad = () => {
      if (disposed) return;
      if (!window.JitsiMeetExternalAPI) {
        setStatus('error');
        return;
      }
      window.clearTimeout(loadTimeout);
      node.replaceChildren();
      api = new window.JitsiMeetExternalAPI(room.domain, {
        roomName: room.roomName,
        ...(room.jwt ? { jwt: room.jwt } : {}),
        width: '100%',
        height: '100%',
        parentNode: node,
        lang: locale === 'ar' ? 'ar' : 'en',
        userInfo: { displayName },
        configOverwrite: {
          prejoinConfig: { enabled: true },
          startWithAudioMuted: true,
          startWithVideoMuted: true,
          startAudioOnly: callType === 'audio',
        },
        interfaceConfigOverwrite: {
          SHOW_CHROME_EXTENSION_BANNER: false,
        },
        onload: () => setStatus('ready'),
      });
      api.addListener('videoConferenceJoined', () => {
        setStatus('ready');
        startSession();
      });
      api.addListener('videoConferenceLeft', endSession);
    };
    const onError = () => {
      window.clearTimeout(loadTimeout);
      if (!disposed) setStatus('error');
    };

    if (window.JitsiMeetExternalAPI) {
      onLoad();
    } else {
      let created = false;
      if (!script) {
        script = document.createElement('script');
        script.src = room.scriptSrc;
        script.async = true;
        script.dataset.ruyaJitsi = room.scriptSrc;
        created = true;
      }
      script.addEventListener('load', onLoad);
      script.addEventListener('error', onError);
      if (created) document.head.appendChild(script);
    }

    return () => {
      disposed = true;
      window.clearTimeout(loadTimeout);
      script?.removeEventListener('load', onLoad);
      script?.removeEventListener('error', onError);
      endSession();
      api?.dispose();
      node.replaceChildren();
    };
  }, [callType, childId, displayName, locale, room, visitId]);

  return (
    <section className="video-call-frame" aria-label={t.videoCallTitle}>
      <div className="video-call-embed" ref={container} />
      {status !== 'ready' && (
        <div className="video-call-overlay" role={status === 'error' ? 'alert' : 'status'}>
          <p>{status === 'error' ? t.videoCallError : t.videoCallLoading}</p>
        </div>
      )}
      {callLogError && <p className="video-call-log-error" role="status">{t.callLogError}</p>}
    </section>
  );
}
