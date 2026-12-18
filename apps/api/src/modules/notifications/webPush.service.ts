import webpush from 'web-push';
import type { Locale, NotificationType } from '@ruya/shared';
import type { Config } from '../../config';
import { PushSubscriptionModel } from '../../models/PushSubscription';
import { UserModel } from '../../models/User';
import type { Logger } from '../../utils/logger';

type VisitPush = { type: NotificationType };

const TITLES: Record<Locale, Record<NotificationType, string>> = {
  ar: {
    visit_logged: 'زيارة جديدة',
    visit_confirmed: 'تأكيد الزيارة',
    visit_cancelled: 'إلغاء الزيارة',
    visit_reminder: 'تذكير بزيارة',
  },
  en: {
    visit_logged: 'New visit',
    visit_confirmed: 'Visit confirmed',
    visit_cancelled: 'Visit cancelled',
    visit_reminder: 'Visit reminder',
  },
};

function messageFor(locale: Locale, notification: VisitPush) {
  const { type } = notification;
  const messages =
    locale === 'ar'
      ? {
          visit_logged: 'تم تسجيل زيارة جديدة. افتح الرؤية للتفاصيل.',
          visit_confirmed: 'تم تأكيد زيارة. افتح الرؤية للتفاصيل.',
          visit_cancelled: 'تم إلغاء زيارة. افتح الرؤية للتفاصيل.',
          visit_reminder: 'عندك زيارة قريبًا. افتح الرؤية للتفاصيل.',
        }
      : {
          visit_logged: 'A new visit was logged. Open Al-Ru’ya for details.',
          visit_confirmed: 'A visit was confirmed. Open Al-Ru’ya for details.',
          visit_cancelled: 'A visit was cancelled. Open Al-Ru’ya for details.',
          visit_reminder: 'You have a visit coming up. Open Al-Ru’ya for details.',
        };
  return messages[type];
}

function statusCodeOf(error: unknown) {
  if (
    typeof error === 'object' &&
    error !== null &&
    'statusCode' in error &&
    typeof error.statusCode === 'number'
  ) {
    return error.statusCode;
  }
  return undefined;
}

export async function sendVisitPush(
  recipients: string[],
  notification: VisitPush,
  config: Config,
  logger: Logger,
) {
  const publicKey = config.VAPID_PUBLIC_KEY;
  const privateKey = config.VAPID_PRIVATE_KEY;
  const subject = config.VAPID_SUBJECT;
  if (!publicKey || !privateKey || !subject) return;

  const subscriptions = await PushSubscriptionModel.find({ user: { $in: recipients } }).lean();
  if (subscriptions.length === 0) return;
  const users = await UserModel.find({ _id: { $in: subscriptions.map((subscription) => subscription.user) } })
    .select('locale')
    .lean();
  const localeByUser = new Map<string, Locale>();
  for (const user of users) {
    localeByUser.set(String(user._id), user.locale === 'en' ? 'en' : 'ar');
  }

  webpush.setVapidDetails(subject, publicKey, privateKey);
  await Promise.all(
    subscriptions.map(async (subscription) => {
      if (!subscription.keys) {
        await PushSubscriptionModel.deleteOne({ _id: subscription._id });
        logger.warn({}, 'Removed a malformed web push subscription');
        return;
      }
      try {
        const locale = localeByUser.get(String(subscription.user)) ?? 'ar';
        await webpush.sendNotification(
          { endpoint: subscription.endpoint, keys: subscription.keys },
          JSON.stringify({
            title: TITLES[locale][notification.type],
            body: messageFor(locale, notification),
            url: '/notifications',
          }),
        );
      } catch (error) {
        const statusCode = statusCodeOf(error);
        if (statusCode === 404 || statusCode === 410) {
          await PushSubscriptionModel.deleteOne({ _id: subscription._id });
          logger.info({ statusCode }, 'Removed an expired web push subscription');
          return;
        }
        logger.warn({ statusCode }, 'Web push delivery failed');
      }
    }),
  );
}
