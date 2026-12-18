'use client';

import { Bell, Download, Smartphone } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { Locale, PushPublicKeyDTO } from '@ruya/shared';
import { apiGet, apiPost, apiRequest } from '@/lib/client';
import { dictionaries } from '@/lib/i18n';

type PushStatus = 'loading' | 'enabled' | 'disabled' | 'unsupported' | 'unavailable';
type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};

function decodeVapidKey(value: string) {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
  const decoded = window.atob(padded);
  const bytes = new Uint8Array(decoded.length);
  for (let index = 0; index < decoded.length; index += 1) bytes[index] = decoded.charCodeAt(index);
  return bytes.buffer;
}

export function PwaSettings({ locale }: { locale: Locale }) {
  const t = dictionaries[locale].pwa;
  const [pushStatus, setPushStatus] = useState<PushStatus>('loading');
  const [subscription, setSubscription] = useState<PushSubscription | null>(null);
  const [pushBusy, setPushBusy] = useState(false);
  const [pushError, setPushError] = useState('');
  const [canInstall, setCanInstall] = useState(false);
  const [installed, setInstalled] = useState(false);
  const [isIos, setIsIos] = useState(false);
  const [installBusy, setInstallBusy] = useState(false);
  const [installError, setInstallError] = useState('');
  const installPrompt = useRef<InstallPromptEvent | null>(null);
  const registration = useRef<ServiceWorkerRegistration | null>(null);
  const publicKey = useRef<string | null>(null);

  useEffect(() => {
    let active = true;
    async function preparePush() {
      if ('serviceWorker' in navigator) {
        try {
          registration.current = await navigator.serviceWorker.register('/sw.js', {
            scope: '/',
            updateViaCache: 'none',
          });
        } catch {
          if (active) {
            setPushStatus('unavailable');
            setPushError(t.setupError);
          }
          return;
        }
      }

      const pushRegistration = registration.current;
      if (!pushRegistration || !('PushManager' in window) || !('Notification' in window)) {
        setPushStatus('unsupported');
        return;
      }

      const keyResponse = await apiGet<PushPublicKeyDTO>('/api/notifications/push/public-key');
      if (!active) return;
      if (!keyResponse.ok) {
        setPushStatus('unavailable');
        setPushError(t.loadError);
        return;
      }
      if (!keyResponse.data.publicKey) {
        setPushStatus('unavailable');
        return;
      }
      publicKey.current = keyResponse.data.publicKey;

      try {
        const existing = await pushRegistration.pushManager.getSubscription();
        if (!active) return;
        if (existing) {
          setSubscription(existing);
          const sync = await apiPost<{ subscribed: boolean }>(
            '/api/notifications/push-subscriptions',
            existing.toJSON(),
          );
          if (!active) return;
          if (!sync.ok) {
            setPushError(t.saveError);
            setPushStatus('disabled');
            return;
          }
          setPushStatus('enabled');
          return;
        }
        setPushStatus('disabled');
      } catch {
        if (active) {
          setPushStatus('unavailable');
          setPushError(t.setupError);
        }
      }
    }

    void preparePush();
    return () => {
      active = false;
    };
  }, [t.loadError, t.saveError, t.setupError]);

  useEffect(() => {
    const standaloneNavigator = window.navigator as Navigator & { standalone?: boolean };
    setInstalled(window.matchMedia('(display-mode: standalone)').matches || Boolean(standaloneNavigator.standalone));
    setIsIos(
      /iPad|iPhone|iPod/.test(window.navigator.userAgent) ||
        (window.navigator.userAgent.includes('Macintosh') && window.navigator.maxTouchPoints > 1),
    );

    const beforeInstall = (event: Event) => {
      const promptEvent = event as InstallPromptEvent;
      if (typeof promptEvent.prompt !== 'function') return;
      event.preventDefault();
      installPrompt.current = promptEvent;
      setCanInstall(true);
    };
    const onInstalled = () => {
      setInstalled(true);
      setCanInstall(false);
      installPrompt.current = null;
    };
    window.addEventListener('beforeinstallprompt', beforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', beforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  async function enablePush() {
    const key = publicKey.current;
    const currentRegistration = registration.current;
    if (!key || !currentRegistration) return;
    setPushBusy(true);
    setPushError('');
    try {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        setPushError(permission === 'denied' ? t.permissionDenied : t.permissionRequired);
        return;
      }
      const nextSubscription =
        (await currentRegistration.pushManager.getSubscription()) ??
        (await currentRegistration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: decodeVapidKey(key),
        }));
      setSubscription(nextSubscription);
      const result = await apiPost<{ subscribed: boolean }>(
        '/api/notifications/push-subscriptions',
        nextSubscription.toJSON(),
      );
      if (!result.ok) {
        setPushError(t.saveError);
        setPushStatus('disabled');
        return;
      }
      setPushStatus('enabled');
    } catch {
      setPushError(t.enableError);
      setPushStatus('disabled');
    } finally {
      setPushBusy(false);
    }
  }

  async function disablePush() {
    if (!subscription) return;
    setPushBusy(true);
    setPushError('');
    try {
      const result = await apiRequest<void>('DELETE', '/api/notifications/push-subscriptions', {
        endpoint: subscription.endpoint,
      });
      if (!result.ok) {
        setPushError(t.saveError);
        return;
      }
      await subscription.unsubscribe();
      setSubscription(null);
      setPushStatus('disabled');
    } catch {
      setPushError(t.disableError);
    } finally {
      setPushBusy(false);
    }
  }

  async function installApp() {
    const prompt = installPrompt.current;
    if (!prompt) return;
    setInstallBusy(true);
    setInstallError('');
    try {
      await prompt.prompt();
      const choice = await prompt.userChoice;
      if (choice.outcome === 'accepted') setInstalled(true);
      installPrompt.current = null;
      setCanInstall(false);
    } catch {
      setInstallError(t.installError);
    } finally {
      setInstallBusy(false);
    }
  }

  const pushStatusText =
    pushStatus === 'loading'
      ? t.checking
      : pushStatus === 'enabled'
        ? t.enabled
        : pushStatus === 'disabled'
          ? Notification.permission === 'denied'
            ? t.permissionDenied
            : t.disabled
          : pushStatus === 'unsupported'
            ? t.unsupported
            : t.unavailable;

  return (
    <div className="pwa-settings">
      <section className="card pwa-card">
        <div className="pwa-heading">
          <Bell size={22} aria-hidden="true" />
          <div>
            <h2 className="section-title">{t.pushTitle}</h2>
            <p className="pwa-description">
              {t.pushDescription}
              {isIos && ` ${t.pushIosHint}`}
            </p>
          </div>
        </div>
        <p className="pwa-status" role="status">{pushStatusText}</p>
        {pushError && <p className="form-error" role="alert">{pushError}</p>}
        {(pushStatus === 'disabled' || pushStatus === 'enabled') && (
          <button
            className={pushStatus === 'enabled' ? 'btn btn-secondary' : 'btn btn-primary'}
            type="button"
            disabled={pushBusy}
            onClick={() => void (pushStatus === 'enabled' ? disablePush() : enablePush())}
          >
            {pushBusy ? t.working : pushStatus === 'enabled' ? t.disable : t.enable}
          </button>
        )}
      </section>

      <section className="card pwa-card">
        <div className="pwa-heading">
          {installed ? <Smartphone size={22} aria-hidden="true" /> : <Download size={22} aria-hidden="true" />}
          <div>
            <h2 className="section-title">{t.installTitle}</h2>
            <p className="pwa-description">{t.installDescription}</p>
          </div>
        </div>
        {installed ? (
          <p className="pwa-status" role="status">{t.installed}</p>
        ) : canInstall ? (
          <button className="btn btn-primary" type="button" disabled={installBusy} onClick={() => void installApp()}>
            {installBusy ? t.working : t.install}
          </button>
        ) : (
          <p className="pwa-install-hint">{isIos ? t.installIosHint : t.installBrowserHint}</p>
        )}
        {installError && <p className="form-error" role="alert">{installError}</p>}
      </section>
    </div>
  );
}
