import { timingSafeEqual } from 'node:crypto';
import { Router, type Request } from 'express';
import { isValidObjectId } from 'mongoose';
import { z } from 'zod';
import type { Config } from '../../config';
import { CallSessionModel } from '../../models/CallSession';
import { UserModel } from '../../models/User';
import { VisitModel } from '../../models/Visit';
import { AppError } from '../../utils/AppError';
import type { Logger } from '../../utils/logger';

const eventSchema = z.object({
  eventType: z.string(),
  sessionId: z.string().optional(),
  timestamp: z.coerce.number().optional(),
  fqn: z.string().optional(),
  data: z
    .object({ id: z.string().optional(), participantJid: z.string().optional() })
    .loose()
    .optional(),
});

function sameSecret(given: string, expected: string) {
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

function presented(req: Request) {
  const header = req.header('authorization');
  if (header?.toLowerCase().startsWith('bearer ')) return header.slice(7).trim();
  return typeof req.query.token === 'string' ? req.query.token : '';
}

/**
 * Records who joined and left a video room from the provider's own events, so the call log
 * does not depend on the browser staying open. The provider's payload is read defensively:
 * anything we cannot match to a visit or a person is ignored, never guessed.
 */
export async function recordCallEvent(raw: unknown, appId: string | undefined) {
  const parsed = eventSchema.safeParse(raw);
  if (!parsed.success) return 'ignored';
  const event = parsed.data;
  const joined = event.eventType === 'PARTICIPANT_JOINED';
  const left = event.eventType === 'PARTICIPANT_LEFT';
  if (!joined && !left) return 'ignored';

  const [fqnApp, ...rest] = (event.fqn ?? '').split('/');
  const roomName = rest.join('/');
  if (!roomName || (appId && fqnApp !== appId)) return 'ignored';

  const userId = event.data?.id;
  const externalId = `${event.sessionId ?? ''}:${event.data?.participantJid ?? userId ?? ''}`;
  if (!userId || !isValidObjectId(userId) || externalId.length < 3) return 'ignored';

  const at = new Date(event.timestamp && event.timestamp > 0 ? event.timestamp : Date.now());

  if (left) {
    await CallSessionModel.updateOne({ externalId, endedAt: { $exists: false } }, { $set: { endedAt: at } });
    return 'left';
  }

  const visit = await VisitModel.findOne({ callRoom: roomName }).select('child parent').lean();
  if (!visit) return 'ignored';
  const person = await UserModel.findById(userId).select('name role').lean();
  if (!person) return 'ignored';
  await CallSessionModel.updateOne(
    { externalId },
    {
      $setOnInsert: {
        visit: visit._id,
        child: visit.child,
        user: person._id,
        participantName: person.name,
        participantRole: person.role,
        type: 'video',
        startedAt: at,
        source: 'server',
        externalId,
      },
    },
    { upsert: true },
  );
  return 'joined';
}

export function callWebhookRoutes(config: Config, logger: Logger) {
  const router = Router();
  router.post('/jaas', (req, res, next) => {
    const secret = config.JAAS_WEBHOOK_SECRET;
    if (!secret || !sameSecret(presented(req), secret)) return next(AppError.unauthenticated());
    recordCallEvent(req.body, config.JAAS_APP_ID)
      .then((result) => res.json({ success: true, data: { result } }))
      .catch((err: unknown) => {
        logger.error({ err }, 'Call webhook failed');
        next(err);
      });
  });
  return router;
}
