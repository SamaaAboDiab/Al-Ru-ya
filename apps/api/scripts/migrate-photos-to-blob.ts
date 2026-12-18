/**
 * Moves profile photos that still live inside MongoDB (`data`) into the private blob store.
 *
 *   npm run migrate:photos -w @ruya/api            # dry run: only counts and lists
 *   npm run migrate:photos -w @ruya/api -- --apply # really moves them
 *
 * Safe to run again: only photos that still have `data` and no `blobUrl` are touched, and the
 * database row is switched only after the blob was written and read back with the same size.
 */
import mongoose from 'mongoose';
import { loadConfig } from '../src/config';
import { ProfilePhotoModel } from '../src/models/ProfilePhoto';
import { createVercelBlobStore } from '../src/utils/blobStore';

const apply = process.argv.includes('--apply');
const config = loadConfig();
const blobs = createVercelBlobStore(config);

if (apply && !blobs) {
  console.error('BLOB_READ_WRITE_TOKEN is not set, so there is nowhere to move the photos to.');
  process.exit(1);
}

await mongoose.connect(config.MONGODB_URI);
try {
  const legacy = await ProfilePhotoModel.find({ data: { $exists: true }, blobUrl: { $exists: false } })
    .select('user contentType data')
    .lean();
  console.log(`${legacy.length} photo(s) still stored in MongoDB${apply ? '' : ' (dry run, nothing changed)'}.`);

  let moved = 0;
  let failed = 0;
  for (const photo of legacy) {
    // Lean documents hand the bytes back as a BSON Binary, not a Buffer.
    const raw = photo.data as unknown as Buffer | { buffer: Uint8Array; position?: number };
    const bytes = Buffer.isBuffer(raw) ? raw : Buffer.from(raw.buffer.subarray(0, raw.position ?? raw.buffer.length));
    if (!apply || !blobs) {
      console.log(`  would move user ${String(photo.user)} (${photo.contentType}, ${bytes.length} bytes)`);
      continue;
    }
    try {
      const blobUrl = await blobs.put(`profile-photos/${String(photo.user)}`, bytes, photo.contentType);
      const back = await blobs.read(blobUrl);
      if (!back || back.length !== bytes.length) {
        await blobs.remove(blobUrl).catch(() => undefined);
        throw new Error('read-back did not match');
      }
      await ProfilePhotoModel.updateOne({ _id: photo._id, blobUrl: { $exists: false } }, { $set: { blobUrl }, $unset: { data: 1 } });
      moved += 1;
    } catch (error) {
      failed += 1;
      console.error(`  FAILED for user ${String(photo.user)}: ${(error as Error).message}`);
    }
  }
  if (apply) console.log(`Moved ${moved}, failed ${failed}. Failed ones keep their data in MongoDB and can be retried.`);
} finally {
  await mongoose.disconnect();
}
