import { Router } from 'express';
import type { Config } from '../../config';
import { requireAdmin, requireAuth } from '../../middlewares/auth';
import { ok } from '../../utils/respond';
import * as adminService from './admin.service';

export function adminRoutes(config: Config) {
  const router = Router();
  router.use(requireAuth(config.JWT_SECRET), requireAdmin(config.ADMIN_USER_IDS));

  router.get('/dashboard', (_req, res, next) => {
    void adminService.getAdminDashboard()
      .then((dashboard) => ok(res, dashboard))
      .catch(next);
  });
  router.get('/families/:familyId', (req, res, next) => {
    void adminService.getAdminFamilyFile(req.params.familyId)
      .then((family) => ok(res, family))
      .catch(next);
  });

  return router;
}
