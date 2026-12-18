import type { Request, Response } from 'express';
import type { BlobStore } from '../../utils/blobStore';
import { ok } from '../../utils/respond';
import * as photosService from './photos.service';

export async function show(req: Request<{ userId: string }>, res: Response, blobs: BlobStore | null) {
  const photo = await photosService.getPhoto(req.user!, req.params.userId, blobs);
  // The URL carries the photo's version, so the browser may keep it; "private" keeps it out of shared caches.
  res.set({
    'Content-Type': photo.contentType,
    'Content-Disposition': 'inline',
    'Cache-Control': 'private, max-age=31536000, immutable',
  });
  res.send(photo.data);
}

export async function update(req: Request, res: Response, blobs: BlobStore | null) {
  ok(res, await photosService.setPhoto(req.user!, req.body, blobs));
}

export async function remove(req: Request, res: Response, blobs: BlobStore | null) {
  await photosService.removePhoto(req.user!, blobs);
  res.status(204).end();
}
