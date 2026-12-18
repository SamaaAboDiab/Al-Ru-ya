import { Router } from 'express';
import { nationalIdSchema } from '@ruya/shared';
import type { Config } from '../../config';
import { requireAdmin, requireAuth } from '../../middlewares/auth';
import { validateBody } from '../../middlewares/validate';
import { ok } from '../../utils/respond';
import { hashNationalId } from '../auth/nationalId';
import * as adminService from './admin.service';

export function adminRoutes(config: Config) {
  const router = Router();
  router.use(requireAuth(config.JWT_SECRET), requireAdmin(config.ADMIN_USER_IDS));

  router.get('/dashboard', (_req, res, next) => {
    void adminService.getAdminDashboard()
      .then((dashboard) => ok(res, dashboard))
      .catch(next);
  });
  router.post('/families/search-by-national-id', validateBody(nationalIdSchema), (req, res, next) => {
    void adminService.searchFamilyIdsByNationalId(
      hashNationalId(req.body.nationalId, config.NATIONAL_ID_HMAC_SECRET ?? config.JWT_SECRET),
    )
      .then((familyIds) => ok(res, { familyIds }))
      .catch(next);
  });
  router.get('/families/:familyId', (req, res, next) => {
    void adminService.getAdminFamilyFile(req.params.familyId)
      .then((family) => ok(res, family))
      .catch(next);
  });

  return router;
}
