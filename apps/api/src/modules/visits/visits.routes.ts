import { Router, type RequestHandler } from 'express';
import { PARENT_ROLES, ROLES, cancelVisitSchema, cantVisitSchema, visitHandoffSchema, visitSchema } from '@ruya/shared';
import type { Config } from '../../config';
import type { Logger } from '../../utils/logger';
import { requireAuth, requireRole } from '../../middlewares/auth';
import { validateBody } from '../../middlewares/validate';
import * as controller from './visits.controller';
import type { ChildParams, VisitParams } from './visits.controller';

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

  router.use(requireAuth(config.JWT_SECRET));
  router.get('/', controller.list);
  router.post('/', childOnly, validateBody(visitSchema), create);
  router.post('/cant-visit', parentsOnly, validateBody(cantVisitSchema), cantVisit);
  router.get('/:visitId/call-room', requireRole(...PARENT_ROLES, ROLES.CHILD), controller.getCallRoom);
  router.get('/:visitId', controller.getOne);
  router.put('/:visitId', childOnly, validateBody(visitSchema), controller.update);
  router.post('/:visitId/handoffs', parentsOnly, validateBody(visitHandoffSchema), controller.recordHandoff);
  router.post('/:visitId/confirm', parentsOnly, confirm);
  router.post('/:visitId/cancel', parentsOnly, validateBody(cancelVisitSchema), cancel);

  return router;
}
