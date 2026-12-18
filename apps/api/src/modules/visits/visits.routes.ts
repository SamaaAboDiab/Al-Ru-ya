import { Router, type RequestHandler } from 'express';
import { PARENT_ROLES, ROLES, callSessionSchema, cancelVisitSchema, cantVisitSchema, visitHandoffAckSchema, visitHandoffSchema, visitSchema } from '@ruya/shared';
import type { Config } from '../../config';
import type { Logger } from '../../utils/logger';
import { requireAuth, requireRole } from '../../middlewares/auth';
import { validateBody } from '../../middlewares/validate';
import * as controller from './visits.controller';
import type { ChildParams, VisitParams } from './visits.controller';
import { endCallSession, startCallSession } from './callSessions.service';
import { ok } from '../../utils/respond';
import { buildVisitReport } from './report.service';
import { resolveReportLocale } from './report.labels';

/**
 * Mounted under /api/children/:childId/visits. There is no DELETE: the log is permanent (US-13).
 * The visit-parent checks, handoff order, and same-day edit rules live in the service.
 */
export function visitRoutes(config: Config, logger: Logger) {
  const router = Router({ mergeParams: true });
  const childOnly = requireRole(ROLES.CHILD);
  const parentsOnly = requireRole(...PARENT_ROLES);

  const create: RequestHandler<ChildParams> = (req, res, next) => {
    void controller.create(req, res, config, logger).catch(next);
  };
  const cantVisit: RequestHandler<ChildParams> = (req, res, next) => {
    void controller.cantVisit(req, res, config, logger).catch(next);
  };
  const confirm: RequestHandler<VisitParams> = (req, res, next) => {
    void controller.confirm(req, res, config, logger).catch(next);
  };
  const cancel: RequestHandler<VisitParams> = (req, res, next) => {
    void controller.cancel(req, res, config, logger).catch(next);
  };
  const startCall: RequestHandler<VisitParams> = (req, res, next) => {
    void startCallSession(req.user!, req.params.childId, req.params.visitId, req.body.type)
      .then((session) => ok(res, session, 201))
      .catch(next);
  };
  const endCall: RequestHandler<VisitParams & { sessionId: string }> = (req, res, next) => {
    void endCallSession(req.user!, req.params.childId, req.params.visitId, req.params.sessionId)
      .then((session) => ok(res, session))
      .catch(next);
  };

  router.use(requireAuth(config.JWT_SECRET));
  router.get('/', controller.list);
  router.post('/', childOnly, validateBody(visitSchema), create);
  router.post('/cant-visit', parentsOnly, validateBody(cantVisitSchema), cantVisit);
  router.get(
    '/:visitId/call-room',
    requireRole(...PARENT_ROLES, ROLES.CHILD),
    (req: Parameters<RequestHandler<VisitParams>>[0], res, next) => {
      void controller.getCallRoom(req, res, config).catch(next);
    },
  );
  // Before /:visitId so "report.pdf" is not read as a visit id.
  router.get('/report.pdf', (req: Parameters<RequestHandler<ChildParams>>[0], res, next) => {
    const locale = resolveReportLocale(req.query.locale);
    void buildVisitReport(req.user!, req.params.childId, locale)
      .then((pdf) => {
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', 'attachment; filename="visits-report.pdf"');
        res.setHeader('Cache-Control', 'no-store');
        res.send(pdf);
      })
      .catch(next);
  });
  router.get('/:visitId', controller.getOne);
  router.put('/:visitId', childOnly, validateBody(visitSchema), controller.update);
  router.post('/:visitId/handoffs', parentsOnly, validateBody(visitHandoffSchema), controller.recordHandoff);
  router.post(
    '/:visitId/handoffs/ack',
    requireRole(...PARENT_ROLES, ROLES.CHILD),
    validateBody(visitHandoffAckSchema),
    controller.acknowledgeHandoff,
  );
  router.post('/:visitId/confirm', parentsOnly, confirm);
  router.post('/:visitId/cancel', parentsOnly, validateBody(cancelVisitSchema), cancel);
  router.post(
    '/:visitId/call-sessions',
    requireRole(...PARENT_ROLES, ROLES.CHILD),
    validateBody(callSessionSchema),
    startCall,
  );
  router.post(
    '/:visitId/call-sessions/:sessionId/end',
    requireRole(...PARENT_ROLES, ROLES.CHILD),
    endCall,
  );

  return router;
}
