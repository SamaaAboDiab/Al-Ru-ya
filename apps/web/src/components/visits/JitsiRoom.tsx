'use client';

import { useEffect, useRef, useState } from 'react';
import type { Locale } from '@ruya/shared';
import { dictionaries } from '@/lib/i18n';

type JitsiOptions = {
  roomName: string;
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

export function JitsiRoom({ locale, roomName, displayName, callType }: {
  locale: Locale;
  roomName: string;
  displayName: string;
  callType: 'audio' | 'video';
}) {
  const t = dictionaries[locale].visits;
  const container = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  useEffect(() => {
    const node = container.current;
    if (!node) return;

    let disposed = false;
    let api: JitsiApi | null = null;
    const loadTimeout = window.setTimeout(() => {
      if (!disposed) setStatus('error');
    }, 15000);
    let script = document.querySelector<HTMLScriptElement>('script[data-ruya-jitsi]');
    const onLoad = () => {
      if (disposed) return;
      if (!window.JitsiMeetExternalAPI) {
        setStatus('error');
        return;
      }
      window.clearTimeout(loadTimeout);
      node.replaceChildren();
      api = new window.JitsiMeetExternalAPI('meet.jit.si', {
        roomName,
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
      api.addListener('videoConferenceJoined', () => setStatus('ready'));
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
        script.src = 'https://meet.jit.si/external_api.js';
        script.async = true;
        script.dataset.ruyaJitsi = 'true';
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
      api?.dispose();
      node.replaceChildren();
    };
  }, [callType, displayName, locale, roomName]);

  return (
    <section className="video-call-frame" aria-label={t.videoCallTitle}>
      <div className="video-call-embed" ref={container} />
      {status !== 'ready' && (
        <div className="video-call-overlay" role={status === 'error' ? 'alert' : 'status'}>
          <p>{status === 'error' ? t.videoCallError : t.videoCallLoading}</p>
        </div>
      )}
    </section>
  );
}
