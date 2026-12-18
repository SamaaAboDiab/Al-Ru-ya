import express, { Router, type RequestHandler } from 'express';
import { PROFILE_PHOTO_MAX_BYTES, PROFILE_PHOTO_TYPES } from '@ruya/shared';
import type { Config } from '../../config';
import { requireAuth } from '../../middlewares/auth';
import type { BlobStore } from '../../utils/blobStore';
import * as controller from './photos.controller';

/** Mounted under /api/users. Everyone sets only their own photo; reading is limited to family. */
export function photoRoutes(config: Config, uploadLimiter: RequestHandler, blobs: BlobStore | null = null) {
  const router = Router();
  const rawImage = express.raw({ type: [...PROFILE_PHOTO_TYPES], limit: PROFILE_PHOTO_MAX_BYTES });

  router.use(requireAuth(config.JWT_SECRET));
  router.put('/me/photo', uploadLimiter, rawImage, (req, res, next) => {
    void controller.update(req, res, blobs).catch(next);
  });
  router.delete('/me/photo', (req, res, next) => {
    void controller.remove(req, res, blobs).catch(next);
  });
  router.get('/:userId/photo', (req, res, next) => {
    void controller.show(req, res, blobs).catch(next);
  });

  return router;
}
