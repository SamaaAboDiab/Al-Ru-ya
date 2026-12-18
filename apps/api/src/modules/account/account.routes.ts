import { Router, type RequestHandler } from 'express';
import { PARENT_ROLES, deleteAccountSchema } from '@ruya/shared';
import type { Config } from '../../config';
import { AUTH_COOKIE, requireAuth, requireRole } from '../../middlewares/auth';
import { validateBody } from '../../middlewares/validate';
import type { BlobStore } from '../../utils/blobStore';
import type { Logger } from '../../utils/logger';
import { deleteAccount } from './account.service';

/** Mounted under /api/account. */
export function accountRoutes(config: Config, logger: Logger, blobs: BlobStore | null, limiter: RequestHandler) {
  const router = Router();
  router.use(requireAuth(config.JWT_SECRET));

  router.delete('/', limiter, requireRole(...PARENT_ROLES), validateBody(deleteAccountSchema), (req, res, next) => {
    void deleteAccount(req.user!, req.body, blobs, logger)
      .then(() => {
        res.clearCookie(AUTH_COOKIE, { httpOnly: true, sameSite: 'lax', secure: config.NODE_ENV === 'production', path: '/' });
        res.status(204).end();
      })
      .catch(next);
  });

  return router;
}
