import { Router, type Request } from 'express';
import { nationalIdLookupSchema } from '@ruya/shared';
import type { Config } from '../../config';
import { AdminAccessModel } from '../../models/AdminAccess';
import { requireAdmin, requireAuth } from '../../middlewares/auth';
import { validateBody } from '../../middlewares/validate';
import { ok } from '../../utils/respond';
import { hashNationalId } from '../auth/nationalId';
import * as adminService from './admin.service';
import * as mailService from './mail.service';

const ADMIN_PAGE_SIZE = 24;

const positiveInt = (value: unknown, fallback: number, max: number) => {
  const n = Number.parseInt(typeof value === 'string' ? value : '', 10);
  return Number.isFinite(n) && n >= 1 ? Math.min(n, max) : fallback;
};

/** Every look at family data is written down first; if that fails the request fails too. */
function audit(req: Request, action: 'dashboard' | 'family' | 'search' | 'mail', target?: string) {
  return AdminAccessModel.create({ admin: req.user!.id, action, ...(target ? { target } : {}), ip: req.ip });
}

export function adminRoutes(config: Config) {
  const router = Router();
  router.use(requireAuth(config.JWT_SECRET), requireAdmin(config.ADMIN_USER_IDS));

  router.get('/dashboard', (req, res, next) => {
    const page = positiveInt(req.query.page, 1, 10_000);
    const limit = positiveInt(req.query.limit, ADMIN_PAGE_SIZE, 100);
    void audit(req, 'dashboard')
      .then(() => adminService.getAdminDashboard(new Date(), page, limit))
      .then((dashboard) => ok(res, dashboard))
      .catch(next);
  });
  router.post('/families/search-by-national-id', validateBody(nationalIdLookupSchema), (req, res, next) => {
    // Looking someone up by national ID is also written to the audit log (the ID itself is not).
    void audit(req, 'search')
      .then(() => adminService.searchFamilyIdsByNationalId(hashNationalId(req.body.nationalId, config.NATIONAL_ID_HMAC_SECRET ?? config.JWT_SECRET)))
      .then((familyIds) => ok(res, { familyIds }))
      .catch(next);
  });
  // Outgoing email: settings, a test send, and the messages that failed. Every call is audited.
  router.get('/mail', (req, res, next) => {
    void audit(req, 'mail', 'settings')
      .then(() => mailService.getMailSettings(config))
      .then((settings) => ok(res, settings))
      .catch(next);
  });
  router.put('/mail', validateBody(mailService.mailSettingsInput), (req, res, next) => {
    void audit(req, 'mail', 'save')
      .then(() => mailService.saveMailSettings(config, req.body, req.user!.id))
      .then((settings) => ok(res, settings))
      .catch(next);
  });
  router.post('/mail/test', validateBody(mailService.mailTestInput), (req, res, next) => {
    void audit(req, 'mail', 'test')
      .then(() => mailService.sendTestMail(config, req.body.to))
      .then((result) => ok(res, result))
      .catch(next);
  });
  router.get('/mail/status', (req, res, next) => {
    void audit(req, 'mail', 'status')
      .then(() => mailService.getMailStatus())
      .then((status) => ok(res, status))
      .catch(next);
  });
  router.post('/mail/retry-dead', (req, res, next) => {
    void audit(req, 'mail', 'retry')
      .then(() => mailService.retryDeadMails())
      .then((result) => ok(res, result))
      .catch(next);
  });
  router.get('/families/:familyId', (req, res, next) => {
    void audit(req, 'family', req.params.familyId)
      .then(() => adminService.getAdminFamilyFile(req.params.familyId))
      .then((family) => ok(res, family))
      .catch(next);
  });

  return router;
}
